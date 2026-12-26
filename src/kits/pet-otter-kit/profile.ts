// The otter profile store: hooks, writes, the partner-nudge queue and the identity mirror.
//
//   pet-otter-kit.otters/{memberId}   one doc per member, written only by that member's own devices
//   pet-otter-kit.nudges/{id}         short-lived queue: trait nudges left for the partner's otter
import { useEffect, useMemo } from 'react';
import { link } from '@/core/nav';
import { ConflictError, OfflineError, db, now, session, useConnection, useDoc, useSession } from '@/core/sdk';
import type { Doc, Json, Member } from '@/core/sdk';
import { activity, day } from '@/core/services';
import {
  docFromDraft, draftPatch, finishDoc, fullMoved, isLookOption, isLookValue, isSpecialty, isWhole, leaningPatch, movedOn,
  needsFinish, pronounPatch, provisionalProfile, readProfile, sameMirror, toDoc, toMemberLook, validateDraft,
} from './profile.logic';
import { cleanName, validPronouns } from './pronouns';
import { STAGES, laterStage, stageFor } from './stages';
import { applyNudge, duoTitle } from './traits';
import type {
  DuoTitle, MemberId, NudgeDoc, OtterDoc, OtterDraft, OtterLook, OtterProfile, OtterStage, OtterWriteErrorCode, TraitId, Traits,
  WearableId, WearSlot,
} from './types';
import { WEARABLES, isSlot } from './wearables';

export const OTTERS = 'pet-otter-kit.otters';
export const NUDGES = 'pet-otter-kit.nudges';
const MIRROR_DELAY_MS = 500;
/** How long a write waits to hear whether the server already has my otter, before it takes the offline way. */
const ASK_MS = 4000;
const DAY_MS = 24 * 60 * 60 * 1000;
const NUDGE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const NUDGES_PER_DAY = 20;

export class OtterWriteError extends Error {
  code: OtterWriteErrorCode;
  constructor(code: OtterWriteErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'OtterWriteError';
    this.code = code;
  }
}

// ---- reading --------------------------------------------------------------------------------------------

const profiles = new WeakMap<object, OtterProfile>();
/** The profile for a stored doc. Same document data, same object: safe in dependency arrays. */
function profileOf(data: OtterDoc, member: Pick<Member, 'id' | 'joinedAt'>): OtterProfile {
  let p = profiles.get(data);
  if (!p || p.memberId !== member.id) profiles.set(data, (p = readProfile(data, member.id, member.joinedAt)));
  return p;
}

const provisional = new Map<string, OtterProfile>();
export function provisionalOf(memberId: MemberId, joinedAt = 0): OtterProfile {
  const key = `${memberId} ${joinedAt}`;
  let p = provisional.get(key);
  if (!p) provisional.set(key, (p = provisionalProfile(memberId, joinedAt)));
  return p;
}

const memberOf = (id: MemberId | null | undefined): Member | undefined =>
  id ? session.get().space?.members.find((m) => m.id === id) : undefined;

function useProfile(memberId: MemberId | null | undefined): { profile: OtterProfile | undefined; loading: boolean } {
  const { space } = useSession();
  const { data, loading } = useDoc<OtterDoc>(OTTERS, memberId);
  const member = memberId ? space?.members.find((m) => m.id === memberId) : undefined;
  const joinedAt = member?.joinedAt ?? 0;
  const known = member !== undefined;
  return useMemo(() => {
    if (!memberId) return { profile: undefined, loading: false };
    if (data) return { profile: profileOf(data, { id: memberId, joinedAt }), loading: false };
    if (loading) return { profile: undefined, loading: true };
    return { profile: known ? provisionalOf(memberId, joinedAt) : undefined, loading: false };
  }, [memberId, data, loading, known, joinedAt]);
}

/** A member's otter. Undefined only while the local cache loads, or for an id that is not in this Raft. */
export function useOtter(memberId: MemberId): OtterProfile | undefined {
  return useProfile(memberId).profile;
}

/** For the art components: always an otter when there is an id, so a spinner is never drawn in its place. */
export function useOtterToDraw(memberId: MemberId | undefined): { profile: OtterProfile | undefined; loading: boolean } {
  const { profile, loading } = useProfile(memberId);
  return { profile: profile ?? (memberId ? provisionalOf(memberId) : undefined), loading };
}

