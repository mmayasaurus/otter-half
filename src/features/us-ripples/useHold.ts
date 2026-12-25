// The live side of Squeeze: my press, the partner's press, and one frame loop that turns both into a view.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { now, setPresence, usePresence } from '@/core/sdk';
import { HEARTBEAT_MS, HOLD_KEY } from './constants';
import { freshHold, printView, squeezeView, type SqueezeView } from './squeeze';

export interface Hold {
  mine: number | null;
  view: SqueezeView;
  /** the paw I am holding against is a print left earlier, not a live one */
  onPrint: boolean;
  press: () => void;
  release: () => void;
}

/** Same picture? Then nothing needs to be drawn again. */
const same = (a: SqueezeView, b: SqueezeView): boolean =>
  a.phase === b.phase && a.sid === b.sid && a.beat === b.beat && a.warmed === b.warmed && Math.floor(a.aloneMs / 500) === Math.floor(b.aloneMs / 500);

export function useHold(printId: string | null, done: ReadonlySet<string>): Hold {
  const presence = usePresence();
  const [mine, setMine] = useState<number | null>(null);
  const heart = useRef<ReturnType<typeof setInterval> | null>(null);
  const raw = presence.state[HOLD_KEY];

  const compute = useCallback((): { view: SqueezeView; onPrint: boolean } => {
    const at = now();
    const theirs = freshHold(raw, presence.online, at);
    // A live paw always comes before a print.
    if (theirs == null && printId) return { view: printView({ mine, printId, now: at, done }), onPrint: true };
    return { view: squeezeView({ mine, theirs, now: at, done }), onPrint: false };
  }, [raw, presence.online, printId, mine, done]);

  const [state, setState] = useState(compute);
  useEffect(() => {
    const step = (): void => setState((prev) => {
      const next = compute();
      return prev.onPrint === next.onPrint && same(prev.view, next.view) ? prev : next;
    });
    step();
    if (mine == null && raw == null) return;
    let frame = 0;
    const loop = (): void => {
      step();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [compute, mine, raw]);

  const release = useCallback(() => {
    if (!heart.current) return;
    clearInterval(heart.current);
    heart.current = null;
    setPresence({ [HOLD_KEY]: null });
    setMine(null);
  }, []);
  const press = useCallback(() => {
    if (heart.current) return;
    const t0 = now();
    const beat = (): void => setPresence({ [HOLD_KEY]: { t0, beat: now() } });
    beat();
    heart.current = setInterval(beat, HEARTBEAT_MS);
    setMine(t0);
  }, []);
  useEffect(() => release, [release]);

  return useMemo(() => ({ mine, view: state.view, onPrint: state.onPrint, press, release }), [mine, state, press, release]);
}
