// Who decides about the pearl on two phones, and how the network delay is hidden (spec 5.4.3 to 5.4.5).
//
// A leg is one crossing, from a serve or a return to the next face line. Between returns the path depends only on the
// leg's starting values and the seeded currents, so both phones can compute all of it. The seat a leg travels toward
// owns it: only that phone decides whether it was returned, with its own otter and no delay.
import type { CourtInput, CourtState } from './court';
import { clampTo, type Path } from './pearl';
import { LIVE, STEP_MS } from './tuning';
import type { Pearl, Seat } from './types';

export interface Leg {
  serveNo: number;
  /** Returns so far, this leg's own included. */
  n: number;
  /** Play-clock ms at which it set off. */
  t0: number;
  start: Pearl;
  toward: Seat;
  /** Where the otter that hit it was; null on a serve. */
  px: number | null;
}

/** The message that hands a leg over. Values travel as full doubles, so both phones step the identical path. */
export interface LegMsg {
  k: 'leg'; s: number; n: number; t0: number;
  x: number; y: number; vx: number; vy: number; v: number; spin: number; px: number;
}
/** A paddle position; `w` is its width. */
export interface PaddleMsg { k: 'p'; s: number; x: number; w: number }
export type ChannelMsg = LegMsg | PaddleMsg;

const NUMBERS = ['s', 'n', 't0', 'x', 'y', 'vx', 'vy', 'v', 'spin', 'px'] as const;
export function isChannelMsg(raw: unknown): raw is ChannelMsg {
  if (typeof raw !== 'object' || raw === null) return false;
  const msg = raw as Record<string, unknown>;
  const all = (keys: readonly string[]): boolean => keys.every((key) => Number.isFinite(msg[key]));
  return msg.k === 'leg' ? all(NUMBERS) : msg.k === 'p' && all(['s', 'x', 'w']);
}

export const legMsg = (leg: Leg): LegMsg => ({ k: 'leg', s: leg.serveNo, n: leg.n, t0: leg.t0, ...leg.start, px: leg.px ?? leg.start.x });
export const legFrom = (msg: LegMsg): Leg => ({
  serveNo: msg.s, n: msg.n, t0: msg.t0, px: msg.px, toward: msg.vy > 0 ? 0 : 1,
  start: { x: msg.x, y: msg.y, vx: msg.vx, vy: msg.vy, v: msg.v, spin: msg.spin },
});

// ---------------------------------------------------------------- the ownership machine

export type Hold = 'waiting' | 'mine' | 'theirs' | 'settling' | 'frozen';

export interface Hand {
  seat: Seat;
  at: Hold;
  serveNo: number;
  rally: number;
  /** The leg in flight, or the last one. */
  leg: Leg | null;
  /** A leg that belongs to a serve this phone has not heard of yet. */
  early: Leg | null;
}

export type HandEvent =
  | { t: 'court'; court: CourtState }
  | { t: 'serve'; leg: Leg }
  | { t: 'returned'; leg: Leg }
  | { t: 'missed'; x: number }
  | { t: 'leg'; leg: Leg }
  /** The pearl should have reached the other otter long ago, or nothing has come of a slip or a pause. */
  | { t: 'silence' }
  | { t: 'freeze' }
  | { t: 'thaw' };

export type HandEffect = { t: 'send-leg'; leg: Leg } | { t: 'send'; input: CourtInput } | null;

export const newHand = (seat: Seat): Hand => ({ seat, at: 'frozen', serveNo: 0, rally: 0, leg: null, early: null });

