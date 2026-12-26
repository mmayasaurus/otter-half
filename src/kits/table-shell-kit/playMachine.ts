// The playback queue, the proposal and the caption as one pure reducer (spec 4.6 to 4.8). Time comes in with the
// actions; session calls, timers and sound live in useTablePlay.ts.
//
// The one idea to hold on to: `shown` is what the board draws. It follows the session, except while commits are
// waiting to be animated; then it stays at the position before them and moves on one batch at a time.
import { canonicalJson } from '@/kits/table-core-kit';
import type { MemberId, Seat } from '@/kits/table-core-kit';
import { dwellMs, watchdogMs } from './catchup';
import type { Speed } from './catchup';
import type { Caption } from './types';

export interface Shown<S> {
  view: S;
  n: number;
}

/** One commit waiting to be animated. */
export interface Batch<S, E> {
  key: string;
  n: number;
  seat: Seat;
  by: MemberId | 'tide';
  mine: boolean;
  auto?: boolean;
  events: E[];
  lines: string[];
  note?: string;
  after: S;
  /** My own revealing move: nothing is shown until the server has it, or a refused roll could be peeked at. */
  gated?: boolean;
}

export interface Proposal<M> {
  move: M;
  key: string;
  at: number;
  reveals: boolean;
  note?: string;
}

export type Hold = 'none' | 'committing' | 'offline';

export interface Postcard {
  key: string;
  text: string;
  by: MemberId | 'tide';
  until: number;
}

export interface PlayState<S, M, E> {
  shown: Shown<S> | null;
  queue: Batch<S, E>[];
  playing: Batch<S, E> | null;
  startedAt: number;
  /** The View has called onPlayed for the playing batch. */
  landed: boolean;
  /** Nothing new starts before this time (a postcard being read, the "Earlier" line). */
  pauseUntil: number | null;
  /** The Catch-up chrome: null while moves are animated at table speed. */
  run: { step: number; total: number; replay: boolean; preface: boolean } | null;
  earlier: number;
  /** Highest commit number already queued or shown. */
  lastQueuedN: number;
  /** Highest commit animated in this mount (replays do not count). */
  lastPlayedN: number;
  doneKeys: string[];
  /** Something of the other side has been queued and not been marked as seen yet. */
  unseen: boolean;
  lastRun: { base: Shown<S>; batches: Batch<S, E>[] } | null;
  lastEvents: E[] | null;
  proposed: Proposal<M> | null;
  hold: Hold;
  heldAt: number | null;
  caption: (Caption & { until: number | null; at: number }) | null;
  postcard: Postcard | null;
  /** Goes up whenever the board should cross-fade to a position nobody animated. */
  fades: number;
}

export interface Timing {
  speed: Speed;
  reduced: boolean;
}

export type PlayAction<S, M, E> =
  | { t: 'start'; view: S; n: number; keys: string[]; events?: E[] | null }
  | { t: 'enqueue'; keys: string[]; batches: Batch<S, E>[]; pace: 'catchup' | 'live'; now: number; base?: Shown<S>; earlier?: number }
  | { t: 'replay'; run?: { base: Shown<S>; batches: Batch<S, E>[] } }
  | { t: 'known'; keys: string[]; unseen?: boolean }
  | { t: 'absorb'; key: string; view: S; n: number; events: E[] }
  /** A line that came with a move nobody animates here. */
  | { t: 'postcard'; key: string; text: string; by: MemberId | 'tide'; now: number }
  | { t: 'played'; key: string }
  | { t: 'tick'; now: number; timing: Timing }
  | { t: 'skip'; view: S; n: number }
  /** `keep`: both may move at once, so what I am lining up outlives a change on the other side. */
  | { t: 'resync'; view: S; n: number; fade: boolean; keep?: boolean }
  | { t: 'seen' }
  | { t: 'marks'; n: number; events: E[]; run: { base: Shown<S>; batches: Batch<S, E>[] } | null }
  | { t: 'propose'; move: M; key: string; reveals: boolean; now: number; note?: string }
  | { t: 'note'; note: string | undefined }
  | { t: 'cancel' }
  | { t: 'commit' }
  | { t: 'committed'; n: number }
  | { t: 'refused'; view: S; n: number }
  | { t: 'held'; view: S; n: number; proposal: Proposal<M> }
  | { t: 'release' }
  | { t: 'caption'; caption: Caption; now: number; for: number | null }
  | { t: 'uncaption'; kinds?: Caption['kind'][] }
  | { t: 'putAwayPostcard' };

