// "Three slow breaths" (spec 3.10): the pacer, and the small screen the Breath chip falls back to.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useSearch } from 'wouter';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Screen, Stack, toast } from '@/core/ui';
import { logCare } from '@/kits/pet-cove-kit';
import { Otter } from '@/kits/pet-otter-kit';
import { BREATH_TOTAL_MS, breathAt, breathCounts, breathStep } from './breath';
import { useCove } from './state';
import { S } from './strings';

const ROUND = 2 * Math.PI * 74;

/** Runs once: `onEnd(true)` when it counts (finished, or stopped after 20 s), `onEnd(false)` when it does not. */
export function BreathPacer({ autoStart = false, onEnd }: { autoStart?: boolean; onEnd(counts: boolean): void }): ReactNode {
  const { me } = useCove();
  const [running, setRunning] = useState(autoStart);
  const [elapsed, setElapsed] = useState(0);
  const spent = useRef(0);
  const ended = useRef(false);
  const end = useRef(onEnd);
  useEffect(() => { end.current = onEnd; }, [onEnd]);
  const finish = useCallback((counts: boolean) => {
    if (ended.current) return;
    ended.current = true;
    end.current(counts);
  }, []);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let turn = -1;
    let frame = 0;
    const tick = (at: number): void => {
      spent.current += breathStep(at - last);
      last = at;
      const f = breathAt(spent.current);
      if (f.turn !== turn && !f.done) {
        turn = f.turn;
        haptics.light();
        if (f.phase === 'in') sfx.tone(262, 0.9, { type: 'sine', volume: 0.12, slideTo: 330 });
        else sfx.tone(330, 1.2, { type: 'sine', volume: 0.1, slideTo: 220 });
      }
      setElapsed(spent.current);
      if (f.done) finish(true);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, finish]);

  const f = breathAt(elapsed);
  return (
    <div className="flex flex-col items-center gap-4 text-center" data-breath={running ? 'running' : 'ready'}>
      <div className="relative grid size-60 place-items-center">
        <span className="absolute inset-0 rounded-full bg-cove-soft" style={{ transform: `scale(${0.62 + f.lungs * 0.38})` }} aria-hidden="true" />
        <svg className="absolute inset-0 -rotate-90" viewBox="-80 -80 160 160" aria-hidden="true">
          <circle r={74} fill="none" stroke="var(--oh-line)" strokeWidth={5} />
          <circle r={74} fill="none" stroke="var(--oh-cove)" strokeWidth={5} strokeLinecap="round" strokeDasharray={`${ROUND * Math.min(1, elapsed / BREATH_TOTAL_MS)} ${ROUND}`} opacity={elapsed > 0 ? 1 : 0} />
        </svg>
        <div className="relative"><Otter memberId={me.id} pose="breathe" breath={f.lungs} size={150} label="" /></div>
      </div>
      <p role="status" className="m-0 min-h-9 font-display text-2xl text-ink">{!running ? S.brReady : f.phase === 'in' ? S.brIn : S.brOut}</p>
      <p className="m-0 min-h-5 text-sm text-ink-2">{running ? S.brCycle(f.cycle + 1) : ''}</p>
      <div className="flex w-full max-w-64 flex-col gap-2">
        {!running && <Button block size="lg" onClick={() => setRunning(true)}>{S.brStart}</Button>}
        <Button block variant="secondary" onClick={() => finish(breathCounts(spent.current))}>{S.brStop}</Button>
      </div>
      <p className="m-0 text-sm text-ink-2">{S.brSafety}</p>
    </div>
  );
}

export default function BreatheScreen(): ReactNode {
  const nav = useNav();
  const from = new URLSearchParams(useSearch()).get('from');
  const { showCare } = useCove();
  const leave = (): void => {
    if (from && /^[a-z]+-[a-z0-9-]+$/.test(from) && from !== 'pet-cove') nav.open(from, '/', { replace: true });
    else nav.go('/', { replace: true });
  };
  const end = async (counts: boolean): Promise<void> => {
    if (!counts) {
      toast(S.brEarly);
      leave();
      return;
    }
    try {
      const result = await logCare({ kind: 'breath', source: 'pet-cove', minutes: 1, tiny: true });
      leave();
      showCare(result);
    } catch (error) {
      console.warn('[pet-cove] the breath was not saved', error);
      toast(S.kitError);
      leave();
    }
  };
  return (
    <Screen title={S.brTitle} tone="cove" back={() => leave()}>
      <Stack gap={4} className="py-4"><BreathPacer onEnd={(counts) => void end(counts)} /></Stack>
    </Screen>
  );
}