export function stepHand(h: Hand, e: HandEvent): [Hand, HandEffect] {
  switch (e.t) {
    case 'court': {
      if (e.court.serveNo <= h.serveNo) return [h, null];
      const next: Hand = {
        ...h, serveNo: e.court.serveNo, rally: e.court.rally, at: e.court.heldBy === null ? 'waiting' : 'frozen', leg: null, early: null,
      };
      return h.early?.serveNo === next.serveNo && next.at === 'waiting' ? stepHand(next, { t: 'leg', leg: h.early }) : [next, null];
    }
    case 'serve':
      if (h.at !== 'waiting' || e.leg.serveNo !== h.serveNo) return [h, null];
      return [{ ...h, leg: e.leg, at: e.leg.toward === h.seat ? 'mine' : 'theirs' }, null];
    case 'returned':
      if (h.at !== 'mine') return [h, null];
      return [{ ...h, leg: e.leg, at: 'theirs' }, { t: 'send-leg', leg: e.leg }];
    case 'missed':
      if (h.at !== 'mine' || !h.leg) return [h, null];
      return [{ ...h, at: 'settling' }, { t: 'send', input: { k: 'slip', rally: h.rally, serveNo: h.serveNo, n: h.leg.n, x: e.x } }];
    case 'leg': {
      if (e.leg.toward !== h.seat) return [h, null];
      if (e.leg.serveNo > h.serveNo) return [{ ...h, early: e.leg }, null];
      if (e.leg.serveNo !== h.serveNo || (h.at !== 'theirs' && h.at !== 'waiting') || e.leg.n <= (h.leg?.n ?? 0)) return [h, null];
      return [{ ...h, leg: e.leg, at: 'mine' }, null];
    }
    case 'silence':
      if (h.at === 'theirs') return [{ ...h, at: 'settling' }, { t: 'send', input: { k: 'replay', serveNo: h.serveNo } }];
      if (h.at === 'settling' || h.at === 'frozen') return [h, { t: 'send', input: { k: 'replay', serveNo: h.serveNo } }];
      return [h, null];
    case 'freeze':
      return h.at === 'frozen' ? [h, null] : [{ ...h, at: 'frozen' }, null];
    case 'thaw':
      return h.at === 'frozen' ? [h, { t: 'send', input: { k: 'replay', serveNo: h.serveNo } }] : [h, null];
  }
}

// ---------------------------------------------------------------- hiding the delay

/** How late the far end of the court is shown, in ms. */
export const delayFor = (latencyMs: number | null): number =>
  clampTo((latencyMs ?? 80) + LIVE.delayPad, LIVE.delayMin, LIVE.delayMax);

const ms = (stepCount: number): number => stepCount * STEP_MS;

/**
 * A pearl going away from me: true time as far as the midline, then falling behind smoothly until it is `delay` ms
 * late at the far face, where it rests on the other otter's paws. Takes and returns ms since the leg set off.
 */
export function showLeaving(t: number, path: Path, delay: number): number {
  const mid = ms(path.mid);
  const face = ms(path.face);
  if (t <= mid) return Math.max(0, t);
  const span = face - mid;
  const u = (t - mid) / (span + delay);
  if (u >= 1) return face;
  // Starts at true speed and only ever slows down, so the pearl never jumps.
  const a = Math.min(2, (span + delay) / span);
  return mid + span * (a * u + (1 - a) * u * u);
}

export interface Arrival {
  /** The picture starts from the far face this many ms after the leg's (shifted) start. */
  lag: number;
  /** Very late news: the owner plays the whole leg this much later. Nobody loses time to react. */
  defer: number;
}

/** A pearl coming back whose news arrived `age` ms after it was hit. */
export function planArrival(age: number, path: Path, delay: number): Arrival {
  const late = Math.max(delay, age);
  const most = ms(path.mid) * LIVE.catchUp;
  const defer = Math.max(0, late - most);
  return { lag: late - defer, defer };
}

/** Pearl coming toward me: rests for `lag`, then plays at up to 1.5 times its speed until it is on time at the midline. */
export function showComing(t: number, path: Path, lag: number): number {
  const mid = ms(path.mid);
  if (t >= mid || lag <= 0 || mid <= lag) return Math.max(0, t);
  if (t <= lag) return 0;
  return ((t - lag) * mid) / (mid - lag);
}

