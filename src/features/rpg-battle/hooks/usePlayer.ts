// One clock for a playback: one animation frame loop, no chained timers. A hidden tab stops it; coming back starts the current cue again.
import { useCallback, useEffect, useRef, useState } from 'react';
import { cueAt, type Timetable } from '../logic/director';

export interface PlayerView {
  /** Index of the cue on show, -1 before the first. */
  k: number;
  done: boolean;
  /** Reduced motion only: the round is over and waits for a tap. */
  holding: boolean;
  next(): void;
  skip(): void;
}

export function usePlayer(table: Timetable | null, o: { playKey: string; stepRounds: boolean }): PlayerView {
  const [at, setAt] = useState({ key: '', k: -1, done: false, holding: false });
  const clock = useRef({ key: '', t: 0, stop: 0 });
  const wake = useRef<() => void>(() => undefined);
  const { playKey, stepRounds } = o;
  const was = useRef<Timetable | null>(null);

  useEffect(() => {
    if (!table) return undefined;
    // a new timetable for the same exchange (another speed) goes on from the cue it was at
    if (clock.current.key !== playKey) clock.current = { key: playKey, t: 0, stop: 0 };
    else if (was.current && was.current !== table && clock.current.t > 0) {
      const c = clock.current;
      c.t = c.t >= was.current.total ? table.total : (table.cues[cueAt(was.current.cues, c.t)]?.at ?? 0);
    }
    was.current = table;
    let frame = 0;
    let last = 0;
    const step = (time: number): void => {
      frame = 0;
      const c = clock.current;
      // a frame that took long (the page was busy) does not eat a cue
      c.t += last ? Math.min(time - last, 100) : 0;
      last = time;
      const wall = stepRounds ? table.rounds[c.stop]?.end : undefined;
      const holding = wall !== undefined && c.t >= wall && c.stop < table.rounds.length - 1;
      if (holding) c.t = wall - 0.01;
      const done = c.t >= table.total;
      const k = done ? table.cues.length - 1 : cueAt(table.cues, c.t);
      setAt((x) => (x.key === playKey && x.k === k && x.done === done && x.holding === holding ? x : { key: playKey, k, done, holding }));
      if (!done && !holding) frame = requestAnimationFrame(step);
    };
    const start = (): void => {
      if (frame || document.hidden) return;
      last = 0;
      frame = requestAnimationFrame(step);
    };
    const onVisible = (): void => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        const cue = table.cues[cueAt(table.cues, clock.current.t)];
        if (cue && clock.current.t < table.total) clock.current.t = cue.at;
      } else start();
    };
    wake.current = start;
    document.addEventListener('visibilitychange', onVisible);
    start();
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onVisible);
      wake.current = () => undefined;
    };
  }, [table, playKey, stepRounds]);

  const next = useCallback(() => {
    const c = clock.current;
    const to = table?.rounds[c.stop + 1];
    if (!to) return;
    c.stop += 1;
    c.t = to.at;
    setAt((x) => ({ ...x, holding: false }));
    wake.current();
  }, [table]);
  const skip = useCallback(() => {
    if (!table) return;
    clock.current.t = table.total;
    clock.current.stop = table.rounds.length - 1;
    setAt({ key: playKey, k: table.cues.length - 1, done: true, holding: false });
  }, [table, playKey]);

  const now = at.key === playKey ? at : { k: -1, done: false, holding: false };
  return { k: now.k, done: now.done, holding: now.holding, next, skip };
}