/** My otter. While mounted (and online) it also applies waiting trait nudges, finishes a save that was begun offline and
    retries the mirror. */
export function useMyOtter(): OtterProfile | undefined {
  const { me } = useSession();
  const { online } = useConnection();
  const id = me?.id;
  const { profile } = useProfile(id);
  useEffect(() => (id ? keepUp() : undefined), [id]);
  useEffect(() => {
    if (!id || !online) return;
    void drainNudges();
    if (db.get(OTTERS, id)) scheduleMirror();
  }, [id, online]);
  return profile;
}

/** My partner's otter; undefined until a partner has joined. */
export function usePartnerOtter(): OtterProfile | undefined {
  return useProfile(useSession().partner?.id).profile;
}

/** The pair's title; undefined until both partners have saved an otter. */
export function useDuoTitle(): DuoTitle | undefined {
  const { me, partner } = useSession();
  const a = useProfile(me?.id).profile;
  const b = useProfile(partner?.id).profile;
  return useMemo(() => (a && b && !a.provisional && !b.provisional ? duoTitle(a.traits, b.traits) : undefined), [a, b]);
}

// ---- writing --------------------------------------------------------------------------------------------

function meOrThrow(memberId?: MemberId): Member {
  const me = session.get().me;
  if (!me || (memberId !== undefined && memberId !== me.id)) {
    throw new OtterWriteError('not-yours', 'An otter can only be changed from its own partner’s phone.');
  }
  return me;
}

const navigatorOnline = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false;

/** What a promise gave, or `fallback` when it fails or takes longer than `ms`. */
function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    p.then(resolve, () => resolve(fallback)).finally(() => clearTimeout(t));
  });
}

let turn: Promise<unknown> = Promise.resolve();
/** Changes worked out from the current profile run one after another, so two at once cannot both start from the same values. */
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const run = turn.then(job, job);
  turn = run.catch(() => undefined);
  return run;
}

/** `late`: the server was asked for my otter and had not answered after ASK_MS. */
interface Mine { me: Member; raw: OtterDoc | undefined; profile: OtterProfile; late: boolean }

/** My profile as this phone knows it. Without a document it is the provisional one, which may be plain wrong: see loadSure. */
async function loadMine(memberId?: MemberId): Promise<Mine> {
  const me = meOrThrow(memberId);
  const late = !db.get(OTTERS, me.id) && (await within(db.load(OTTERS).then(() => false, () => false), ASK_MS, true));
  const raw = db.get<OtterDoc>(OTTERS, me.id)?.data ?? undefined;
  return { me, raw, profile: raw ? profileOf(raw, me) : provisionalOf(me.id, me.joinedAt), late };
}

/**
 * The same, plus `sure`: the profile is something the server has confirmed, either my document or that there is none.
 * On a phone that has never reached the data, the provisional otter may stand in for a Keystone. Nothing worked out
 * from it (a stage, trait values, a feed line, a whole document) may be written until `sure` is true.
 */
async function loadSure(memberId?: MemberId): Promise<Mine & { sure: boolean }> {
  const mine = await loadMine(memberId);
  if ((db.get(OTTERS, mine.me.id)?.rev ?? 0) > 0) return { ...mine, sure: true };
  if (mine.late) return { ...mine, sure: false }; // one wait on a connection that hangs is enough
  const sure = navigatorOnline() && (await within(db.refresh(OTTERS), ASK_MS, false));
  return { ...(await loadMine(memberId)), sure };
}

const createDoc = (id: MemberId, doc: OtterDoc): Promise<unknown> => db.set<OtterDoc>(OTTERS, id, doc, { ifRev: 0 });
const mergeDoc = (id: MemberId, patch: Record<string, unknown>): Promise<unknown> => db.merge<OtterDoc>(OTTERS, id, patch as Json as never);

/**
 * One change that names its own values (a coat, a scarf, a name). An existing otter gets the smallest merge patch. A
 * first write stores the whole provisional profile plus the change, but only if the server agrees there is nothing there
 * yet. Otherwise the patch alone is merged: it holds only what was asked for, and `finish` adds the rest if there
 * turns out to be no otter underneath.
 */
