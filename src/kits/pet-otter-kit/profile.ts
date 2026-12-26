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
  docFromDraft, fullMoved, isLookOption, isLookValue, isSpecialty, movedOn, pronounPatch, provisionalProfile, readProfile,
  sameMirror, toDoc, toMemberLook, validateDraft,
} from './profile.logic';
import { cleanName, validPronouns } from './pronouns';
import { STAGES, laterStage, stageFor } from './stages';
import { applyNudge, duoTitle } from './traits';
import type {
  DuoTitle, MemberId, NudgeDoc, OtterDoc, OtterDraft, OtterLook, OtterProfile, OtterStage, OtterWriteErrorCode, Traits,
  WearableId, WearSlot,
} from './types';
import { WEARABLES, isSlot } from './wearables';

export const OTTERS = 'pet-otter-kit.otters';
export const NUDGES = 'pet-otter-kit.nudges';
const MIRROR_DELAY_MS = 500;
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

/** My otter. While mounted (and online) it also applies trait nudges my partner left and retries the mirror. */
export function useMyOtter(): OtterProfile | undefined {
  const { me } = useSession();
  const { online } = useConnection();
  const id = me?.id;
  const { profile } = useProfile(id);
  useEffect(() => (id ? keepNudges() : undefined), [id]);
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

interface Mine { me: Member; raw: OtterDoc | undefined; profile: OtterProfile }

/**
 * My current profile. A missing document is only trusted after the collection has really been loaded, so a
 * brand-new device never writes defaults over an otter it has not downloaded yet.
 */
async function loadMine(memberId?: MemberId): Promise<Mine> {
  const me = meOrThrow(memberId);
  if (!db.get(OTTERS, me.id)) await db.load(OTTERS);
  const raw = db.get<OtterDoc>(OTTERS, me.id)?.data ?? undefined;
  return { me, raw, profile: raw ? profileOf(raw, me) : provisionalOf(me.id, me.joinedAt) };
}

/**
 * One change. An existing otter gets the smallest merge patch. A first write stores the whole provisional profile
 * plus the change, but only if the server agrees there is nothing there yet; otherwise (offline on a phone that has
 * never seen the otter, or my other phone was first) the patch alone is merged, which cannot overwrite anything.
 */
async function write(mine: Mine, patch: Record<string, unknown>, whole: (p: OtterProfile) => OtterProfile, extra?: Partial<OtterDoc>): Promise<void> {
  if (!mine.raw && navigatorOnline()) {
    try {
      await db.set<OtterDoc>(OTTERS, mine.me.id, { ...toDoc(whole(mine.profile), now()), ...extra }, { ifRev: 0 });
      return;
    } catch (err) {
      if (!expected(err)) throw err;
    }
  }
  await db.merge<OtterDoc>(OTTERS, mine.me.id, patch as Json as never);
}

const expected = (err: unknown): boolean => err instanceof OfflineError || err instanceof ConflictError;

/** For the feed line, the mirror and preloading: the otter itself is saved, so a failure is noted and not thrown. */
const quietly = (p: Promise<unknown>): void => {
  p.catch((err: unknown) => {
    if (!expected(err)) console.warn('[pet-otter-kit]', err);
  });
};

/** First save from the creator. Running it again keeps growth, wardrobe and birthday. */
export async function createOtter(draft: OtterDraft): Promise<OtterProfile> {
  const check = validateDraft(draft);
  if (!check.ok) throw new OtterWriteError(check.field === 'name' ? 'bad-name' : 'bad-value', check.message);
  let mine = await loadMine();
  let doc = docFromDraft(draft, mine.profile, now());
  let saved = false;
  if (!mine.raw && navigatorOnline()) {
    try {
      await db.set<OtterDoc>(OTTERS, mine.me.id, doc, { ifRev: 0 });
      saved = true;
    } catch (err) {
      if (!expected(err)) throw err;
      if (err instanceof ConflictError) {
        // My other phone was first: keep that otter's growth and clothes, as when the creator runs twice.
        await db.load(OTTERS);
        mine = await loadMine();
        doc = docFromDraft(draft, mine.profile, now());
      }
    }
  }
  if (!saved) {
    if (mine.raw?.traitDay) doc.traitDay = mine.raw.traitDay;
    await db.set<OtterDoc>(OTTERS, mine.me.id, doc);
  }
  quietly(activity.post({
    feature: 'pet-cove', icon: '🦦', text: `welcomed an otter named ${doc.name}`, link: link('pet-cove', '/'), key: `pet-otter-kit:born:${mine.me.id}`,
  }));
  scheduleMirror();
  return readProfile(doc, mine.me.id, mine.me.joinedAt);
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

/** Tide days for my own otter. The stage only ever moves forward. */
export async function setGrowth(memberId: MemberId, tideDays: number): Promise<{ stage: OtterStage; stageChanged: boolean }> {
  meOrThrow(memberId);
  if (!Number.isFinite(tideDays) || tideDays < 0) throw new OtterWriteError('bad-value', 'Tide days start at zero.');
  const mine = await loadMine(memberId);
  const before = mine.profile.stage;
  const stage = laterStage(before, stageFor(tideDays));
  const stageChanged = stage !== before;
  if (!stageChanged && mine.profile.tideDays === tideDays) return { stage, stageChanged };
  const at = now();
  await write(
    mine,
    stageChanged ? { tideDays, stage, stageAt: { [stage]: at } } : { tideDays },
    (p) => ({ ...p, tideDays, stage, stageAt: { fluff: at, [stage]: at } }),
  );
  if (stageChanged) {
    const stageName = STAGES.find((s) => s.id === stage)!.name;
    quietly(activity.post({
      feature: 'pet-cove', icon: '🌱', text: `watched ${mine.profile.name} grow into a ${stageName}`,
      link: link('pet-cove', '/'), key: `pet-otter-kit:stage:${memberId}:${stage}`,
    }));
    scheduleMirror();
  }
  return { stage, stageChanged };
}

/**
 * Move an otter's traits a little. My own: applied at once, offline too. My partner's: left in a small queue
 * their phone applies; resolves with the traits the nudge is expected to produce.
 */
export async function nudgeTraits(memberId: MemberId, delta: Partial<Traits>, reason: string): Promise<Traits> {
  const { me, partner } = session.get();
  const today = day.today();
  if (me && memberId === me.id) {
    const mine = await loadMine(memberId);
    const { moved, fromPartner } = movedOn(mine.raw, today);
    const r = applyNudge(mine.profile.traits, delta, moved);
    if (Object.keys(r.applied).length === 0) return r.traits;
    const traitDay = { day: today, moved: fullMoved(r.movedToday), fromPartner };
    await write(mine, { traits: r.traits, traitDay }, (p) => ({ ...p, traits: r.traits }), { traitDay });
    return r.traits;
  }
  if (!me || !partner || memberId !== partner.id) throw new OtterWriteError('not-yours', 'That otter is not in this Raft.');
  if (!db.get(OTTERS, partner.id)) await db.load(OTTERS);
  const raw = db.get<OtterDoc>(OTTERS, partner.id)?.data ?? undefined;
  const theirs = raw ? profileOf(raw, partner) : provisionalOf(partner.id, partner.joinedAt);
  // What the nudge itself asks for, after the partner clamp and the trim to six, before their daily cap.
  const wanted = applyNudge({ pluck: 50, wonder: 50, tenderness: 50, mischief: 50, stillness: 50 }, delta, {}, { fromPartner: true }).applied;
  if (Object.keys(wanted).length > 0) {
    await db.add<NudgeDoc>(NUDGES, { to: partner.id, delta: wanted, reason: reason.slice(0, 120), at: now() });
  }
  return applyNudge(theirs.traits, wanted, movedOn(raw, today).moved, { fromPartner: true }).traits;
}

// ---- the nudge queue ------------------------------------------------------------------------------------

let keepers = 0;
let stopKeeping: (() => void) | null = null;
/** While any useMyOtter is mounted, look at the queue whenever it changes. */
function keepNudges(): () => void {
  if (keepers++ === 0) {
    stopKeeping = db.subscribe(NUDGES, () => void drainNudges());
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
  const queue = db.list<NudgeDoc>(NUDGES);
  const stale = queue.filter((n) => now() - (n.data?.at ?? 0) > NUDGE_TTL_MS);
  for (const nudge of stale) await db.del(NUDGES, nudge.id);
  for (const nudge of queue) {
    if (stale.includes(nudge) || nudge.data.to !== me.id || nudge.rev === 0 || !db.get(NUDGES, nudge.id)) continue;
    if (!(await applyQueued(me, nudge))) return;
  }
}

/** False when today's share is used up; the rest waits for tomorrow. */
async function applyQueued(me: Member, nudge: Doc<NudgeDoc>): Promise<boolean> {
  const today = day.today();
  const raw = db.get<OtterDoc>(OTTERS, me.id)?.data ?? undefined;
  const { moved, fromPartner } = movedOn(raw, today);
  if (fromPartner >= NUDGES_PER_DAY) return false;
  const current = raw ? profileOf(raw, me) : provisionalOf(me.id, me.joinedAt);
  const r = applyNudge(current.traits, nudge.data.delta ?? {}, moved, { fromPartner: true });
  const change = { traits: r.traits, traitDay: { day: today, moved: fullMoved(r.movedToday), fromPartner: fromPartner + 1 } };
  try {
    // The kit's only compare-and-set: the nudge is deleted and applied together, or not at all.
    await db.batch([
      raw
        ? { op: 'merge', coll: OTTERS, id: me.id, patch: change as unknown as Json }
        : { op: 'set', coll: OTTERS, id: me.id, data: { ...toDoc(current, now()), ...change } as unknown as Json, opts: { ifRev: 0 } },
      { op: 'del', coll: NUDGES, id: nudge.id, opts: { ifRev: nudge.rev } },
    ]);
  } catch (err) {
    if (!(err instanceof ConflictError)) throw err; // another of my devices was first: nothing to do
  }
  return true;
}

// ---- the identity mirror --------------------------------------------------------------------------------

let mirrorTimer: ReturnType<typeof setTimeout> | null = null;
let lastMirrored = '';
/** Best effort: copy the look into the platform identity so the shell can draw a rough otter without this kit. */
function scheduleMirror(): void {
  if (mirrorTimer) clearTimeout(mirrorTimer);
  mirrorTimer = setTimeout(() => {
    mirrorTimer = null;
    if (!navigatorOnline()) return; // useMyOtter tries again when the connection returns
    const me = memberOf(session.get().me?.id);
    const raw = me && db.get<OtterDoc>(OTTERS, me.id)?.data;
    if (!me || !raw) return;
    const look = toMemberLook(profileOf(raw, me));
    const print = `${me.id}${JSON.stringify(look)}`;
    if (sameMirror(me.otter, look) || print === lastMirrored) return;
    session.updateMe({ otter: look }).then(
      () => {
        lastMirrored = print;
      },
      () => undefined, // retried when useMyOtter next mounts or the connection returns
    );
  }, MIRROR_DELAY_MS);
}
