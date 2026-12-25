// Canvas Kit — the live ink wire protocol and the watcher's reducer. Pure: no channel, no timers, no canvas.
import { RULES } from './constants';
import { encodeDrawing, tryDecodeDrawing } from './codec';
import { strokeDuration } from './geometry';
import type { Drawing, Stroke } from './types';

export type InkStyle = [color: number, width: number, erase: 0 | 1, t: number];
export type InkHi = { k: 'hi'; s: string; q: number; n: number; a: 1 | 0.8; m: 0 | 1 };
export type InkBatch = { k: 'b'; s: string; q: number; i: number; st?: InkStyle; p: number[]; e?: 1 };
export type InkUndo = { k: 'u'; s: string; q: number; n: number };
export type InkClear = { k: 'c'; s: string; q: number };
export type InkSnap = { k: 'snap'; s: string; q: number; part: number; parts: number; d: string; m: 0 | 1 };
export type InkWatch = { k: 'w'; s: string | null; need: 0 | 1 };
export type InkMsg = InkHi | InkBatch | InkUndo | InkClear | InkSnap | InkWatch;
/** The messages that carry drawing data and a sequence number. */
export type InkData = InkBatch | InkUndo | InkClear;

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/** Channel traffic is untrusted JSON: accept only well-formed messages. */
export function isInkMsg(v: unknown): v is InkMsg {
  if (!v || typeof v !== 'object') return false;
  const m = v as Record<string, unknown>;
  if (m.k === 'w') return (m.s === null || typeof m.s === 'string') && (m.need === 0 || m.need === 1);
  if (typeof m.s !== 'string' || !isInt(m.q) || m.q < 0) return false;
  switch (m.k) {
    case 'hi':
      return isInt(m.n) && m.n >= 0 && (m.a === 1 || m.a === 0.8) && (m.m === 0 || m.m === 1);
    case 'b': {
      if (!isInt(m.i) || m.i < 0 || !Array.isArray(m.p) || m.p.length % 3 !== 0) return false;
      if (!m.p.every((n) => isInt(n) && n >= 0)) return false;
      if (m.e !== undefined && m.e !== 1) return false;
      if (m.st === undefined) return true;
      return Array.isArray(m.st) && m.st.length === 4 && m.st.every((n) => isInt(n) && n >= 0);
    }
    case 'u':
      return isInt(m.n) && m.n >= 0;
    case 'c':
      return true;
    case 'snap':
      return isInt(m.part) && isInt(m.parts) && m.parts >= 1 && m.part >= 0 && m.part < m.parts &&
        m.parts <= 64 && typeof m.d === 'string' && (m.m === 0 || m.m === 1);
    default:
      return false;
  }
}

/** A random 6-character session id for a drawer. `random` returns numbers in [0, 1). */
export function newSessionId(random: () => number = Math.random): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  let id = '';
  for (let i = 0; i < 6; i++) id += alphabet[Math.floor(random() * alphabet.length) % alphabet.length];
  return id;
}

/** The drawer's answer to a snapshot request: the whole page, split into parts that fit a channel message. */
export function buildSnapshot(
  session: string, q: number, aspect: 1 | 0.8, committed: readonly Stroke[], active: Stroke | null, ms: number,
  partChars: number = RULES.SNAP_PART_CHARS,
): InkSnap[] {
  const live = active && active.pts.length >= 3 ? active : null;
  const strokes = live ? [...committed, live] : [...committed];
  const text = encodeDrawing({ v: 1, aspect, strokes, ms });
  const parts = Math.max(1, Math.ceil(text.length / partChars));
  const out: InkSnap[] = [];
  for (let part = 0; part < parts; part++) {
    out.push({
      k: 'snap', s: session, q, part, parts, m: live ? 1 : 0,
      d: text.slice(part * partChars, (part + 1) * partChars),
    });
  }
  return out;
}