async function write(mine: Mine, patch: Record<string, unknown>, whole: (p: OtterProfile) => OtterProfile): Promise<void> {
  if (!mine.raw && navigatorOnline()) {
    try {
      await createDoc(mine.me.id, toDoc(whole(mine.profile), now()));
      return;
    } catch (err) {
      if (!expected(err)) throw err;
    }
  }
  await mergeDoc(mine.me.id, patch);
}

const expected = (err: unknown): boolean => err instanceof OfflineError || err instanceof ConflictError;

/** For the feed line, the mirror and preloading: the otter itself is saved, so a failure is noted and not thrown. */
const quietly = (p: Promise<unknown>): void => {
  p.catch((err: unknown) => {
    if (!expected(err)) console.warn('[pet-otter-kit]', err);
  });
};

/** The feed line for a new otter: only for one born about when it was made in the creator, never for an old friend. */
function welcome(doc: Pick<OtterDoc, 'memberId' | 'name' | 'bornAt'>, madeAt: number): void {
  if (madeAt - doc.bornAt > DAY_MS) return;
  quietly(activity.post({
    feature: 'pet-cove', icon: '🦦', text: `welcomed an otter named ${doc.name}`, link: link('pet-cove', '/'), key: `pet-otter-kit:born:${doc.memberId}`,
  }));
}

/**
 * First save from the creator. An otter that already exists keeps its growth, wardrobe and birthday. When the server
 * cannot be asked, only the choices are queued; `finish` completes and announces the otter once they have arrived.
 */
export async function createOtter(draft: OtterDraft): Promise<OtterProfile> {
  const check = validateDraft(draft);
  if (!check.ok) throw new OtterWriteError(check.field === 'name' ? 'bad-name' : 'bad-value', check.message);
  return inTurn(async () => {
    let mine = await loadSure();
    const { me } = mine;
    const at = now();
    if (mine.sure && !mine.raw) {
      const doc = docFromDraft(draft, mine.profile, at);
      try {
        await createDoc(me.id, doc);
        welcome(doc, at);
        scheduleMirror();
        return readProfile(doc, me.id, me.joinedAt);
      } catch (err) {
        if (!expected(err)) throw err;
        // my other phone was first, or there was no answer and asking again would only add to the wait
        mine = err instanceof ConflictError ? { ...(await loadMine()), sure: true } : { ...mine, sure: false };
      }
    }
    if (mine.sure && mine.raw && isWhole(mine.raw)) {
      await mergeDoc(me.id, { ...draftPatch(draft), ...leaningPatch(mine.profile, draft.leaning) });
      welcome({ ...mine.profile, name: cleanName(draft.name) ?? mine.profile.name }, at);
    } else {
      await mergeDoc(me.id, { ...draftPatch(draft), creating: { at, leaning: draft.leaning ?? null } });
      quietly(finish());
    }
    scheduleMirror();
    return readProfile(db.get<OtterDoc>(OTTERS, me.id)?.data, me.id, me.joinedAt);
  });
}

/** Complete a document that began as an offline patch, once the server has it: see `write` and `createOtter`. */
async function finish(): Promise<void> {
  const me = session.get().me;
  const doc = me ? db.get<OtterDoc>(OTTERS, me.id) : undefined;
  if (!me || !doc?.data || doc.rev === 0 || !needsFinish(doc.data)) return;
  let made: { doc: OtterDoc; at: number } | null = null;
  await db.update<OtterDoc>(OTTERS, me.id, (cur) => {
    made = null;
    if (!cur || !needsFinish(cur)) return undefined;
    const done = finishDoc(cur, me.id, now());
    if (cur.creating) made = { doc: done, at: cur.creating.at };
    return done;
  });
  const born = made as { doc: OtterDoc; at: number } | null; // set inside the callback, which the compiler cannot see
  if (born) welcome(born.doc, born.at);
  scheduleMirror();
}