export const POSTCARD_PAUSE_MS = 1200;
export const POSTCARD_LIFE_MS = 6000;
export const EARLIER_MS = 900;
const KEYS_KEPT = 12;

export function initialPlay<S, M, E>(): PlayState<S, M, E> {
  return {
    shown: null, queue: [], playing: null, startedAt: 0, landed: false, pauseUntil: null, run: null, earlier: 0, lastQueuedN: -1,
    lastPlayedN: -1, doneKeys: [], unseen: false, lastRun: null, lastEvents: null, proposed: null, hold: 'none', heldAt: null,
    caption: null, postcard: null, fades: 0,
  };
}

/** Nothing is being animated and nothing waits to be. */
export const isIdle = (s: PlayState<any, any, any>): boolean =>
  s.shown !== null && !s.playing && s.queue.length === 0 && !s.run && s.pauseUntil === null;

export const samePosition = (a: unknown, b: unknown): boolean => a === b || canonicalJson(a) === canonicalJson(b);

const withKeys = (known: string[], more: string[]): string[] => [...known, ...more.filter((k) => !known.includes(k))].slice(-KEYS_KEPT);

/** `say` and coach lines belong to one position and one proposal. */
const dropLine = <S, M, E>(s: PlayState<S, M, E>): PlayState<S, M, E>['caption'] =>
  s.caption && (s.caption.kind === 'say' || s.caption.kind === 'coach') ? null : s.caption;

const cleared = <S, M, E>(s: PlayState<S, M, E>, view: S, n: number, fade: boolean): PlayState<S, M, E> => ({
  ...s, shown: { view, n }, queue: [], playing: null, landed: false, pauseUntil: null, run: null, earlier: 0, lastQueuedN: n,
  fades: s.fades + (fade ? 1 : 0),
});

function enqueue<S, M, E>(s: PlayState<S, M, E>, a: Extract<PlayAction<S, M, E>, { t: 'enqueue' }>): PlayState<S, M, E> {
  const doneKeys = withKeys(s.doneKeys, a.keys);
  if (!a.batches.length) return { ...s, doneKeys };
  const from: PlayState<S, M, E> = a.base ? { ...s, shown: a.base, queue: [], playing: null } : s;
  if (!from.shown) return s; // cannot happen: the first batches always bring their base
  const mine = a.batches.some((b) => b.mine);
  const tail = from.queue[from.queue.length - 1] ?? from.playing;
  const base: Shown<S> = tail ? { view: tail.after, n: tail.n } : from.shown;
  const catchup = a.pace === 'catchup' && !mine;
  const earlier = a.earlier ?? 0;
  const run =
    catchup || from.run
      ? {
          step: from.run?.step ?? 0, total: (from.run?.total ?? 0) + a.batches.length, replay: from.run?.replay ?? false,
          preface: earlier > 0 && !from.run,
        }
      : null;
  return {
    ...from, doneKeys, run, queue: [...from.queue, ...a.batches], lastQueuedN: Math.max(from.lastQueuedN, ...a.batches.map((b) => b.n)),
    unseen: from.unseen || a.batches.some((b) => !b.mine), earlier: earlier || from.earlier,
    pauseUntil: run?.preface ? a.now + EARLIER_MS : from.pauseUntil,
    lastRun: mine ? null : from.lastRun && !a.base ? { ...from.lastRun, batches: [...from.lastRun.batches, ...a.batches] } : { base, batches: a.batches },
    ...(catchup ? { proposed: null, hold: from.hold === 'offline' ? 'none' : from.hold, heldAt: null } : {}),
  };
}

