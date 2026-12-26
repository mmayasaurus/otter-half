// Shell Count: ripples, shells, a wave, and a question.
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { playChainPop } from '@/kits/arcade-board-kit';
import { useShellOtter } from '@/kits/arcade-kit';
import { CARDS } from '../content/cards';
import { PEEKS, PICK, phaseAt } from '../logic/splashes/shellCount';
import type { PeekPhase, ShellCountPrompt, ShellCountState } from '../logic/splashes/shellCount';
import type { SplashPlayProps } from '../logic/types';
import { ChoiceRow } from '../ui/ChoiceRow';
import { FanShell, Pool, Stone, TinyFish } from '../ui/art';
import { useChange, useFit, useFrame } from '../ui/hooks';

export function ShellCountPlay({ prompt, state, ease, clock, record, calm }: SplashPlayProps<ShellCountPrompt, ShellCountState>) {
  const otter = useShellOtter();
  const [phase, setPhase] = useState<PeekPhase>('ripples');
  useFrame(() => {
    const next = phaseAt(state, clock.now(), ease);
    if (next !== phase) setPhase(next);
  });
  useEffect(() => {
    if (phase === 'ripples') sfx.play('whoosh', { volume: 0.25 });
    if (phase === 'answer') sfx.play('splash', { volume: 0.45 });
  }, [phase]);
  useChange(state.results.length, () => {
    if (state.results.at(-1)) {
      playChainPop(state.right);
      if (state.right >= 3) otter.cheer();
    }
  });
  useChange(state.slips, () => {
    otter.ouch();
    haptics.error();
    sfx.play('fail', { volume: 0.6 });
  });

  const fit = useFit(6 / 5);
  const i = Math.min(state.i, PEEKS - 1);
  const peek = prompt.peeks[i]!;
  const good = peek.choices.indexOf(peek.n);
  const ended = phase === 'reveal' || phase === 'over';
  const covered = phase === 'answer';
  const size = fit.width / 6;
  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex flex-none items-center justify-between px-1">
        <p className="font-bold">{CARDS['shell-count'].verb}</p>
        <ol className="flex gap-1.5" aria-label={`${state.right} right so far`}>{prompt.peeks.map((_, k) => <li key={k}><TinyFish on={state.results[k]} /></li>)}</ol>
      </div>
      <div ref={fit.ref} className="flex min-h-0 flex-1 items-center justify-center">
        <Pool className="flex-none" style={{ width: fit.width, height: fit.height }} data-testid="sd-peek" data-i={i} data-phase={phase}>
          {phase === 'ripples' && <motion.span className="absolute left-1/2 top-1/2 size-24 rounded-pill border-4 border-cove/50" initial={{ x: '-50%', y: '-50%', scale: calm ? 1 : 0.3, opacity: 1 }} animate={{ scale: calm ? 1 : 2.4, opacity: 0.1 }} transition={{ duration: 0.5 }} />}
          {(phase === 'shells' || covered || ended) && peek.items.map((item, k) => {
            const Art = item.kind === 'shell' ? FanShell : Stone;
            return (
              <span key={`${i}-${k}`} data-item={item.kind} className="absolute" style={{ left: `${item.x / 10}%`, top: `${item.y / 10}%`, width: size * 0.72, height: size * 0.72, transform: `translate(-50%, -50%) rotate(${item.turn}deg)`, visibility: covered ? 'hidden' : 'visible' }}>
                <Art className="size-full" />
              </span>
            );
          })}
          <motion.div
            className="absolute inset-0 text-cove" initial={false} animate={calm ? { x: '0%', opacity: covered ? 1 : 0 } : { x: covered ? '0%' : ended ? '112%' : '-112%', opacity: 1 }}
            transition={{ duration: covered || ended ? 0.16 : 0 }} aria-hidden="true"
          >
            <div className="absolute inset-0 bg-cove" />
            <svg viewBox="0 0 20 100" preserveAspectRatio="none" className="absolute inset-y-0 left-full -ml-px h-full w-6"><path d="M0 0c26 10-6 22 8 34s-2 22 6 34-10 20-14 32Z" fill="currentColor" /></svg>
            <p className="absolute inset-0 flex items-center justify-center font-display text-6xl text-cove-ink">?</p>
          </motion.div>
          {ended && (
            <motion.p
              className={cx('absolute left-1/2 top-1/2 flex size-24 items-center justify-center rounded-pill border-4 bg-surface font-display text-5xl shadow-pop nums', state.results.at(-1) ? 'border-good text-good' : 'border-warn text-ink')}
              initial={{ x: '-50%', y: '-50%', scale: calm ? 1 : 0.5 }} animate={{ x: '-50%', y: '-50%', scale: 1 }} transition={{ duration: 0.12 }}
            >
              {peek.n}
            </motion.p>
          )}
        </Pool>
      </div>
      <ChoiceRow
        key={i} choices={peek.choices} crossed={state.crossed} disabled={!covered}
        right={ended ? good : undefined} wrong={ended && state.pick >= 0 && state.pick !== good ? state.pick : undefined} calm={calm}
        label={CARDS['shell-count'].verb} onPick={(c, stamp) => record(PICK, c, undefined, stamp)}
      />
    </div>
  );
}
