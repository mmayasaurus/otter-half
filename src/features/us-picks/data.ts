// Everything that writes: picks, halves, sets, hidden cards, private slips, and who hears about it (spec 4.8, 5, 7).
import { ConflictError, OfflineError, db, newId, now, type Json } from '@/core/sdk';
import { link } from '@/core/nav';
import { day, notify } from '@/core/services';
import { toast } from '@/core/ui';
import type { BlindMatch, SealedPair } from '@/kits/us-seal-kit';
import type { UsRef } from '@/kits/us-common-kit';
import { ERRORS } from './copy';
import { draftSlipId, slipId } from './logic/credit';
import { cleanTitle, norm } from './logic/options';
import { applyPick, createPick, spinPatch, type NewPick } from './logic/pick';
import {
  FEATURE, HIDDEN, PICKS, SETS, SET_MAX, SET_NAME_MAX, SLIPS,
  type Draft, type DraftSlip, type HiddenDoc, type MemberId, type OptId, type Option, type Pick, type PickAction, type PickCtx, type PickDoc,
  type SavedSet, type SetDoc, type SetOption, type SlipDoc,
} from './types';

export interface People { me: { id: MemberId; name: string }; partner: { id: MemberId; name: string } | null }

/** TypeScript's own Pick: here that name belongs to the thing you decide. */
type Some<T, K extends keyof T> = { [P in K]: T[P] };

/** For writes that nobody waits for: they sync by themselves, and a refusal is worth a line in the console. */
export const later = (work: Promise<unknown>): void => void work.catch((e: unknown) => console.warn('us-picks:', e));
const json = (v: object): Json => v as unknown as Json;

export const pickRef = (p: Pick): UsRef => ({ module: FEATURE, kind: 'pick', id: p.id, title: p.question, emoji: p.emoji });
export const pickLink = (id: string): string => link(FEATURE, `/pick/${id}`);
export const getPick = (id: string): Pick | undefined => {
  const d = db.get<PickDoc>(PICKS, id);
  return d?.data ? { ...d.data, id } : undefined;
};

/* The guard ------------------------------------------------------------------------------------------------- */

class NotNow extends Error {}

/** One attempt at a move. null: the move is not legal any more, and nothing was written. */
export async function runPick(id: string, action: PickAction, ctx: PickCtx): Promise<PickDoc | null> {
  try {
    const doc = await db.update<PickDoc>(PICKS, id, (cur) => {
      const next = cur && applyPick({ ...cur, id }, action, ctx);
      if (!next) throw new NotNow();
      return next;
    });
    return doc?.data ?? null;
  } catch (e) {
    if (e instanceof NotNow) return null;
    throw e;
  }
}

export type Outcome = 'won' | 'lost' | 'offline' | 'failed';

/** A move, with its consequences when it was mine that counted: notices, and the set's "last time". */
export async function act(p: People, id: string, action: PickAction, o: { quiet?: boolean } = {}): Promise<Outcome> {
  const nonce = newId();
  try {
    const doc = await runPick(id, action, { me: p.me.id, partner: p.partner?.id ?? null, now: now(), nonce });
    if (doc?.lastNonce !== nonce) return 'lost';
    follow(p, { ...doc, id }, action);
    return 'won';
  } catch (e) {
    if (e instanceof OfflineError) return 'offline';
    if (!o.quiet) toast(e instanceof ConflictError ? ERRORS.conflict : ERRORS.needsNet, { icon: '🌊' });
    if (!(e instanceof ConflictError)) console.warn('us-picks:', e);
    return 'failed';
  }
}

/* Notices ---------------------------------------------------------------------------------------------------- */

export const pickKey = (id: string, to: MemberId): string => `${FEATURE}:${id}:${to}`;
const tideKey = (to: MemberId): string => `${FEATURE}:tide:${day.today()}:${to}`;

function tell(p: People, pick: Pick, kind: 'turn' | 'gift', title: string, key?: string): void {
  if (!p.partner) return;
  later(notify.partner({ feature: FEATURE, kind, title, body: pick.question, link: pickLink(pick.id), key: key ?? pickKey(pick.id, p.partner.id) }));
}
/** Nobody has anything left to do about this one for now. */
export function hush(p: People, id: string): void {
  for (const who of [p.me, p.partner]) if (who) later(notify.clear(pickKey(id, who.id)));
}

