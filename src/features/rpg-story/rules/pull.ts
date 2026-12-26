// The rope with two ends (spec 4.9). Every change is a pure function on PullState that answers undefined for "no change",
// so it can run inside a compare-and-set.
import { rollInt } from '@/kits/rpg-engine';
import { FRAY } from '../types';
import type { Cast, Id, MemberId, PullEndState, PullState, Seat } from '../types';
import type { Ask, PullModel } from '../script';

export type EndIndex = 0 | 1;
export const otherEnd = (end: EndIndex): EndIndex => (end === 0 ? 1 : 0);

export const BAR = 1500;
/** Shorter than this is a tap, which latches. */
export const LATCH_MS = 250;
export const COUNTDOWN_MS = 3000;
/** A pull message is believed this long. */
export const TRUST_MS = 1500;
export const TRIES_BEFORE_HINT = 2;

/** Units after `ms` more milliseconds on the rope. The bar never empties. */
export const fill = (bar: number, ms: number, both: boolean): number => Math.min(BAR, bar + Math.max(0, ms) * (both ? 1 : 0.5));

const freshEnd = (): PullEndState => ({ step: 0, picks: [] });

/** A pull nobody has touched. Fixed seats and Fray's seat are taken from the start. */
export function freshPull(beat: Id, model: Pick<PullModel, 'fixedSeats'>, cast: Cast): PullState {
  const ends: [PullEndState, PullEndState] = [freshEnd(), freshEnd()];
  if (model.fixedSeats) cast.forEach((hero, i) => { ends[i]!.by = hero.id; });
  return { beat, ends };
}

export const endOf = (pull: PullState, id: MemberId): EndIndex | null => (pull.ends[0].by === id ? 0 : pull.ends[1].by === id ? 1 : null);
const started = (pull: PullState): boolean => pull.ends.some((e) => e.step > 0);
const setEnd = (pull: PullState, end: EndIndex, next: PullEndState): PullState => ({
  ...pull, ends: end === 0 ? [next, pull.ends[1]] : [pull.ends[0], next],
});

/** Takes a free end; from my own untouched end I may still walk over to the other. */
export function takeEnd(pull: PullState, end: EndIndex, me: MemberId, o: { bothHere?: boolean; now?: number } = {}): PullState | undefined {
  if (pull.ends[end].by !== undefined) return undefined;
  const mine = endOf(pull, me);
  if (mine !== null && started(pull)) return undefined;
  let next = mine === null ? pull : setEnd(pull, mine, freshEnd());
  next = setEnd(next, end, { ...next.ends[end], by: me });
  return withCountdown(next, o);
}

/** The second paw on the rope starts the count, when both are here to see it and nothing has moved. */
function withCountdown(pull: PullState, o: { bothHere?: boolean; now?: number }): PullState {
  const taken = pull.ends.every((e) => e.by !== undefined && e.by !== FRAY);
  return taken && o.bothHere && o.now !== undefined && pull.startAt === undefined && !started(pull) ? { ...pull, startAt: o.now + COUNTDOWN_MS } : pull;
}

/** Either may ask for the other end until anybody has finished a heave. */
export const canSwap = (pull: PullState, model: Pick<PullModel, 'fixedSeats'>): boolean =>
  !model.fixedSeats && !started(pull) && pull.ends.some((e) => e.by !== undefined);
export function swapEnds(pull: PullState): PullState | undefined {
  if (started(pull)) return undefined;
  const [x, y] = pull.ends;
  const withBy = (by: PullEndState['by']): PullEndState => ({ ...freshEnd(), ...(by !== undefined ? { by } : {}) });
  return { ...pull, ends: [withBy(y.by), withBy(x.by)] };
}

/** Whether the next heave at my end is open: together we go step by step, apart my end runs straight through. */
export function stepOpen(pull: PullState, end: EndIndex, total: number, otherInRun: boolean): 'done' | 'open' | 'wait' {
  const mine = pull.ends[end];
  const theirs = pull.ends[otherEnd(end)];
  if (mine.step >= total) return 'done';
  return !otherInRun || theirs.by === FRAY || theirs.step >= mine.step ? 'open' : 'wait';
}

