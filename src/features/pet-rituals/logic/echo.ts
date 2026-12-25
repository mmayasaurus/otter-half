// Breath echoes: from thumb events to beats, and from beats to a playback clock. Pure; time is passed in.
import { ECHO } from '../constants';
import type { KeepRule } from '../constants';
import type { ThumbEvent } from './phase';

export type { ThumbEvent } from './phase';

/** `pet-rituals.echoes/<id>` */
export interface EchoDoc {
  v: 1;
  by: string;
  /** For ordering only: never shown. */
  at: number;
  /** ms, [in, out, in, out, …], already normalised */
  beats: number[];
  totalMs: number;
  cycles: number;
  input: 'hold' | 'tap';
  note?: string;
  noteId?: string;
  ripples?: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

function median(list: readonly number[]): number | undefined {
  if (list.length === 0) return undefined;
  const s = [...list].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Add an event, ignoring a repeated kind, a first breath out, and a clock that ran backwards. */
export function pushEvent(events: readonly ThumbEvent[], next: ThumbEvent): ThumbEvent[] {
  const last = events[events.length - 1];
  if (last ? last.k === next.k : next.k !== 'in') return events as ThumbEvent[];
  return [...events, last && next.at < last.at ? { ...next, at: last.at } : next];
}

/** Strictly alternating events that start with a breath in. */
const alternating = (events: readonly ThumbEvent[]): ThumbEvent[] => events.reduce<ThumbEvent[]>(pushEvent, []);

/** Phases shorter than a bounce are slips of the thumb: the shortest goes first and its neighbours merge. */
function withoutBounces(events: readonly ThumbEvent[]): ThumbEvent[] {
  const ev = alternating(events);
  for (;;) {
    let at = -1;
    let shortest: number = ECHO.bounceMs;
    for (let i = 0; i + 1 < ev.length; i++) {
      const len = ev[i + 1].at - ev[i].at;
      if (len < shortest) { shortest = len; at = i; }
    }
    if (at < 0) return ev;
    ev.splice(at, 2);
  }
}

/** Alternating phase lengths [in, out, in, out, …] of a recording that ended at `endMs`. Always an even count. */
export function buildBeats(events: readonly ThumbEvent[], endMs: number): number[] {
  const ev = withoutBounces(events);
  // A breath in that never turned is not part of the echo; the breath out before it ends where it began.
  const open = ev[ev.length - 1]?.k === 'out';
  const beats: number[] = [];
  for (let i = 0; i + 1 < ev.length; i++) beats.push(ev[i + 1].at - ev[i].at);
  if (open) {
    const usual = median(beats.filter((_, i) => i % 2 === 1));
    const last = Math.max(0, endMs - ev[ev.length - 1].at);
    beats.push(usual !== undefined && last < usual / 2 ? usual : last);
  }
  return beats.length >= 2 ? beats : [];
}

/** One comfortable cycle: at least six seconds, on a 50 ms grid. */
function easeCycle(inMs: number, outMs: number): [number, number] {
  const total = inMs + outMs;
  const k = total > 0 && total < ECHO.minCycleMs ? ECHO.minCycleMs / total : 1;
  const grid = (v: number): number => Math.round((v * k) / ECHO.roundMs) * ECHO.roundMs;
  const a = grid(inMs);
  const b = grid(outMs);
  return [a, Math.max(b, ECHO.minCycleMs - a)];
}

/** Makes any recording safe to follow: never faster than ten breaths a minute, never longer than three minutes. */
export function normaliseBeats(beats: readonly number[]): number[] {
  const out: number[] = [];
  let total = 0;
  for (let i = 0; i + 1 < beats.length; i += 2) {
    const [a, b] = easeCycle(clamp(beats[i], ECHO.inMinMs, ECHO.inMaxMs), clamp(beats[i + 1], ECHO.outMinMs, ECHO.outMaxMs));
    if (total + a + b > ECHO.maxRecordMs) break;
    total += a + b;
    out.push(a, b);
  }
  return out;
}

/** The same rhythm at another pace. The six-second floor still holds. */
export function scaleBeats(beats: readonly number[], factor: number): number[] {
  const out: number[] = [];
  for (let i = 0; i + 1 < beats.length; i += 2) out.push(...easeCycle(beats[i] * factor, beats[i + 1] * factor));
  return out;
}

export function isKeepable(beats: readonly number[], rule: Pick<KeepRule, 'minCycles' | 'minKeepMs'>): boolean {
  return beats.length >= 2 * rule.minCycles && beats.length % 2 === 0 && sum(beats) >= rule.minKeepMs;
}

/**
 * When a running recording is over by itself, the moment it ended; otherwise null. After three minutes the breath
 * in progress may complete; twenty seconds without a thumb end it too.
 */
export function recordingEnd(events: readonly ThumbEvent[], nowMs: number): number | null {
  const first = events[0];
  const last = events[events.length - 1];
  if (!first || !last) return null;
  if (last.k === 'in' && last.at - first.at >= ECHO.maxRecordMs) return last.at;
  const hard = first.at + ECHO.hardStopMs;
  if (nowMs - last.at >= ECHO.idleStopMs && last.at + ECHO.idleStopMs <= hard) {
    const outs = events.slice(1).flatMap((e, i) => (e.k === 'in' ? [e.at - events[i].at] : []));
    return last.at + Math.min(ECHO.idleStopMs, median(outs) ?? 6000);
  }
  return nowMs >= hard ? hard : null;
}

export interface EchoFrame {
  kind: 'in' | 'out';
  /** index into beats */
  index: number;
  cycle: number;
  /** 0..1 inside the phase */
  progress: number;
  /** 0..1 */
  lungs: number;
  phaseRemainingMs: number;
  ended: boolean;
}

/** Playback: what the swell looks like `elapsedMs` into an echo. A boundary belongs to the next phase. */
export function echoClock(beats: readonly number[]): (elapsedMs: number) => EchoFrame {
  const ends: number[] = [];
  let total = 0;
  for (const b of beats) ends.push((total += b));
  return (elapsedMs) => {
    const t = Math.max(0, elapsedMs);
    const index = ends.findIndex((end) => t < end);
    if (index < 0) {
      const last = Math.max(0, beats.length - 1);
      return { kind: 'out', index: last, cycle: last >> 1, progress: 1, lungs: 0, phaseRemainingMs: 0, ended: true };
    }
    const kind = index % 2 === 0 ? 'in' : 'out';
    const progress = 1 - (ends[index] - t) / beats[index];
    const rise = (1 - Math.cos(Math.PI * progress)) / 2;
    return { kind, index, cycle: index >> 1, progress, lungs: kind === 'in' ? rise : 1 - rise, phaseRemainingMs: ends[index] - t, ended: false };
  };
}

/** Where the cycle holding `elapsedMs` began (the last cycle once the echo is over). */
export function cycleStartMs(beats: readonly number[], elapsedMs: number): number {
  let start = 0;
  for (let i = 0; i + 1 < beats.length; i += 2) {
    const end = start + beats[i] + beats[i + 1];
    if (elapsedMs < end || i + 3 >= beats.length) return start;
    start = end;
  }
  return start;
}

export function echoLabel(totalMs: number): string {
  return totalMs < 90_000 ? 'About a minute' : totalMs < 150_000 ? 'About two minutes' : 'About three minutes';
}
export const breathCount = (cycles: number): string => `${cycles} ${cycles === 1 ? 'breath' : 'breaths'}`;

/** Minutes for the care log: the calm kit's rule, for time this module measures itself. */
export function careMinutes(ms: number): { counted: boolean; minutes: number } {
  const sec = Math.floor(Math.max(0, ms) / 1000);
  const counted = sec >= ECHO.countAfterSec;
  return { counted, minutes: counted ? Math.max(1, Math.round(sec / 60)) : 0 };
}

/** Whether a document from the other phone is an echo this version can play. */
export function validEchoDoc(d: unknown): d is EchoDoc {
  if (typeof d !== 'object' || d === null) return false;
  const e = d as Partial<EchoDoc>;
  if (e.v !== 1 || typeof e.by !== 'string' || typeof e.at !== 'number' || !Array.isArray(e.beats)) return false;
  const n = e.beats.length;
  if (n < 2 || n % 2 !== 0 || (e.note !== undefined && typeof e.note !== 'string')) return false;
  return e.beats.every((b, i) => Number.isFinite(b) && b >= ECHO.inMinMs && b <= (i % 2 === 0 ? ECHO.inMaxMs : ECHO.outMaxMs)) && sum(e.beats) <= ECHO.maxRecordMs;
}