export async function saveOtter(patch: Partial<Pick<OtterProfile, 'name' | 'pronouns' | 'keepBabyCoat' | 'specialty'>>): Promise<void> {
  const out: Record<string, unknown> = {};
  const change: Partial<OtterProfile> = {};
  if (patch.name !== undefined) {
    const name = cleanName(patch.name);
    if (name === null) throw new OtterWriteError('bad-name', 'A name needs 1 to 16 characters.');
    out.name = change.name = name;
  }
  if (patch.pronouns !== undefined) {
    if (!validPronouns(patch.pronouns)) throw new OtterWriteError('bad-value', 'Those pronouns are not usable.');
    out.pronouns = pronounPatch(patch.pronouns);
    change.pronouns = patch.pronouns;
  }
  if (patch.keepBabyCoat !== undefined) out.keepBabyCoat = change.keepBabyCoat = Boolean(patch.keepBabyCoat);
  if (patch.specialty !== undefined) {
    if (!isSpecialty(patch.specialty)) throw new OtterWriteError('bad-value', 'Unknown specialty.');
    out.specialty = change.specialty = patch.specialty;
  }
  if (Object.keys(out).length === 0) return;
  await write(await loadMine(), out, (p) => ({ ...p, ...change }));
}

/** Coat and features. `bibSeed` and `worn` are ignored; `keepstone: undefined` puts the stone away. */
export async function saveLook(patch: Partial<Omit<OtterLook, 'bibSeed' | 'worn'>>): Promise<void> {
  const out: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'keepstone') out.keepstone = typeof value === 'string' && value ? value : null;
    else if (isLookOption(key) && value !== undefined) {
      if (!isLookValue(key, value)) throw new OtterWriteError('bad-value', `Unknown ${key}.`);
      out[key] = value;
    }
  }
  if (Object.keys(out).length === 0) return;
  await write(await loadMine(), { look: out }, (p) => {
    const look = { ...p.look, ...out } as OtterLook;
    if (out.keepstone === null) delete look.keepstone;
    return { ...p, look };
  });
  scheduleMirror();
}

/** Wear an item, or clear the slot with null. Ownership is the caller's business. */
export async function equip(slot: WearSlot, id: WearableId | null): Promise<void> {
  if (!isSlot(slot)) throw new OtterWriteError('bad-slot', 'There is no such slot.');
  if (id !== null) {
    const item = Object.prototype.hasOwnProperty.call(WEARABLES, id) ? WEARABLES[id] : undefined;
    if (!item) throw new OtterWriteError('unknown-item', `Unknown wearable: ${id}`);
    if (item.slot !== slot) throw new OtterWriteError('bad-slot', `${item.name} belongs in the ${item.slot} slot.`);
  }
  await write(await loadMine(), { look: { worn: { [slot]: id } } }, (p) => {
    const worn = { ...p.look.worn };
    if (id === null) delete worn[slot];
    else worn[slot] = id;
    return { ...p, look: { ...p.look, worn } };
  });
  scheduleMirror();
}

/**
 * Tide days for my own otter. The stage only ever moves forward. While this phone cannot tell what is stored, nothing is
 * written and `stageChanged` is false: call again later with the same count (the Cove's reconciler does).
 */
export async function setGrowth(memberId: MemberId, tideDays: number): Promise<{ stage: OtterStage; stageChanged: boolean }> {
  meOrThrow(memberId);
  if (!Number.isFinite(tideDays) || tideDays < 0) throw new OtterWriteError('bad-value', 'Tide days start at zero.');
  return inTurn(() => grow(memberId, tideDays));
}

async function grow(memberId: MemberId, tideDays: number, lastTry = false): Promise<{ stage: OtterStage; stageChanged: boolean }> {
  const { raw, profile, sure } = await loadSure(memberId);
  const before = profile.stage;
  if (!sure) return { stage: before, stageChanged: false };
  const stage = laterStage(before, stageFor(tideDays));
  const stageChanged = stage !== before;
  if (!stageChanged && profile.tideDays === tideDays) return { stage, stageChanged };
  const at = now();
  if (raw) await mergeDoc(memberId, stageChanged ? { tideDays, stage, stageAt: { [stage]: at } } : { tideDays });
  else {
    try {
      await createDoc(memberId, toDoc({ ...profile, tideDays, stage, stageAt: { fluff: at, [stage]: at } }, at));
    } catch (err) {
      if (!expected(err)) throw err;
      return err instanceof ConflictError && !lastTry ? grow(memberId, tideDays, true) : { stage: before, stageChanged: false };
    }
  }
  if (stageChanged) {
    const stageName = STAGES.find((s) => s.id === stage)!.name;
    quietly(activity.post({
      feature: 'pet-cove', icon: '🌱', text: `watched ${profile.name} grow into a ${stageName}`,
      link: link('pet-cove', '/'), key: `pet-otter-kit:stage:${memberId}:${stage}`,
    }));
    scheduleMirror();
  }
  return { stage, stageChanged };
}

