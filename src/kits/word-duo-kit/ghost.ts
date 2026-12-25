// Ghost runs (spec 4.4): a compact list of the moments of one timed run, replayed against the partner's clock.
import { useMemo, useState } from 'react';
import { now, useDoc, useSession } from '@/core/sdk';
import {
  GHOST_KEEP_DAYS, GHOST_MAX_BYTES, GHOST_MAX_EVENTS, GHOST_MAX_MS, GHOST_PRUNE_BATCH, GHOST_SAVE_MAX_BYTES,
  GHOST_VALUE_MAX, ROUND_ID_MAX,
} from './config';
import { jsonBytes } from './hash';
import { cached, realIO, type DuoIO } from './io';
import { clearMyNotice, sendNotice } from './notices';
import { DuoError, type GhostEvent, type GhostRecorder, type GhostRun, type MemberId, type SaveGhostOpts } from './types';
import { checkBytes, checkId, isRecord, warnDev } from './validate';

export type PackedEvent = [t: number, k: string, v?: string | number | null, s?: number];

export interface GhostDoc {
  v: 1;
  round: string;
  by: MemberId;
  at: number;
  ms: number;
  score: number;
  ev: PackedEvent[];
  truncated?: true;
  keep?: true;
}

const DAY_MS = 86_400_000;
export const ghostColl = (moduleId: string): string => `${checkId(moduleId, 'module id')}.ghosts`;
export const ghostId = (roundId: string, memberId: MemberId): string => `r.${roundId}.${memberId}`;

// ---- packing ----------------------------------------------------------------------------------------------------------

export function packEvent(e: GhostEvent): PackedEvent {
  if (e.s !== undefined) return [e.t, e.k, e.v ?? null, e.s];
  return e.v !== undefined ? [e.t, e.k, e.v] : [e.t, e.k];
}

function unpackEvent(p: unknown): GhostEvent | null {
  if (!Array.isArray(p) || typeof p[0] !== 'number' || typeof p[1] !== 'string') return null;
  const e: GhostEvent = { t: p[0], k: p[1] };
  if (typeof p[2] === 'string' || typeof p[2] === 'number') e.v = p[2];
  if (typeof p[3] === 'number') e.s = p[3];
  return e;
}

export function packRun(run: GhostRun): Pick<GhostDoc, 'ms' | 'score' | 'ev' | 'truncated'> {
  return {
    ms: run.durationMs,
    score: run.finalScore,
    ev: run.events.map(packEvent),
    ...(run.truncated ? { truncated: true as const } : {}),
  };
}

/** The run in a stored document; null when it is not one. */
export function unpackRun(data: unknown): GhostRun | null {
  if (!isRecord(data) || typeof data.by !== 'string' || !Array.isArray(data.ev)) return null;
  if (typeof data.ms !== 'number' || typeof data.score !== 'number') return null;
  const events = data.ev.map(unpackEvent).filter((e): e is GhostEvent => e !== null);
  const run: GhostRun = { by: data.by, events, durationMs: data.ms, finalScore: data.score };
  if (data.truncated === true) run.truncated = true;
  return run;
}

// ---- recorder ---------------------------------------------------------------------------------------------------------

const KIND = /^[a-z0-9=+!?-]{1,3}$/;

export function createGhostRecorder(clock: () => number = now, by?: MemberId): GhostRecorder {
  let t0: number | null = null;
  let running = false;
  let events: GhostEvent[] = [];
  let bytes = 0;
  let truncated = false;
  let done: GhostRun | null = null;

  return {
    get running() {
      return running;
    },
    start() {
      t0 = clock();
      running = true;
      events = [];
      bytes = 2; // the brackets of the packed list
      truncated = false;
      done = null;
    },
    mark(k, v, score) {
      if (t0 === null) throw new DuoError('not-ready', 'Call start() before mark()');
      if (!running) return; // a word that lands just after time was called
      if (!KIND.test(k)) throw new DuoError('invalid', `"${k}" is not an event kind (1 to 3 of a-z 0-9 = + ! ? -)`);
      if ((typeof v === 'number' && !Number.isFinite(v)) || (score !== undefined && !Number.isFinite(score))) {
        throw new DuoError('invalid', 'Ghost numbers must be finite');
      }
      const last = events.length ? events[events.length - 1].t : 0;
      const e: GhostEvent = { t: Math.max(last, Math.round(clock() - t0)), k };
      if (v !== undefined) e.v = typeof v === 'string' ? [...v].slice(0, GHOST_VALUE_MAX).join('') : v;
      if (score !== undefined) e.s = score;
      const size = jsonBytes(packEvent(e)) + (events.length ? 1 : 0);
      if (events.length >= GHOST_MAX_EVENTS || bytes + size > GHOST_MAX_BYTES || e.t > GHOST_MAX_MS) {
        truncated = true;
        return;
      }
      bytes += size;
      events.push(e);
    },
    finish(finalScore) {
      if (done) return done;
      if (t0 === null) throw new DuoError('not-ready', 'Call start() before finish()');
      if (!Number.isFinite(finalScore)) throw new DuoError('invalid', 'The final score must be finite');
      running = false;
      const last = events.length ? events[events.length - 1].t : 0;
      done = { by: by ?? realIO().me.id, events, durationMs: Math.max(last, Math.round(clock() - t0)), finalScore };
      if (truncated) done.truncated = true;
      return done;
    },
  };
}