export interface WatchState {
  /** the drawer session being followed, or null before the first hello */
  s: string | null;
  /** last data sequence applied */
  last: number;
  /** false while a snapshot is needed to trust the picture again */
  synced: boolean;
  aspect: 1 | 0.8;
  /** committed strokes; the array and the strokes in it are never mutated */
  strokes: Stroke[];
  /** the stroke in progress, replaced (not mutated) on every batch */
  active: Stroke | null;
  /** data messages waiting for a snapshot */
  buffer: InkData[];
  /** snapshot parts collected so far */
  parts: { q: number; total: number; got: (string | undefined)[]; m: 0 | 1; at: number } | null;
  /** a snapshot should be requested */
  need: boolean;
}

/** What the view has to do after a message: nothing, draw the new points, repaint everything, or wipe. */
export type WatchRedraw = 'none' | 'append' | 'full' | 'clear';
export interface WatchStep {
  state: WatchState;
  need: boolean;
  redraw: WatchRedraw;
}

export function initialWatchState(aspect: 1 | 0.8 = 1): WatchState {
  return { s: null, last: 0, synced: false, aspect, strokes: [], active: null, buffer: [], parts: null, need: false };
}

function sanitisePoints(p: number[]): number[] {
  const out = new Array<number>(p.length);
  for (let i = 0; i < p.length; i += 3) {
    out[i] = Math.min(1023, p[i]);
    out[i + 1] = Math.min(1023, p[i + 1]);
    out[i + 2] = Math.min(10000, p[i + 2]);
  }
  return out;
}

/** Apply one in-sequence data message. Returns null when it does not fit the picture (a gap in disguise). */
function applyData(state: WatchState, msg: InkData): { state: WatchState; redraw: WatchRedraw } | null {
  if (msg.k === 'c') {
    return { state: { ...state, strokes: [], active: null, last: msg.q }, redraw: 'clear' };
  }
  if (msg.k === 'u') {
    const n = Math.min(Math.max(0, msg.n), state.strokes.length);
    return { state: { ...state, strokes: state.strokes.slice(0, n), active: null, last: msg.q }, redraw: 'full' };
  }
  let active = state.active;
  const pts = sanitisePoints(msg.p);
  if (msg.st) {
    if (msg.i !== state.strokes.length || active) return null;
    const fresh: Stroke = { color: Math.min(7, msg.st[0]), width: Math.min(2, msg.st[1]), t: msg.st[3], pts };
    if (msg.st[2] === 1) fresh.erase = true;
    if (pts.length >= 3) pts[2] = 0;
    active = fresh;
  } else {
    if (!active || msg.i !== state.strokes.length) return null;
    active = { ...active, pts: active.pts.concat(pts) };
  }
  if (msg.e === 1) {
    const strokes = active.pts.length >= 3 ? [...state.strokes, active] : state.strokes;
    return { state: { ...state, strokes, active: null, last: msg.q }, redraw: 'append' };
  }
  return { state: { ...state, active, last: msg.q }, redraw: 'append' };
}

function strongest(a: WatchRedraw, b: WatchRedraw): WatchRedraw {
  const rank: Record<WatchRedraw, number> = { none: 0, append: 1, clear: 2, full: 3 };
  return rank[b] > rank[a] ? b : a;
}

function bufferMessage(state: WatchState, msg: InkData): WatchState {
  if (state.buffer.length >= RULES.WATCH_BUFFER_MAX) return { ...state, buffer: [], synced: false, need: true };
  return { ...state, buffer: [...state.buffer, msg], synced: false, need: true };
}

function resetFor(state: WatchState, session: string): WatchState {
  return { ...initialWatchState(state.aspect), s: session };
}

/**
 * The watcher's whole brain. Feed it every drawer message (and the local time, for the snapshot-part timeout);
 * it returns the next state, whether a snapshot must be requested, and what the view should repaint.
 */
