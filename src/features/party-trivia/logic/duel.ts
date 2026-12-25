// The live Duel as one pure reducer over the room document. Either phone may attempt any step: an action that
// no longer applies returns the same state, so duplicates are harmless.
import { rng } from '@/core/gamekit';
import {
  AUTO_NEXT_MS, DRIVER_LAG_MS, DROP_MS, DUEL_PATTERN, DUEL_ROUNDS, GRACE_MS, MAX_VOIDS, PICK_MS,
  ROOM_IDLE_MS, TB_WINDOW_MS, TIEBREAK_ROUND, WINDOW_MS, type Pace,
} from '../config';
import type { CategoryId, Difficulty, DuelRoom, LiveAnswer, MemberId, Seat, StepItem } from './types';
import { livePick, livePoints, tieBreak } from './score';

export function newDuelRoom(input: {
  seats: [MemberId, MemberId]; createdBy: MemberId; at: number; pace: Pace; seed: string;
}): DuelRoom {
  return {
    v: 1, kind: 'duel', phase: 'lobby', seats: input.seats, createdBy: input.createdBy, createdAt: input.at,
    touchedAt: input.at, pace: input.pace, seed: input.seed, roundNo: 0, voids: 0, chosen: {}, scores: [0, 0], log: [],
  };
}

export function tierOfRound(roundNo: number): Difficulty | 'n' {
  return roundNo >= TIEBREAK_ROUND ? 'n' : DUEL_PATTERN[roundNo - 1]!;
}

export function windowOf(pace: Pace, roundNo: number): number {
  return roundNo >= TIEBREAK_ROUND ? TB_WINDOW_MS[pace] : WINDOW_MS[pace];
}

/** Who chooses the category: alternating, except round 7, which belongs to whoever is behind. */
export function pickerFor(seed: string, roundNo: number, scores: readonly [number, number]): Seat {
  if (roundNo === DUEL_ROUNDS && scores[0] !== scores[1]) return scores[0] < scores[1] ? 0 : 1;
  const first = rng(seed).int(0, 1);
  return ((first + roundNo - 1) % 2) as Seat;
}

/**
 * Three category tiles. `fresh` are switched-on categories with an unseen question in this round's tier;
 * `on` is every switched-on category, used to fill up when fewer than three qualify.
 */
export function makeOffer(
  seed: string, roundNo: number, fresh: readonly CategoryId[], on: readonly CategoryId[],
  chosen: Partial<Record<CategoryId, number>>,
): CategoryId[] {
  const r = rng(`${seed}:offer:${roundNo}`);
  const times = (c: CategoryId): number => chosen[c] ?? 0;
  const order = (list: readonly CategoryId[], label: string): CategoryId[] =>
    r.fork(label).shuffle([...list].sort()).sort((a, b) => times(a) - times(b));
  const good = order(fresh.filter((c) => on.includes(c) && times(c) < 2), 'fresh');
  const rest = order(on.filter((c) => !good.includes(c)), 'rest');
  return [...good, ...rest].slice(0, 3);
}

export type DuelAction =
  | { t: 'start'; at: number; startAt: number; offer: CategoryId[] }
  | { t: 'pick'; at: number; roundNo: number; cat: CategoryId; item: StepItem; openAt: number }
  | {
      t: 'commit'; at: number; roundNo: number; itemId: string; answers: [LiveAnswer, LiveAnswer];
      /** Tiles for the next round (rounds 1-6). */
      offer?: CategoryId[];
      /** The tide-breaker, drawn beforehand when round 7 leaves the scores level. */
      tb?: { item: StepItem; openAt: number };
    }
  | { t: 'replace'; at: number; roundNo: number; itemId: string; item: StepItem; openAt: number }
  | { t: 'close'; at: number };

/** A round nobody scores: someone's phone was asleep, or someone sat it out. */
export function isWashed(s: Pick<DuelRoom, 'voids'>, answers: readonly LiveAnswer[]): boolean {
  return s.voids < MAX_VOIDS && answers.some((a) => a.late || a.pass);
}

export function pointsFor(s: DuelRoom, answers: readonly [LiveAnswer, LiveAnswer]): [number, number] {
  const window = windowOf(s.pace, s.roundNo);
  const one = (a: LiveAnswer): number => livePoints(livePick(a) === s.item?.a, a.ms, window, s.roundNo);
  return s.item?.num ? [0, 0] : [one(answers[0]), one(answers[1])];
}

/** Whether committing these answers in round 7 needs a tide-breaker. */
export function needsTideBreaker(s: DuelRoom, answers: readonly [LiveAnswer, LiveAnswer]): boolean {
  if (s.roundNo !== DUEL_ROUNDS) return false;
  const pts = pointsFor(s, answers);
  return s.scores[0] + pts[0] === s.scores[1] + pts[1];
}

const pickBy = (pace: Pace, from: number): { pickBy?: number } => (WINDOW_MS[pace] ? { pickBy: from + PICK_MS } : {});

