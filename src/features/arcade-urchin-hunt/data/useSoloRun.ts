// One pool played alone: board, clock, hints, save. Solo pools and Quick Dip differ only in what they do
// with the ending.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { generatePoolSliced } from '../logic/layout';
import { dip, poolFor, poolStatus, setKelp, type PoolState, type PoolStatus } from '../logic/pool';
import { SPECS, type PoolSize } from '../logic/spec';
import { useClock, type ActiveClock } from './useClock';
import { fromSave, toSave, useSoloSave, type SoloSave, type SoloSlot } from './useSoloSave';

interface Run {
  /** Changes with every fresh pool. */
  key: string;
  seed: number;
  first: number;
  gen: number;
  state: PoolState | null;
  hints: number;
  last?: { cell: number; who: 1 };
}

export interface SoloRun {
  key: string;
  seed: number;
  /** null until the first dip. */
  state: PoolState | null;
  status: PoolStatus;
  hints: number;
  last?: { cell: number; who: 1 };
  clock: ActiveClock;
  /** Opens the pool at `cell`, whose surroundings will be clear. Ignored while a layout is being found. */
  begin(cell: number): void;
  /** Opens a known board at once (a seeded Quick Dip). */
  beginWith(first: number, gen: number): void;
  resume(save: SoloSave): void;
  dip(cells: readonly number[], tapped: number): void;
  kelp(cell: number, on: boolean): void;
  addHint(): void;
  /** A covered board with a new seed. */
  fresh(seed: number): void;
}

const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()));

export function useSoloRun(opts: {
  slot: SoloSlot;
  spec: PoolSize | 'q';
  seed: number;
  ouchLimit: number;
  paused: boolean;
}): SoloRun & { saved: ReturnType<typeof useSoloSave> } {
  const { slot, spec, ouchLimit, paused } = opts;
  const saved = useSoloSave(slot);
  const [run, setRun] = useState<Run>(() => ({ key: `${opts.seed}`, seed: opts.seed, first: -1, gen: 0, state: null, hints: 0 }));
  const status: PoolStatus = run.state ? poolStatus(run.state, ouchLimit) : 'open';
  const clock = useClock(!paused && run.state !== null && status === 'open');
  const busy = useRef(false);

  const live = useRef({ run, status });
  useEffect(() => {
    live.current = { run, status };
  });
  const snapshot = useCallback((): SoloSave | null => {
    const { run: r, status: s } = live.current;
    return r.state && s === 'open' ? toSave(slot, spec, { ...r, state: r.state }, clock.read()) : null;
  }, [slot, spec, clock]);

  // Saved every two seconds while it changes, and at once when the board goes away.
  const { keep, drop } = saved;
  useEffect(() => {
    if (!run.state) return;
    if (status === 'open') keep(snapshot);
    else drop();
  }, [run, status, keep, drop, snapshot]);
  useEffect(() => {
    if (paused) keep(snapshot, true);
  }, [paused, keep, snapshot]);
  useEffect(() => () => keep(snapshot, true), [keep, snapshot]);

  const open = useCallback((seed: number, first: number, gen: number) => {
    clock.set(0);
    setRun((r) => ({ ...r, seed, first, gen, hints: 0, last: { cell: first, who: 1 }, state: dip(poolFor(SPECS[spec], seed, first, gen), [first], 1).state }));
  }, [spec, clock]);
  const begin = useCallback((cell: number) => {
    const { seed, state, key } = live.current.run;
    if (busy.current || state) return;
    busy.current = true;
    void generatePoolSliced(SPECS[spec], seed, cell, { clock: () => performance.now(), pause: frame }).then(({ gen }) => {
      busy.current = false;
      if (live.current.run.key === key) open(seed, cell, gen);
    });
  }, [spec, open]);
  const beginWith = useCallback((first: number, gen: number) => {
    if (!live.current.run.state) open(live.current.run.seed, first, gen);
  }, [open]);
  const resume = useCallback((save: SoloSave) => {
    clock.set(save.activeMs);
    setRun({ key: `${save.seed}:${save.savedAt}`, seed: save.seed, first: save.first, gen: save.gen, hints: save.hints, state: fromSave(save) });
  }, [clock]);
  const doDip = useCallback((cells: readonly number[], tapped: number) => {
    setRun((r) => {
      if (!r.state || poolStatus(r.state, ouchLimit) !== 'open') return r;
      const next = dip(r.state, cells, 1);
      if (next.state === r.state) return r;
      return { ...r, state: next.state, last: { cell: next.opened.includes(tapped) ? tapped : (next.opened[0] ?? tapped), who: 1 } };
    });
  }, [ouchLimit]);
  const kelp = useCallback((cell: number, on: boolean) => {
    setRun((r) => {
      if (!r.state || poolStatus(r.state, ouchLimit) !== 'open') return r;
      const state = setKelp(r.state, cell, on, 1);
      return state === r.state ? r : { ...r, state };
    });
  }, [ouchLimit]);
  const addHint = useCallback(() => setRun((r) => ({ ...r, hints: r.hints + 1 })), []);
  const fresh = useCallback((seed: number) => {
    drop();
    clock.set(0);
    setRun((r) => ({ key: `${seed}:after:${r.seed}`, seed, first: -1, gen: 0, state: null, hints: 0 }));
  }, [drop, clock]);

  return useMemo(
    () => ({ key: run.key, seed: run.seed, state: run.state, status, hints: run.hints, last: run.last, clock, begin, beginWith, resume, dip: doDip, kelp, addHint, fresh, saved }),
    [run, status, clock, begin, beginWith, resume, doDip, kelp, addHint, fresh, saved],
  );
}
