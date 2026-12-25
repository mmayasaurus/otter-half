// Twenty pairs against the clock. One animation-frame loop feeds the reducer; nothing here owns a timer (spec 4.2).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Screen, cx } from '@/core/ui';
import { CountdownRing } from '@/kits/party-stage-kit';
import { COUNTDOWN_MS, FLICK_PX_MS, SWIPE_PX } from '../config';
import { answerOf, newRun, remaining, runReduce } from '../logic/run';
import type { RunEvent, RunState, SplitPace } from '../logic/run';
import type { SplitAnswer, SplitPair } from '../logic/types';

const ARROWS_FOR = 3;
const LINES_MAX = 3;
/** Pitch climbs a little across the storm. */
const pitchAt = (i: number): number => 1 + i * 0.022;

export function SplitRun(p: {
  pairs: readonly SplitPair[]; hidden: readonly boolean[]; pace: SplitPace;
  /** performance.now() moment to begin; undefined = a normal 3-2-1. */
  goAt?: number;
  onDone: (a: SplitAnswer) => void; onExit: () => void;
}) {
  const reduced = useReducedMotion();
  const state = useRef<RunState>(newRun(p.hidden, p.pace));
  const [view, setView] = useState<RunState>(state.current);
  const [clock, setClock] = useState(() => performance.now());
  const done = useRef(false);
  const { onDone } = p;

  const dispatch = useCallback((e: RunEvent): void => {
    const before = state.current;
    const after = runReduce(before, e);
    if (after === before) return;
    state.current = after;
    setView(after);
    if (after.phase === 'gap') {
      if (after.picks.endsWith('-')) sfx.play('splash', { volume: 0.45 });
      else { sfx.play('whoosh', { pitch: pitchAt(after.index), volume: 0.8 }); haptics.light(); }
    }
    if (after.phase === 'done' && !done.current) { done.current = true; onDone(answerOf(after)); }
  }, [onDone]);

  useEffect(() => {
    dispatch({ type: 'start', at: performance.now(), goAt: p.goAt });
    let frame = 0;
    let beat = -1;
    const loop = (): void => {
      const at = performance.now();
      dispatch({ type: 'tick', at });
      setClock(at);
      const s = state.current;
      // one tick per second of the 3-2-1, and one as the last second of a pair begins
      const next = s.phase === 'countdown' ? 1000 + Math.ceil((s.at - at) / 1000)
        : s.phase === 'pair' && s.window !== null && remaining(s, at) <= 1000 ? s.index : -1;
      if (next !== beat) { beat = next; if (next !== -1) sfx.play('tick'); }
      if (s.phase !== 'done') frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const onVisibility = (): void => { if (document.visibilityState === 'hidden') dispatch({ type: 'hide', at: performance.now() }); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', onVisibility); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per mount
  }, []);

  const pair = p.pairs[view.index]!;
  const last = view.phase === 'gap' ? view.picks.at(-1) : undefined;
  const pick = (side: 'L' | 'R'): void => dispatch({ type: 'pick', side, at: performance.now() });
  const left = remaining(view, clock);

  return (
    <Screen title="Split Second" back={p.onExit} backLabel="Leave the storm" scroll={false} bodyClassName="flex flex-col">
      <div className="flex min-h-0 flex-1 select-none flex-col gap-4 pb-safe-4">
        <div className="flex min-h-14 items-center gap-3">
          <div role="img" aria-label={`Pair ${Math.min(view.index + 1, p.pairs.length)} of ${p.pairs.length}`} className="flex min-w-0 flex-1 flex-wrap gap-1.5">
            {p.pairs.map((_, i) => (
              <span key={i} className={cx('h-2 w-2 rounded-full border-[1.5px]',
                i < view.picks.length ? 'border-primary bg-primary' : i === view.index && view.phase !== 'countdown' ? 'border-primary' : 'border-line-strong')} />
            ))}
          </div>
          {view.window === null || view.phase === 'countdown' ? null : reduced
            ? <div aria-hidden="true" className="h-3 w-24 overflow-hidden rounded-pill bg-surface-2"><div className="h-full bg-primary" style={{ width: `${(100 * left) / view.window}%` }} /></div>
            : <CountdownRing ms={left} total={view.window} calm={p.pace === 'easy'} />}
        </div>

        {view.phase === 'countdown' || view.phase === 'ready' ? (
          <div role="status" className="flex flex-1 items-center justify-center">
            <motion.span key={Math.ceil((view.at - clock) / 1000)} initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }} className="nums font-display text-[11rem] font-black leading-none text-primary">
              {Math.min(Math.ceil(COUNTDOWN_MS / 1000), Math.max(1, Math.ceil((view.at - clock) / 1000)))}
            </motion.span>
          </div>
        ) : view.phase === 'paused' ? (
          <button type="button" onClick={() => dispatch({ type: 'resume', at: performance.now() })}
            className="flex flex-1 flex-col items-center justify-center gap-2 rounded-card bg-surface p-6 text-center shadow-card">
            <span className="font-display text-2xl font-semibold">Paused. Tap to dive back in.</span>
            <span className="text-ink-2">The clock on this pair starts over.</span>
          </button>
        ) : view.phase === 'done' ? (
          <div role="status" className="flex flex-1 items-center justify-center font-display text-2xl font-semibold">Surfacing…</div>
        ) : (
          <Arena key={view.index} pair={pair} picked={last} arrows={view.index < ARROWS_FOR} onPick={pick} reduced={reduced} />
        )}

        {view.window === null && view.phase !== 'countdown' ? (
          <Button variant="ghost" block onClick={() => dispatch({ type: 'skip', at: performance.now() })}>Skip</Button>
        ) : null}
      </div>
    </Screen>
  );
}

