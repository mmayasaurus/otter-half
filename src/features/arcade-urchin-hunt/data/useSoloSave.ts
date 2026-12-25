// One private save per slot: an unfinished solo pool or Quick Dip, picked up where it stopped.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { db, now, useDoc, useMe } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { cellsOf, packBits, unpackBits } from '../logic/grid';
import { poolFor, type PoolState } from '../logic/pool';
import { RULES_VERSION, SPECS, cellCount, type PoolSize } from '../logic/spec';
import { SOLO } from './docs';

export type SoloSlot = `free-${PoolSize}` | 'quick' | `daily-${string}` | `ch-${string}`;

export interface SoloSave {
  v: 1;
  rulesVersion: number;
  slot: SoloSlot;
  spec: PoolSize | 'q';
  seed: number;
  first: number;
  gen: number;
  open: string;
  kelp: string;
  ouchCells: number[];
  activeMs: number;
  hints: number;
  savedAt: number;
}

const SAVE_EVERY_MS = 2000;

/** A save this build can continue; anything else is ignored. */
export function usable(save: SoloSave | undefined): SoloSave | undefined {
  return save && save.v === 1 && save.rulesVersion === RULES_VERSION && save.spec in SPECS ? save : undefined;
}

export function toSave(slot: SoloSlot, spec: PoolSize | 'q', run: { seed: number; first: number; gen: number; state: PoolState; hints: number }, activeMs: number): SoloSave {
  return {
    v: 1, rulesVersion: RULES_VERSION, slot, spec, seed: run.seed, first: run.first, gen: run.gen,
    open: packBits(run.state.open), kelp: packBits(run.state.kelp), ouchCells: cellsOf(run.state.ouch),
    activeMs: Math.round(activeMs), hints: run.hints, savedAt: now(),
  };
}

export function fromSave(save: SoloSave): PoolState {
  const spec = SPECS[save.spec];
  const total = cellCount(spec);
  const state = poolFor(spec, save.seed, save.first, save.gen);
  state.open = unpackBits(save.open, total);
  state.openedBy = state.open.slice();
  for (const c of save.ouchCells) if (c >= 0 && c < total) state.ouch[c] = 1;
  state.kelp = unpackBits(save.kelp, total).map((k, c) => (k && !state.open[c] && !state.ouch[c] ? 1 : 0));
  return state;
}

export interface SaveSlot {
  loading: boolean;
  save: SoloSave | undefined;
  /** At most one write every two seconds; `now` skips the wait. */
  keep(make: () => SoloSave | null, now?: boolean): void;
  drop(): void;
}

export function useSoloSave(slot: SoloSlot): SaveSlot {
  const me = useMe();
  const id = `${me.id}.${slot}`;
  const { data, loading } = useDoc<SoloSave>(SOLO, id);
  const pending = useRef<{ make: (() => SoloSave | null) | null; timer: ReturnType<typeof setTimeout> | null; at: number }>({ make: null, timer: null, at: 0 });

  const flush = useCallback(() => {
    const p = pending.current;
    if (p.timer) clearTimeout(p.timer);
    p.timer = null;
    const next = p.make?.();
    p.make = null;
    if (!next) return;
    p.at = Date.now();
    void db.set(SOLO, id, next as unknown as Json, { private: true }).catch(() => undefined);
  }, [id]);
  const keep = useCallback((make: () => SoloSave | null, atOnce = false) => {
    const p = pending.current;
    p.make = make;
    if (atOnce) flush();
    else p.timer ??= setTimeout(flush, Math.max(0, SAVE_EVERY_MS - (Date.now() - p.at)));
  }, [flush]);
  const drop = useCallback(() => {
    const p = pending.current;
    if (p.timer) clearTimeout(p.timer);
    p.timer = null;
    p.make = null;
    if (db.get(SOLO, id)) void db.del(SOLO, id).catch(() => undefined);
  }, [id]);
  useEffect(() => flush, [flush]);

  return useMemo(() => ({ loading, save: usable(data), keep, drop }), [loading, data, keep, drop]);
}