export function watchReduce(prev: WatchState, msg: InkMsg, at: number = 0): WatchStep {
  let state = prev;
  let redraw: WatchRedraw = 'none';
  if (msg.k === 'w') return { state, need: state.need, redraw };

  if (state.parts && at - state.parts.at > RULES.SNAP_PART_TIMEOUT_MS) {
    state = { ...state, parts: null, need: state.need || !state.synced };
  }

  if (msg.s !== state.s) {
    if (msg.k !== 'hi' && msg.k !== 'snap') {
      // Data from a session we have not met: ask who is drawing, drop the message.
      return { state: { ...state, need: true }, need: true, redraw };
    }
    const hadInk = state.strokes.length > 0 || state.active !== null;
    state = resetFor(state, msg.s);
    if (hadInk) redraw = 'full';
  }

  if (msg.k === 'hi') {
    state = state.aspect === msg.a ? state : { ...state, aspect: msg.a };
    if (state === prev || state.s === prev.s) {
      // Known session: the heartbeat doubles as a consistency check.
      const count = state.strokes.length;
      const inProgress = state.active ? 1 : 0;
      if (state.synced && (msg.q > state.last || (msg.q === state.last && (msg.n !== count || msg.m !== inProgress)))) {
        state = { ...state, synced: false, need: true };
      } else if (!state.synced && !state.need) {
        state = { ...state, need: true };
      }
    } else if (msg.n === 0 && msg.m === 0) {
      state = { ...state, last: msg.q, synced: true, need: false };
    } else {
      state = { ...state, need: true };
    }
    return { state, need: state.need, redraw };
  }

  if (msg.k === 'snap') {
    let parts = state.parts;
    if (!parts || parts.q !== msg.q || parts.total !== msg.parts) {
      parts = { q: msg.q, total: msg.parts, got: new Array<string | undefined>(msg.parts).fill(undefined), m: msg.m, at };
    } else {
      parts = { ...parts, got: parts.got.slice() };
    }
    parts.got[msg.part] = msg.d;
    if (parts.got.some((p) => p === undefined)) return { state: { ...state, parts }, need: state.need, redraw };

    // Complete. A snapshot older than what we already trust is ignored.
    if (state.synced && msg.q < state.last) return { state: { ...state, parts: null }, need: state.need, redraw };
    const decoded = tryDecodeDrawing(parts.got.join(''));
    if (!decoded) return { state: { ...state, parts: null, synced: false, need: true }, need: true, redraw };

    let strokes = decoded.strokes;
    let active: Stroke | null = null;
    if (parts.m === 1 && strokes.length > 0) {
      active = strokes[strokes.length - 1];
      strokes = strokes.slice(0, -1);
    }
    state = {
      s: state.s, last: msg.q, synced: true, aspect: decoded.aspect, strokes, active, buffer: [], parts: null,
      need: false,
    };
    redraw = 'full';
    // Replay what arrived between the request and the snapshot, each exactly once.
    const pending = prev.s === state.s ? prev.buffer.filter((b) => b.q > msg.q).sort((a, b) => a.q - b.q) : [];
    for (let i = 0; i < pending.length; i++) {
      const next = pending[i];
      if (next.q <= state.last) continue; // the same message buffered twice
      const step = next.q === state.last + 1 ? applyData(state, next) : null;
      if (!step) {
        state = { ...state, synced: false, need: true, buffer: pending.slice(i) };
        break;
      }
      state = step.state;
      redraw = strongest(redraw, step.redraw === 'clear' ? 'full' : step.redraw);
    }
    return { state, need: state.need, redraw };
  }

  // b, u, c from the session we follow
  if (!state.synced) {
    state = bufferMessage(state, msg);
    return { state, need: true, redraw };
  }
  if (msg.q <= state.last) return { state, need: state.need, redraw };
  if (msg.q === state.last + 1) {
    const step = applyData(state, msg);
    if (step) return { state: step.state, need: step.state.need, redraw: strongest(redraw, step.redraw) };
  }
  state = bufferMessage(state, msg);
  return { state, need: true, redraw };
}

/** The watcher's best current drawing: received strokes, the one in progress included. Not good enough to store. */
export function watchSnapshot(state: WatchState): Drawing {
  const strokes = state.active && state.active.pts.length >= 3 ? [...state.strokes, state.active] : state.strokes.slice();
  let ms = 0;
  for (const s of strokes) ms = Math.max(ms, s.t + strokeDuration(s));
  return { v: 1, aspect: state.aspect, strokes, ms };
}