export function duelReduce(s: DuelRoom, a: DuelAction): DuelRoom {
  if (s.phase === 'done' || s.phase === 'closed') return s;
  if (a.t === 'close') return { ...s, phase: 'closed', touchedAt: a.at };
  if (a.t === 'start') {
    if (s.phase !== 'lobby') return s;
    return {
      ...s, phase: 'pick', touchedAt: a.at, startAt: a.startAt, roundNo: 1, voids: 0,
      picker: pickerFor(s.seed, 1, s.scores), offer: a.offer, ...pickBy(s.pace, a.startAt),
    };
  }
  if (a.roundNo !== s.roundNo) return s;
  if (a.t === 'pick') {
    if (s.phase !== 'pick') return s;
    const { pickBy: _done, ...rest } = s;
    return {
      ...rest, phase: 'question', touchedAt: a.at, cat: a.cat, item: a.item, openAt: a.openAt,
      chosen: { ...s.chosen, [a.cat]: (s.chosen[a.cat] ?? 0) + 1 },
    };
  }
  if (s.phase !== 'question' || s.item?.id !== a.itemId) return s;
  if (a.t === 'replace') {
    return s.voids >= MAX_VOIDS ? s : { ...s, touchedAt: a.at, item: a.item, openAt: a.openAt, voids: s.voids + 1 };
  }
  return commit(s, a);
}

function commit(s: DuelRoom, a: Extract<DuelAction, { t: 'commit' }>): DuelRoom {
  if (isWashed(s, a.answers)) return s;
  const item = s.item!;
  if (s.roundNo >= TIEBREAK_ROUND) {
    const n = a.answers.map((x) => (x.pass ? null : x.n ?? null)) as [number | null, number | null];
    const timed = WINDOW_MS[s.pace] > 0;
    const guess = (i: Seat): { n: number | null; ms?: number } => ({ n: n[i], ...(timed ? { ms: a.answers[i].ms } : {}) });
    return {
      ...s, phase: 'done', touchedAt: a.at, tb: { item, n, ms: [a.answers[0].ms, a.answers[1].ms] },
      ...tieBreak(item.num!.value, guess(0), guess(1)),
    };
  }
  const pts = pointsFor(s, a.answers);
  const scores: [number, number] = [s.scores[0] + pts[0], s.scores[1] + pts[1]];
  const log = [...s.log, {
    roundNo: s.roundNo, item, picks: [livePick(a.answers[0]), livePick(a.answers[1])] as [number | null, number | null],
    ms: [a.answers[0].ms, a.answers[1].ms] as [number, number], pts,
  }];
  if (s.roundNo === DUEL_ROUNDS) {
    if (scores[0] !== scores[1]) {
      return {
        ...s, phase: 'done', touchedAt: a.at, scores, log, winner: scores[0] > scores[1] ? 0 : 1, decidedBy: 'points',
      };
    }
    // The committing phone draws the tide-breaker first; without one this round cannot be closed yet.
    if (!a.tb) return s;
    return {
      ...s, touchedAt: a.at, scores, log, roundNo: TIEBREAK_ROUND, voids: 0, cat: a.tb.item.cat, item: a.tb.item, openAt: a.tb.openAt,
    };
  }
  if (!a.offer?.length) return s;
  const { cat: _cat, item: _item, openAt: _openAt, ...rest } = s;
  const roundNo = s.roundNo + 1;
  return {
    ...rest, phase: 'pick', touchedAt: a.at, scores, log, roundNo, voids: 0,
    picker: pickerFor(s.seed, roundNo, scores), offer: a.offer, ...pickBy(s.pace, a.at),
  };
}

/** A room nobody has touched for half an hour, or that was called off. */
export function roomClosed(s: DuelRoom, now: number): boolean {
  return s.phase === 'closed' || (s.phase !== 'done' && now - s.touchedAt > ROOM_IDLE_MS);
}

/** When this seat's phone performs an automatic step that falls due at `due` (driver rule, 4.5). */
export const driverDue = (due: number, seat: Seat): number => due + (seat === 0 ? 0 : DRIVER_LAG_MS);

/** What my phone submits when the clock beat me, or null while there is still time (or no clock). */
export function timeoutAnswer(s: DuelRoom, now: number): LiveAnswer | null {
  const window = windowOf(s.pace, s.roundNo);
  if (s.phase !== 'question' || !window || s.openAt === undefined || now < s.openAt + window) return null;
  const late = now - (s.openAt + window) > DROP_MS;
  return { ...(s.item?.num ? { n: null } : { pick: null }), ms: window, ...(late ? { late: true as const } : {}) };
}

/** The partner's answer is overdue: show the pause overlay. */
export function partnerOverdue(s: DuelRoom, now: number, theyAnswered: boolean): boolean {
  const window = windowOf(s.pace, s.roundNo);
  return s.phase === 'question' && !theyAnswered && window > 0 && s.openAt !== undefined && now > s.openAt + window + GRACE_MS;
}

/** The first moment the automatic "Next" may fire after a reveal; Infinity without a clock. */
export const autoNextAt = (s: DuelRoom, revealedAt: number): number => (WINDOW_MS[s.pace] ? revealedAt + AUTO_NEXT_MS : Infinity);