function finish<S, M, E>(s: PlayState<S, M, E>, now: number): PlayState<S, M, E> {
  const b = s.playing!;
  const post = b.note && !b.mine;
  return {
    ...s, shown: { view: b.after, n: b.n }, playing: null, landed: false, lastEvents: b.events, caption: dropLine(s),
    lastPlayedN: s.run?.replay ? s.lastPlayedN : Math.max(s.lastPlayedN, b.n),
    ...(post ? { postcard: { key: b.key, text: b.note!, by: b.by, until: now + POSTCARD_LIFE_MS } } : {}),
    ...(post && s.run && s.queue.length ? { pauseUntil: now + POSTCARD_PAUSE_MS } : {}),
  };
}

function tick<S, M, E>(state: PlayState<S, M, E>, now: number, timing: Timing): PlayState<S, M, E> {
  let s = state;
  for (;;) {
    if (s.playing) {
      const age = now - s.startedAt;
      const dwell = s.run ? dwellMs(s.run.total, timing.speed, timing.reduced) : 0;
      if (!(s.landed && age >= dwell) && age < watchdogMs(s.playing.events.length, timing.speed)) break;
      s = finish(s, now);
    } else if (s.pauseUntil !== null) {
      if (now < s.pauseUntil) break;
      s = { ...s, pauseUntil: null, run: s.run && { ...s.run, preface: false } };
    } else if (s.queue.length) {
      const [next, ...queue] = s.queue as [Batch<S, E>, ...Batch<S, E>[]];
      if (next.gated) break;
      s = { ...s, playing: next, queue, startedAt: now, landed: false, run: s.run && { ...s.run, step: s.run.step + 1 } };
    } else if (s.run) {
      s = { ...s, run: null, earlier: 0 };
    } else break;
  }
  if (s.caption?.until != null && now >= s.caption.until) s = { ...s, caption: null };
  if (s.postcard && !s.run && now >= s.postcard.until) s = { ...s, postcard: null };
  return s;
}

/** When the reducer next wants a tick, or null. `0` means at once. */
export function nextDeadline(s: PlayState<any, any, any>, timing: Timing): number | null {
  const times: number[] = [];
  if (s.playing) {
    const dwell = s.run ? dwellMs(s.run.total, timing.speed, timing.reduced) : 0;
    times.push(s.startedAt + (s.landed ? dwell : watchdogMs(s.playing.events.length, timing.speed)));
  } else if (s.pauseUntil !== null) times.push(s.pauseUntil);
  else if (s.queue.length ? !s.queue[0]!.gated : s.run) times.push(0);
  if (s.caption?.until != null) times.push(s.caption.until);
  if (s.postcard && !s.run) times.push(s.postcard.until);
  return times.length ? Math.min(...times) : null;
}

