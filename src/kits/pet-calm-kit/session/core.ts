// The session state machine without React: `useSession` is a thin wrapper around this. Time comes in through
// `env.now`, so the whole thing is unit-tested with a fake clock.
import type { SessionRecord, SessionSummary, UseSessionOpts } from '../types';
import {
  DEFAULT_COUNT_AFTER_SEC,
  pauseRecord,
  recordElapsedMs,
  resumeRecord,
  startRecord,
  stopRecord,
  summarise,
} from './math';

export type SessionState = 'idle' | 'running' | 'paused' | 'done';

export interface SessionSnapshot {
  state: SessionState;
  elapsedSec: number;
  remainingSec: number | null;
  progress: number | null;
  autoPaused: boolean;
  summary?: SessionSummary;
}

export interface SessionEnv {
  now(): number;
  /** The latest options (the hook passes a ref read). */
  opts(): UseSessionOpts;
  saveCheckpoint?(resumeKey: string, rec: SessionRecord, countAfterSec: number, nowMs: number): void;
  clearCheckpoint?(resumeKey: string): void;
}

export interface SessionCore {
  subscribe(fn: () => void): () => void;
  getSnapshot(): SessionSnapshot;
  elapsedMs(): number;
  start(): void;
  pause(): void;
  resume(): void;
  stop(): void;
  /** Recompute from the record. Call every 250 ms while running and whenever the page comes back. */
  sync(): void;
  /** The page became hidden. */
  hidden(): void;
  /** The page is being put away (pagehide): leave a checkpoint. */
  checkpoint(): void;
  /** The owner went away (unmount): finish with `endedBy: 'left'` if a session is open. */
  leave(): void;
}

export const CHECKPOINT_EVERY_MS = 10_000;

const IDLE: SessionSnapshot = { state: 'idle', elapsedSec: 0, remainingSec: null, progress: null, autoPaused: false };

export function createSessionCore(env: SessionEnv): SessionCore {
  let state: SessionState = 'idle';
  let rec: SessionRecord | null = null;
  let autoPaused = false;
  let shownSec = 0;
  let summary: SessionSummary | undefined;
  let lastCheckpointAt = 0;
  let snapshot: SessionSnapshot = IDLE;
  const listeners = new Set<() => void>();

  const countAfter = () => env.opts().countAfterSec ?? DEFAULT_COUNT_AFTER_SEC;

  function saveCp(nowMs: number): void {
    const key = env.opts().resumeKey;
    if (!key || !rec || (state !== 'running' && state !== 'paused')) return;
    lastCheckpointAt = nowMs;
    env.saveCheckpoint?.(key, rec, countAfter(), nowMs);
  }

  function emit(nowMs: number): void {
    if (!rec) {
      snapshot = IDLE;
    } else {
      const ms = recordElapsedMs(rec, nowMs);
      const computed = Math.floor(ms / 1000);
      // While running the shown value never steps backwards, even if the clock is re-synced.
      const elapsedSec = state === 'running' ? Math.max(shownSec, computed) : computed;
      const planned = rec.plannedMs;
      snapshot = {
        state,
        elapsedSec,
        remainingSec: planned > 0 ? Math.max(0, Math.ceil(planned / 1000 - elapsedSec)) : null,
        progress: planned > 0 ? Math.min(1, Math.max(0, ms / planned)) : null,
        autoPaused,
        summary,
      };
    }
    listeners.forEach((fn) => fn());
  }

  function finish(endedBy: SessionSummary['endedBy']): void {
    if (!rec || (state !== 'running' && state !== 'paused')) return;
    const t = env.now();
    // A session that ran out while the page was away ended at its planned end, not at the return.
    const at = endedBy === 'finished' && rec.plannedMs > 0 ? rec.startedAt + rec.pausedMs + rec.plannedMs : t;
    rec = stopRecord(rec, at);
    summary = summarise(rec, t, countAfter(), endedBy);
    state = 'done';
    autoPaused = false;
    const key = env.opts().resumeKey;
    if (key) env.clearCheckpoint?.(key);
    emit(t);
    env.opts().onFinish(summary);
  }

  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    getSnapshot: () => snapshot,
    elapsedMs: () => (rec ? recordElapsedMs(rec, env.now()) : 0),

    start() {
      if (state !== 'idle' && state !== 'done') return;
      const t = env.now();
      rec = startRecord(t, env.opts().plannedSec);
      state = 'running';
      autoPaused = false;
      shownSec = 0;
      summary = undefined;
      saveCp(t);
      emit(t);
    },

    pause() {
      if (state !== 'running' || !rec) return;
      const t = env.now();
      rec = pauseRecord(rec, t);
      state = 'paused';
      autoPaused = false;
      saveCp(t);
      emit(t);
    },

    resume() {
      if (state !== 'paused' || !rec) return;
      const t = env.now();
      rec = resumeRecord(rec, t);
      state = 'running';
      autoPaused = false;
      shownSec = Math.floor(recordElapsedMs(rec, t) / 1000);
      saveCp(t);
      emit(t);
    },

    stop() {
      finish('stopped');
    },

    sync() {
      if (state !== 'running' || !rec) return;
      const t = env.now();
      const ms = recordElapsedMs(rec, t);
      if (rec.plannedMs > 0 && ms >= rec.plannedMs) {
        finish('finished');
        return;
      }
      if (t - lastCheckpointAt >= CHECKPOINT_EVERY_MS) saveCp(t);
      const sec = Math.floor(ms / 1000);
      if (sec > shownSec) {
        shownSec = sec;
        emit(t);
        env.opts().onTick?.(sec);
      }
    },

    hidden() {
      if (!rec || (state !== 'running' && state !== 'paused')) return;
      const t = env.now();
      if (state === 'running' && (env.opts().whenHidden ?? 'continue') === 'pause') {
        rec = pauseRecord(rec, t);
        state = 'paused';
        autoPaused = true;
        saveCp(t);
        emit(t);
        return;
      }
      saveCp(t);
    },

    checkpoint() {
      saveCp(env.now());
    },

    leave() {
      finish('left');
    },
  };
}