const EVEN: Traits = { pluck: 50, wonder: 50, tenderness: 50, mischief: 50, stillness: 50 };
/** Only the traits that moved, so a change made on my other phone to another trait stays. */
const movedTraits = (r: ReturnType<typeof applyNudge>): Partial<Traits> => {
  const out: Partial<Traits> = {};
  for (const id of Object.keys(r.applied) as TraitId[]) out[id] = r.traits[id];
  return out;
};

async function nudgeMine(memberId: MemberId, delta: Partial<Traits>, reason: string, lastTry = false): Promise<Traits> {
  const { raw, profile, sure } = await loadSure(memberId);
  const today = day.today();
  const { moved, fromPartner } = movedOn(raw, today);
  const r = applyNudge(profile.traits, delta, moved);
  if (Object.keys(r.applied).length === 0) return r.traits;
  // Which traits these are added to is not known yet: leave the nudge in the queue, addressed to myself.
  const later = async (): Promise<Traits> => {
    await db.add<NudgeDoc>(NUDGES, { to: memberId, delta: applyNudge(EVEN, delta).applied, reason: reason.slice(0, 120), at: now() });
    return r.traits;
  };
  if (!sure) return later();
  const traitDay = { day: today, moved: fullMoved(r.movedToday), fromPartner };
  if (raw) {
    await mergeDoc(memberId, { traits: movedTraits(r), traitDay });
    return r.traits;
  }
  try {
    await createDoc(memberId, { ...toDoc({ ...profile, traits: r.traits }, now()), traitDay });
  } catch (err) {
    if (!expected(err)) throw err;
    if (lastTry || !(err instanceof ConflictError)) return later();
    return nudgeMine(memberId, delta, reason, true);
  }
  return r.traits;
}

/**
 * Move an otter's traits a little. My own: applied at once, offline too. My partner's: left in a small queue
 * their phone applies; resolves with the traits the nudge is expected to produce.
 */
export async function nudgeTraits(memberId: MemberId, delta: Partial<Traits>, reason: string): Promise<Traits> {
  const { me, partner } = session.get();
  const today = day.today();
  if (me && memberId === me.id) return inTurn(() => nudgeMine(memberId, delta, reason));
  if (!me || !partner || memberId !== partner.id) throw new OtterWriteError('not-yours', 'That otter is not in this Raft.');
  if (!db.get(OTTERS, partner.id)) await within(db.load(OTTERS), ASK_MS, undefined);
  const raw = db.get<OtterDoc>(OTTERS, partner.id)?.data ?? undefined;
  const theirs = raw ? profileOf(raw, partner) : provisionalOf(partner.id, partner.joinedAt);
  // What the nudge itself asks for, after the partner clamp and the trim to six, before their daily cap.
  const wanted = applyNudge(EVEN, delta, {}, { fromPartner: true }).applied;
  if (Object.keys(wanted).length > 0) {
    await db.add<NudgeDoc>(NUDGES, { to: partner.id, delta: wanted, reason: reason.slice(0, 120), at: now() });
  }
  return applyNudge(theirs.traits, wanted, movedOn(raw, today).moved, { fromPartner: true }).traits;
}

// ---- the nudge queue ------------------------------------------------------------------------------------

let keepers = 0;
let stopKeeping: (() => void) | null = null;
/** While any useMyOtter is mounted, look after the queue and my own document whenever either changes. */
function keepUp(): () => void {
  if (keepers++ === 0) {
    const offs = [db.subscribe(NUDGES, () => void drainNudges()), db.subscribe(OTTERS, () => { void drainNudges(); scheduleMirror(); })];
    stopKeeping = () => offs.forEach((off) => off());
    quietly(db.load(NUDGES));
  }
  return () => {
    if (--keepers === 0) {
      stopKeeping?.();
      stopKeeping = null;
    }
  };
}