const countWord = (n: number): string => ['', 'one', 'two', 'three', 'four', 'five'][n] ?? String(n);
function follow(p: People, pick: Pick, action: PickAction): void {
  if (pick.status === 'decided') return settled(p, pick);
  if (pick.status === 'shelved') return hush(p, pick.id);
  if (action.type === 'restore') return;
  switch (pick.stage) {
    case 'runoff': return tell(p, pick, 'turn', `Down to ${countWord(pick.finalists?.length ?? 0)}`);
    case 'strike': return tell(p, pick, 'turn', 'Your turn to strike');
    case 'choose': return pick.strike?.lister === p.me.id ? hush(p, pick.id) : tell(p, pick, 'turn', 'Yours to choose');
    default: return hush(p, pick.id);
  }
}
function settled(p: People, pick: Pick): void {
  if (pick.result?.via === 'tide') {
    if (p.partner) tell(p, pick, 'gift', pick.redoOf ? `${p.me.name} asked the tide again` : 'The tide has spoken', tideKey(p.partner.id));
  } else tell(p, pick, 'gift', "It's settled");
  const title = pick.result && pick.options[pick.result.winner]?.title;
  const set = pick.setId ? db.get<SetDoc>(SETS, pick.setId)?.data : undefined;
  if (title && set && !set.deletedAt) later(db.merge(SETS, pick.setId!, { last: { title, at: pick.result!.at, pickId: pick.id }, usedAt: now() }));
}

/* Starting, spinning, ending -------------------------------------------------------------------------------- */

/** Works offline. Returns the new pick's id. */
export function startPick(p: People, n: NewPick): string {
  const id = newId();
  const doc = createPick(n, { me: p.me.id, partner: p.partner?.id ?? null, now: now() });
  later(db.set(PICKS, id, json(doc)));
  if (n.redoOf) later(db.merge(PICKS, n.redoOf, { redoneBy: id }));
  if (n.setId && db.get(SETS, n.setId)) later(db.merge(SETS, n.setId, { usedAt: now() }));
  const pick: Pick = { ...doc, id };
  if (doc.stage === 'swipe') tell(p, pick, 'turn', `${p.me.name} has a question for you two`);
  else if (doc.stage === 'strike') tell(p, pick, 'turn', 'Your turn to strike');
  else if (doc.stage === 'list') tell(p, pick, 'turn', `${p.me.name} wants your shortlist`);
  return id;
}

/** Coin and wheel: a plain write, so it works out of range too. */
export function spin(p: People, pick: Pick, redoOf?: string): void {
  const patch = spinPatch(pick, { me: p.me.id, now: now() }, redoOf);
  later(db.merge(PICKS, pick.id, json(patch)));
  if (redoOf) later(db.merge(PICKS, redoOf, { redoneBy: pick.id }));
  settled(p, { ...pick, ...patch, tide: { ...pick.tide!, ...patch.tide } });
}

/** One phone wins, both land on the same new pick. */
export async function freshPick(p: People, old: Pick, options: readonly Option[]): Promise<{ id: string } | Outcome> {
  const held = db.get<PickDoc>(PICKS, old.id);
  if (!held || held.data.status !== 'open' || held.data.stage !== 'none') return held?.data.nextId ? { id: held.data.nextId } : 'lost';
  const id = newId();
  const at = now();
  const doc = createPick({
    question: old.question, emoji: old.emoji, options, mode: 'swipe', deckId: old.deckId, setId: old.setId, from: old.from,
  }, { me: p.me.id, partner: p.partner?.id ?? null, now: at });
  try {
    await db.batch([
      { op: 'merge', coll: PICKS, id: old.id, patch: { status: 'shelved', shelvedAt: at, nextId: id }, opts: { ifRev: held.rev } },
      { op: 'set', coll: PICKS, id, data: json(doc) },
    ]);
  } catch (e) {
    if (e instanceof OfflineError) return 'offline';
    if (!(e instanceof ConflictError)) throw e;
    await db.refresh(PICKS);
    const next = getPick(old.id)?.nextId;
    return next ? { id: next } : 'lost';
  }
  hush(p, old.id);
  tell(p, { ...doc, id }, 'turn', `${p.me.name} has a question for you two`);
  return { id };
}

export const removePick = (id: string): void => later(db.merge(PICKS, id, { deletedAt: now() }));
export const unremovePick = (id: string): void => later(db.merge(PICKS, id, { deletedAt: null }));

/* Halves ------------------------------------------------------------------------------------------------------ */

type SlipPatch = Partial<Omit<SlipDoc, 'v' | 'maybes' | 'held'>> & { maybes?: Record<OptId, true | null> | null; held?: OptId[] | null };
export const saveSlip = (pickId: string, me: MemberId, patch: SlipPatch): void =>
  later(db.merge(SLIPS, slipId(pickId, me), { v: 1, ...patch }, { private: true }));
export const getSlip = (pickId: string, me: MemberId): SlipDoc | undefined => db.get<SlipDoc>(SLIPS, slipId(pickId, me))?.data;