export function playReducer<S, M, E>(s: PlayState<S, M, E>, a: PlayAction<S, M, E>): PlayState<S, M, E> {
  switch (a.t) {
    case 'start':
      return { ...cleared(s, a.view, a.n, false), doneKeys: withKeys(s.doneKeys, a.keys), lastEvents: a.events ?? s.lastEvents };
    case 'enqueue':
      return enqueue(s, a);
    case 'replay': {
      const run = a.run ?? s.lastRun;
      if (!run?.batches.length || !isIdle(s)) return s;
      return {
        ...s, shown: run.base, queue: run.batches, lastRun: run, proposed: null, postcard: null, caption: dropLine(s),
        run: { step: 0, total: run.batches.length, replay: true, preface: false },
      };
    }
    case 'known':
      return { ...s, doneKeys: withKeys(s.doneKeys, a.keys), unseen: s.unseen || a.unseen === true };
    case 'absorb':
      return {
        ...s, shown: { view: a.view, n: a.n }, lastQueuedN: Math.max(s.lastQueuedN, a.n), lastEvents: a.events.length ? a.events : s.lastEvents, unseen: true,
        doneKeys: withKeys(s.doneKeys, [a.key]), lastRun: null,
      };
    case 'postcard':
      return { ...s, postcard: { key: a.key, text: a.text, by: a.by, until: a.now + POSTCARD_LIFE_MS } };
    case 'played':
      return s.playing?.key === a.key && !s.landed ? { ...s, landed: true } : s;
    case 'tick':
      return tick(s, a.now, a.timing);
    case 'skip': {
      const last = s.queue[s.queue.length - 1] ?? s.playing;
      return {
        ...cleared(s, a.view, a.n, true), lastEvents: last?.events ?? s.lastEvents, postcard: null,
        lastPlayedN: s.run?.replay ? s.lastPlayedN : Math.max(s.lastPlayedN, last?.n ?? -1),
      };
    }
    case 'resync': {
      const moved = !samePosition(s.shown?.view, a.view);
      const next = cleared(s, a.view, a.n, a.fade && moved);
      if (!moved) return next;
      // a move lined up on the old position means nothing on the new one
      const lined = a.keep ? {} : { proposed: null, hold: s.hold === 'offline' ? ('none' as const) : s.hold, heldAt: null };
      return { ...next, ...lined, lastRun: null, lastEvents: null, caption: dropLine(s) };
    }
    case 'seen':
      return s.unseen ? { ...s, unseen: false } : s;
    case 'marks':
      return isIdle(s) && s.shown?.n === a.n ? { ...s, lastEvents: s.lastEvents ?? a.events, lastRun: s.lastRun ?? a.run } : s;
    case 'propose':
      return {
        ...s, proposed: { move: a.move, key: a.key, at: a.now, reveals: a.reveals, ...(a.note ? { note: a.note } : {}) },
        hold: 'none', heldAt: null, postcard: null, caption: s.caption?.kind === 'notice' ? s.caption : null,
      };
    case 'note': {
      if (!s.proposed) return s;
      const { note: _old, ...rest } = s.proposed;
      return { ...s, proposed: a.note ? { ...rest, note: a.note } : rest };
    }
    case 'cancel':
      return s.proposed || s.hold === 'offline' ? { ...s, proposed: null, hold: s.hold === 'offline' ? 'none' : s.hold, heldAt: null, caption: dropLine(s) } : s;
    case 'commit':
      return { ...s, proposed: null, hold: 'committing', heldAt: null, caption: dropLine(s), postcard: null };
    case 'committed': {
      const open = (b: Batch<S, E>): Batch<S, E> => (b.gated ? { ...b, gated: false } : b);
      return { ...s, hold: 'none', queue: s.queue.map(open), lastQueuedN: Math.max(s.lastQueuedN, a.n) };
    }
    case 'refused':
      return { ...cleared(s, a.view, a.n, !samePosition(s.shown?.view, a.view)), hold: 'none', heldAt: null, proposed: null };
    case 'held':
      return { ...cleared(s, a.view, a.n, false), hold: 'offline', heldAt: a.n, proposed: a.proposal };
    case 'release':
      return s.hold === 'offline' ? { ...s, hold: 'none', heldAt: null } : s;
    case 'caption':
      if (a.caption.kind === 'why' && s.caption?.text === a.caption.text && a.now - s.caption.at < 1000) return s;
      return { ...s, caption: { ...a.caption, at: a.now, until: a.for === null ? null : a.now + a.for } };
    case 'uncaption':
      return s.caption && (!a.kinds || a.kinds.includes(s.caption.kind)) ? { ...s, caption: null } : s;
    case 'putAwayPostcard':
      return s.postcard ? { ...s, postcard: null } : s;
  }
}