let draining = false;
let drainAgain = false;
/** Finish an otter begun offline, then apply the nudges that wait for it. */
export async function drainNudges(): Promise<void> {
  if (draining) {
    drainAgain = true;
    return;
  }
  draining = true;
  try {
    do {
      drainAgain = false;
      await drainOnce();
    } while (drainAgain);
  } catch (err) {
    // The queue stays as it is and is looked at again on reconnect or at the next change.
    if (!expected(err)) console.warn('[pet-otter-kit]', err);
  } finally {
    draining = false;
  }
}

async function drainOnce(): Promise<void> {
  const me = session.get().me;
  if (!me) return;
  await Promise.all([db.load(NUDGES), db.load(OTTERS)]);
  await finish();
  const queue = db.list<NudgeDoc>(NUDGES);
  const isStale = (n: Doc<NudgeDoc>): boolean => now() - (n.data?.at ?? 0) > NUDGE_TTL_MS;
  for (const nudge of queue) if (isStale(nudge)) await db.del(NUDGES, nudge.id);
  const waiting = queue.filter((n) => !isStale(n) && n.data.to === me.id && n.rev > 0);
  if (waiting.length === 0 || !(await loadSure()).sure) return;
  for (const nudge of waiting) await inTurn(async () => { if (db.get(NUDGES, nudge.id)) await applyQueued(me, nudge); });
}

async function applyQueued(me: Member, nudge: Doc<NudgeDoc>): Promise<void> {
  const today = day.today();
  const raw = db.get<OtterDoc>(OTTERS, me.id)?.data ?? undefined;
  const { moved, fromPartner } = movedOn(raw, today);
  const own = nudge.createdBy === me.id; // one of mine that had to wait: my own rules, and not part of my partner's share
  if (!own && fromPartner >= NUDGES_PER_DAY) return; // today's share is used up; the rest waits for tomorrow
  const current = raw ? profileOf(raw, me) : provisionalOf(me.id, me.joinedAt);
  const r = applyNudge(current.traits, nudge.data.delta ?? {}, moved, { fromPartner: !own });
  const traitDay = { day: today, moved: fullMoved(r.movedToday), fromPartner: fromPartner + (own ? 0 : 1) };
  try {
    // The nudge is deleted and applied together, or not at all.
    await db.batch([
      raw
        ? { op: 'merge', coll: OTTERS, id: me.id, patch: { traits: movedTraits(r), traitDay } as unknown as Json }
        : { op: 'set', coll: OTTERS, id: me.id, data: { ...toDoc({ ...current, traits: r.traits }, now()), traitDay } as unknown as Json, opts: { ifRev: 0 } },
      { op: 'del', coll: NUDGES, id: nudge.id, opts: { ifRev: nudge.rev } },
    ]);
  } catch (err) {
    if (!(err instanceof ConflictError)) throw err; // another of my devices was first: nothing to do
  }
}

// ---- the identity mirror --------------------------------------------------------------------------------

let mirrorTimer: ReturnType<typeof setTimeout> | null = null;
let onItsWay = '';
/** Best effort: copy the look into the platform identity so the shell can draw a rough otter without this kit. */
function scheduleMirror(): void {
  if (mirrorTimer) clearTimeout(mirrorTimer);
  mirrorTimer = setTimeout(() => {
    mirrorTimer = null;
    if (!navigatorOnline()) return; // useMyOtter tries again when the connection returns
    const me = memberOf(session.get().me?.id);
    const doc = me && db.get<OtterDoc>(OTTERS, me.id);
    // A document the server has not confirmed may be half of one: its other half is only guessed on this phone.
    if (!me || !doc?.data || doc.rev === 0) return;
    const look = toMemberLook(profileOf(doc.data, me));
    const print = `${me.id}${JSON.stringify(look)}`;
    if (sameMirror(me.otter, look) || print === onItsWay) return;
    onItsWay = print;
    session.updateMe({ otter: look })
      .catch(() => undefined) // retried when useMyOtter next mounts, my otter changes or the connection returns
      .finally(() => {
        if (onItsWay === print) onItsWay = '';
      });
  }, MIRROR_DELAY_MS);
}