export function finishStep(pull: PullState, end: EndIndex, o: { me: MemberId; step: number; picks: Id[]; total: number; at: number }): PullState | undefined {
  const mine = pull.ends[end];
  if (mine.by !== o.me || mine.step !== o.step || mine.step >= o.total) return undefined;
  const step = mine.step + 1;
  return setEnd(pull, end, { ...mine, step, picks: [...mine.picks, ...o.picks], ...(step === o.total ? { doneAt: o.at } : {}) });
}

/** Fray takes whatever is left at the end that is not mine. The Sway goes to a partner who was not there. */
export function frayFinishes(pull: PullState, end: EndIndex, o: { total: number; at: number; partner: MemberId | null }): PullState | undefined {
  const it = pull.ends[end];
  if (it.doneAt !== undefined) return undefined;
  const theirs = it.by !== undefined && it.by !== FRAY;
  return {
    ...setEnd(pull, end, { ...it, by: it.by ?? FRAY, step: o.total, doneAt: o.at, ...(theirs ? { helped: 'fray' as const } : {}) }),
    ...(o.partner ? { swayTo: o.partner } : {}),
  };
}

/** The end where `me` could still add a paw after Fray held it. */
export function lateEnd(pull: PullState | undefined, me: MemberId, total: number): EndIndex | null {
  if (!pull) return null;
  for (const end of [0, 1] as const) {
    const it = pull.ends[end];
    const mine = it.helped === 'fray' ? it.by === me : it.by === FRAY && pull.ends[otherEnd(end)].by !== me;
    if (mine && it.doneAt !== undefined && (it.late === undefined || (it.late.by === me && it.late.step < total))) return end;
  }
  return null;
}
export function lateStep(pull: PullState, end: EndIndex, o: { me: MemberId; step: number; total: number; at: number }): PullState | undefined {
  if (lateEnd(pull, o.me, o.total) !== end) return undefined;
  const it = pull.ends[end];
  if ((it.late?.step ?? 0) !== o.step) return undefined;
  return setEnd(pull, end, { ...it, late: { by: o.me, at: o.at, step: o.step + 1 } });
}

/** The real members who held an end. */
export const pullers = (pull: PullState | undefined): MemberId[] =>
  (pull?.ends ?? []).filter((e) => e.by !== undefined && e.by !== FRAY && e.helped === undefined).map((e) => e.by!);

// ----- what an end is asked --------------------------------------------------------------------------------------------

/** Does this answer hold? `used` are the picks of this end so far. */
export const answerHolds = (ask: Ask, pick: Id, used: readonly Id[]): boolean =>
  (ask.rule === 'no-repeat' ? !used.includes(pick) || ask.options.every((o) => used.includes(o.id)) : ask.right === undefined || ask.right === pick);
/** The option to point out after a few tries. */
export const holdingOption = (ask: Ask, used: readonly Id[]): Id | undefined => ask.options.find((o) => answerHolds(ask, o.id, used))?.id;
export const slipLine = (ask: Ask, pick: Id): string | undefined => (typeof ask.slip === 'string' ? ask.slip : ask.slip[pick]);

/** Which answers of an end belong to a step: one per ask, in order. */
export function picksAt(model: Pick<PullModel, 'steps'>, end: EndIndex, picks: readonly Id[], step: number): Id[] {
  const before = model.steps.slice(0, step).reduce((n, s) => n + s.asks[end].length, 0);
  return picks.slice(before, before + (model.steps[step]?.asks[end].length ?? 0));
}
/** The line for a finished step: a table of both answers when the content has one, else the heave. */
export function heaveLine(model: Pick<PullModel, 'steps'>, pull: PullState, step: number): string {
  const s = model.steps[step];
  if (!s) return '';
  const key = ([0, 1] as const).map((end) => picksAt(model, end, pull.ends[end].picks, step)[0] ?? '').join('|');
  return s.table?.[key] ?? s.heave;
}

/** How far the knot has come undone at an end, 0 to 100, with the bar of the step in hand. */
export const endProgress = (step: number, total: number, bar = 0): number =>
  Math.min(100, Math.round((100 * (step + (step < total ? bar / BAR : 0))) / Math.max(1, total)));

/** Both in the hat: a fair toss between two names. */
export const hatToss = (seed: string, key: string): 0 | 1 => rollInt(seed, key, 2) as 0 | 1;
export const seatOfEnd = (end: EndIndex): Seat => (end === 0 ? 'a' : 'b');