function Arena(p: { pair: SplitPair; picked: string | undefined; arrows: boolean; onPick: (side: 'L' | 'R') => void; reduced: boolean }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-160, 160], [-8, 8]);
  const from = useRef<{ x: number; at: number; id: number } | null>(null);
  const tiles = useRef<HTMLDivElement>(null);
  const [stacked, setStacked] = useState(false);

  // At large text sizes a label can need a fourth line: the tiles then go one above the other, and only taps count.
  useLayoutEffect(() => {
    const tall = [...(tiles.current?.querySelectorAll<HTMLElement>('[data-label]') ?? [])]
      .some((el) => el.offsetHeight > LINES_MAX * Number.parseFloat(getComputedStyle(el).lineHeight) + 2 || el.scrollWidth > el.clientWidth + 1);
    if (tall) setStacked(true);
  }, [p.pair]);

  const { picked, reduced } = p;
  useEffect(() => {
    if (!picked || reduced) return undefined;
    const run = animate(x, picked === 'L' ? -130 : picked === 'R' ? 130 : 0, { duration: 0.2, ease: 'easeOut' });
    return () => run.stop();
  }, [picked, reduced, x]);

  const release = (e: ReactPointerEvent): void => {
    const start = from.current;
    from.current = null;
    if (!start || start.id !== e.pointerId || picked || stacked) return;
    const dx = e.clientX - start.x;
    const speed = Math.abs(dx) / Math.max(1, e.timeStamp - start.at);
    if (Math.abs(dx) >= SWIPE_PX || (Math.abs(dx) > 12 && speed > FLICK_PX_MS)) p.onPick(dx < 0 ? 'L' : 'R');
    else animate(x, 0, { duration: 0.15 });
  };
  const tile = (side: 'L' | 'R', text: string) => (
    <button type="button" data-side={side} onClick={() => p.onPick(side)}
      className={cx('flex min-h-[8rem] min-w-0 flex-1 items-center justify-center rounded-card border-[3px] bg-surface px-3 py-6 text-center shadow-card',
        picked === side ? 'border-primary bg-primary-soft' : 'border-line', picked && picked !== side && 'opacity-40')}>
      <span data-label="" className="max-w-full font-display text-[1.375rem] font-semibold leading-[1.2] [overflow-wrap:break-word]">{text}</span>
    </button>
  );
  return (
    <motion.div className="flex min-h-0 flex-1 touch-none flex-col justify-center gap-4"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
      animate={picked === '-' && !reduced ? { opacity: 0, y: 90 } : { opacity: 1, y: 0 }} transition={{ duration: picked === '-' ? 0.24 : 0.14 }}
      onPointerDown={(e) => { from.current = { x: e.clientX, at: e.timeStamp, id: e.pointerId }; }}
      onPointerMove={(e) => { if (from.current?.id === e.pointerId && !picked && !reduced && !stacked) x.set(e.clientX - from.current.x); }}
      onPointerUp={release} onPointerCancel={() => { from.current = null; if (!picked) animate(x, 0, { duration: 0.15 }); }}>
      <p className="text-center text-[0.8125rem] font-extrabold uppercase tracking-[0.09em] text-ink-2">{p.pair.title}</p>
      <motion.div ref={tiles} style={reduced ? undefined : { x, rotate }} className={cx('flex gap-3', stacked ? 'flex-col' : 'max-h-[20rem] flex-1 items-stretch')}>
        {tile('L', p.pair.lt)}
        {tile('R', p.pair.rt)}
      </motion.div>
      <div aria-hidden="true" className={cx('flex justify-between px-8 font-display text-3xl text-ink-2', (!p.arrows || stacked) && 'invisible')}>
        <span>←</span><span>→</span>
      </div>
    </motion.div>
  );
}
