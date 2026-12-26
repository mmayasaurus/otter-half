// What a tap does, without any React: contributions that survive a lost signal, errands, dockets and the bunk.
import { getPref, setPref } from '@/core/prefs';
import { newId } from '@/core/sdk';
import type { Bundle, Id, MemberId } from '@/kits/rpg-engine';
import { RpgError } from '@/kits/rpg-save';
import type { Refusal, RpgApi, RpgLinks, RpgMomentsApi, StationId, TimerDoc } from '@/kits/rpg-save';
import { HOUR_MS, bonusRollsAt, errandId, payloadOf, splitPart } from './model';
import type { ErrandPayload, ErrandView, Part, Slot } from './model';
import { T, say } from './strings';

// ---- contributions --------------------------------------------------------------------------------------------------

/** One contribution whose answer never came. It stays on this phone until the server has said yes or no. */
export interface Pending { key: string; memberId: MemberId; stationId: StationId; part: Part }
export interface PendingStore { get(): Pending | null; set(p: Pending | null): void }
const PENDING = 'rpg-lodge.pending';
export const devicePending: PendingStore = { get: () => getPref<Pending | null>(PENDING, null), set: (p) => setPref(PENDING, p) };

export type PutResult = { k: 'in'; leveledTo?: number } | { k: 'refused'; reason: Refusal } | { k: 'unknown' };
type Contribute = Pick<RpgApi, 'contribute'>;

/** Asks with the note's key. Everything but a lost signal is a definite answer and clears the note. */
async function ask(rpg: Contribute, store: PendingStore, note: Pending): Promise<PutResult> {
  try {
    const { leveledTo } = await rpg.contribute(note.stationId, splitPart(note.part), note.key);
    store.set(null);
    return { k: 'in', ...(leveledTo ? { leveledTo } : {}) };
  } catch (err) {
    // 'offline' can also mean that the answer got lost on its way back: the same key finds out later
    if (!(err instanceof RpgError) || err.reason === 'offline') return { k: 'unknown' };
    store.set(null);
    return { k: 'refused', reason: err.reason };
  }
}
export function putIn(rpg: Contribute, store: PendingStore, i: Omit<Pending, 'key'>, key = `l${newId()}`): Promise<PutResult> {
  const note = { key, ...i };
  store.set(note);
  return ask(rpg, store, note);
}
/** Finishes what an earlier tap began. null: there was nothing to finish. */
export async function settlePending(rpg: Contribute, store: PendingStore, memberId: MemberId): Promise<(PutResult & { stationId: StationId }) | null> {
  const note = store.get();
  if (!note || note.memberId !== memberId) return null;
  return { stationId: note.stationId, ...(await ask(rpg, store, note)) };
}
/** Everything is in and the level did not move: the phone that tipped the scale vanished half-way. */
export const setInPlace = (rpg: Contribute, stationId: StationId, next: number): Promise<{ leveledTo?: number }> =>
  rpg.contribute(stationId, {}, `settle-${stationId}-${next}`);

/** The Yarn line of a new level, written by the phone that tipped the scale. */
export async function tellBuilt(rpg: Pick<RpgApi, 'say'>, i: {
  stationId: StationId; level: number; by: readonly MemberId[]; me: MemberId; chapterId: Id;
  yarn: readonly { kind: string; data?: Record<string, unknown> }[];
}): Promise<void> {
  if (i.yarn.some((y) => y.kind === 'station.built' && y.data?.station === i.stationId && y.data.level === i.level)) return;
  const names = new Set([...i.by, i.me]);
  await rpg.say({ by: names.size > 1 ? 'both' : i.me, kind: 'station.built', chapterId: i.chapterId, data: { station: i.stationId, level: i.level } });
}

// ---- errands --------------------------------------------------------------------------------------------------------

export async function sendErrand(rpg: Pick<RpgApi, 'startTimer'>, i: {
  me: MemberId; slot: Slot; errand: Pick<ErrandView, 'id' | 'hours'>; timers: readonly TimerDoc[]; level: number; bunkroom: number; at: number; durationMs?: number;
}): Promise<string> {
  const out = i.timers.find((t) => t.ownerId === i.me && t.status === 'running' && payloadOf(t).slot === i.slot);
  if (out) return out.id;
  const id = errandId(i.me, i.slot, i.at, i.timers);
  const payload: ErrandPayload = {
    v: 1, errandId: i.errand.id, hours: i.errand.hours, slot: i.slot, level: i.level, bonusRolls: bonusRollsAt(i.bunkroom), to: 'each',
  };
  return rpg.startTimer({ id, kind: 'errand', durationMs: i.durationMs ?? i.errand.hours * HOUR_MS, seedKey: id, payload });
}

/** After a claim, only the phone whose claim landed writes the Yarn line and leaves the notice. */
export async function tellBack(
  o: { rpg: Pick<RpgApi, 'say'>; moments: Pick<RpgMomentsApi, 'tell'>; links: Pick<RpgLinks, 'lodge'> },
  i: { timer: TimerDoc; me: MemberId; hero: string; errand?: string; chapterId: Id },
): Promise<void> {
  if (i.timer.claimed?.by !== i.me) return;
  await o.rpg.say({
    by: i.timer.ownerId, kind: 'errand.back', chapterId: i.chapterId,
    data: { errandId: payloadOf(i.timer).errandId, hero: i.hero, waved: i.timer.sendOff ? 1 : 0 },
  });
  const line = i.errand ? say(T.notice, { hero: i.hero, errand: i.errand }) : say(T.noticePlain, { hero: i.hero });
  await o.moments.tell('errand-back', { link: o.links.lodge(), line });
}

export const foundNothing = (b: Bundle): boolean => !Object.values(b.mats ?? {}).some((n) => n > 0) && !b.items?.length;

// ---- the spare bunk -------------------------------------------------------------------------------------------------

/** Both phones may call it: they computed the same number, and the feed keeps one line per chapter. */
export async function settleBunk(
  o: { rpg: Pick<RpgApi, 'setFlag'>; moments: Pick<RpgMomentsApi, 'post'>; links: Pick<RpgLinks, 'lodge'> },
  i: { chapterId: Id; index: number; lodger: string },
): Promise<void> {
  await o.rpg.setFlag(i.chapterId, 'bunk', i.index);
  await o.moments.post('lodger', say(T.feedLodger, { lodger: i.lodger }), { weight: 1, dedupeKey: `rpg.lodger.${i.chapterId}`, link: o.links.lodge() });
}