export function useGhostRecorder(): GhostRecorder {
  const [recorder] = useState(() => createGhostRecorder());
  return recorder;
}

// ---- replay -----------------------------------------------------------------------------------------------------------

export function ghostIndexAt(run: GhostRun, elapsedMs: number): number {
  let lo = 0;
  let hi = run.events.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (run.events[mid].t <= elapsedMs) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Score after the first `count` events: the last one that carries a score, 0 before that. */
export function scoreAfter(run: GhostRun, count: number): number {
  for (let i = count - 1; i >= 0; i--) {
    const s = run.events[i].s;
    if (s !== undefined) return s;
  }
  return 0;
}

export function ghostAt(run: GhostRun, elapsedMs: number): { events: GhostEvent[]; score: number; done: boolean } {
  const count = ghostIndexAt(run, elapsedMs);
  const done = elapsedMs >= run.durationMs;
  return { events: run.events.slice(0, count), score: done ? run.finalScore : scoreAfter(run, count), done };
}

// ---- saving -----------------------------------------------------------------------------------------------------------

export async function saveGhostCore(
  io: DuoIO, moduleId: string, roundId: string, run: GhostRun, opts: SaveGhostOpts = {},
): Promise<{ saved: boolean }> {
  const coll = ghostColl(moduleId);
  checkId(roundId, 'round id', ROUND_ID_MAX);
  const meId = io.me.id;
  const packed = packRun(run);
  checkBytes(packed, 'The ghost run', GHOST_SAVE_MAX_BYTES);
  await cached(io, coll);

  const id = ghostId(roundId, meId);
  const mine = io.db.get<GhostDoc>(coll, id);
  const replace = opts.replace ?? 'never';
  if (mine && replace === 'never') return { saved: false };
  if (mine && replace === 'if-better' && !(run.finalScore > (unpackRun(mine.data)?.finalScore ?? -Infinity))) return { saved: false };

  const doc: GhostDoc = { v: 1, round: roundId, by: meId, at: io.now(), ...packed, ...(opts.keep ? { keep: true as const } : {}) };
  await io.db.set(coll, id, doc);

  if (io.partner) {
    if (io.db.get(coll, ghostId(roundId, io.partner.id))) await clearMyNotice(io, moduleId, 'ghost', roundId);
    else await sendNotice(io, moduleId, 'ghost', roundId, opts.notify);
  }
  await pruneGhosts(io, coll);
  return { saved: true };
}

/** Delete my own old runs that are not marked `keep`, a few at a time. */
export async function pruneGhosts(io: DuoIO, coll: string): Promise<number> {
  const meId = io.me.id;
  const before = io.now() - GHOST_KEEP_DAYS * DAY_MS;
  const old = io.db
    .list<GhostDoc>(coll)
    .filter((d) => d.data?.by === meId && d.createdBy === meId && d.data.keep !== true && d.data.at < before)
    .slice(0, GHOST_PRUNE_BATCH);
  try {
    if (old.length) await io.db.batch(old.map((d) => ({ op: 'del', coll, id: d.id })));
  } catch (err) {
    warnDev('could not tidy old ghosts', err);
    return 0;
  }
  return old.length;
}

export function saveGhost(moduleId: string, roundId: string, run: GhostRun, opts?: SaveGhostOpts): Promise<{ saved: boolean }> {
  return Promise.resolve().then(() => saveGhostCore(realIO(), moduleId, roundId, run, opts));
}

export function useGhost(moduleId: string, roundId: string, who: 'partner' | 'me' = 'partner'): GhostRun | null {
  const { me, partner } = useSession();
  const member = who === 'me' ? me : partner;
  const { data } = useDoc<GhostDoc>(ghostColl(moduleId), member ? ghostId(roundId, member.id) : null);
  return useMemo(() => (data ? unpackRun(data) : null), [data]);
}