/** What a swipe writes. Maybe is a no to the open deck and is remembered only here (spec 4.4). */
export function castVote(pickId: string, me: MemberId, main: BlindMatch, id: OptId, vote: 'yes' | 'maybe' | 'no'): void {
  if (vote === 'maybe') saveSlip(pickId, me, { maybes: { [id]: true } });
  else if (getSlip(pickId, me)?.maybes?.[id]) saveSlip(pickId, me, { maybes: { [id]: null } });
  main.vote(id, vote === 'yes' ? 'yes' : 'no');
}
export function takeBack(pickId: string, me: MemberId, main: BlindMatch, id: OptId): void {
  main.unvote(id);
  if (getSlip(pickId, me)?.maybes?.[id]) saveSlip(pickId, me, { maybes: { [id]: null } });
}

/** My half is in: first everything I was open to, then the mark. The write queue keeps that order. */
export function lockHalf(pickId: string, me: MemberId, main: Some<BlindMatch, 'myVotes' | 'matches'>, near: Some<BlindMatch, 'vote'>): void {
  const pick = getPick(pickId);
  if (!pick || pick.status !== 'open' || pick.stage !== 'swipe' || pick.halves?.swipe?.[me] !== undefined) return;
  const maybes = getSlip(pickId, me)?.maybes ?? {};
  for (const id of pick.order) {
    near.vote(id, main.myVotes[id] === 'yes' || main.matches.includes(id) || maybes[id] ? 'yes' : 'no');
  }
  later(db.merge(PICKS, pickId, { movedAt: now(), halves: { swipe: { [me]: now() } } }));
  if (Object.keys(maybes).length) saveSlip(pickId, me, { maybes: null });
}

export type Order = { order: OptId[] };
export async function sealOrder(pickId: string, me: MemberId, pair: SealedPair<Order>, order: OptId[]): Promise<void> {
  if (!pair.state.mine) await pair.seal({ order });
  later(db.merge(PICKS, pickId, { movedAt: now(), halves: { runoff: { [me]: now() } } }));
}

/* Saved sets and hidden cards --------------------------------------------------------------------------------- */

export function addSet(me: MemberId, s: Some<SetDoc, 'name' | 'emoji' | 'question' | 'mode'>, options: readonly Option[]): string {
  const id = newId();
  const at = now();
  const doc: SetDoc = { v: 1, ...s, name: cleanTitle(s.name, SET_NAME_MAX), options: optionMap(options, at), by: me, createdAt: at };
  later(db.set(SETS, id, json(doc)));
  return id;
}
const optionMap = (options: readonly Option[], at: number): Record<string, SetOption> =>
  Object.fromEntries(options.slice(0, SET_MAX).map((o, i) => [
    newId(), { title: o.title, ...(o.emoji ? { emoji: o.emoji } : {}), ...(o.src ? { src: o.src } : {}), at: at + i },
  ]));
export const patchSet = (id: string, patch: Partial<Some<SetDoc, 'name' | 'emoji' | 'question' | 'mode'>> | { deletedAt: number | null }): void =>
  later(db.merge(SETS, id, patch));
export const addToSet = (id: string, options: readonly Option[]): void => later(db.merge(SETS, id, { options: json(optionMap(options, now())) }));
export const patchSetOption = (id: string, key: string, patch: { title: string } | null): void => later(db.merge(SETS, id, { options: { [key]: patch } }));
/** The same usual, with today's options in place of the old ones. */
export function refillSet(set: SavedSet, options: readonly Option[], more: Some<SetDoc, 'question' | 'mode'>): void {
  const gone = Object.fromEntries(Object.keys(set.options).map((k) => [k, null]));
  later(db.merge(SETS, set.id, { ...more, options: json({ ...gone, ...optionMap(options, now()) }) }));
}
export const sameName = (sets: readonly SavedSet[], name: string): SavedSet | undefined => sets.find((s) => !s.deletedAt && norm(s.name) === norm(name) && norm(name) !== '');

export const hideCard = (cardId: string): void => later(db.set<HiddenDoc>(HIDDEN, cardId, { v: 1, at: now() }));
export const showCard = (cardId: string): void => later(db.del(HIDDEN, cardId));

/* The unsent form ---------------------------------------------------------------------------------------------- */

export const DRAFT_KEEPS_MS = 6 * 3_600_000;
export const getDraft = (me: MemberId): Draft | undefined => {
  const d = db.get<DraftSlip>(SLIPS, draftSlipId(me))?.data;
  return d?.draft && now() - d.at < DRAFT_KEEPS_MS ? d.draft : undefined;
};
export const saveDraft = (me: MemberId, draft: Draft): void => later(db.set(SLIPS, draftSlipId(me), json({ v: 1, draft, at: now() } satisfies DraftSlip), { private: true }));
export function clearDraft(me: MemberId): void {
  if (db.get(SLIPS, draftSlipId(me))) later(db.del(SLIPS, draftSlipId(me)));
}
