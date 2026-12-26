// Number Nibbles: a sum on wet sand, three clams with an answer each, ten little fish that fill up.
import { AnimatePresence, motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { playChainPop } from '@/kits/arcade-board-kit';
import { useShellOtter } from '@/kits/arcade-kit';
import { PICK, SUMS } from '../logic/splashes/numberNibbles';
import type { NumberNibblesPrompt, NumberNibblesState } from '../logic/splashes/numberNibbles';
import type { SplashPlayProps } from '../logic/types';
import { ChoiceRow } from '../ui/ChoiceRow';
import { TinyFish } from '../ui/art';
import { useChange } from '../ui/hooks';

export function NumberNibblesPlay({ prompt, state, record, calm }: SplashPlayProps<NumberNibblesPrompt, NumberNibblesState>) {
  const otter = useShellOtter();
  const right = state.results.filter(Boolean).length;
  const run = state.results.length - 1 - state.results.lastIndexOf(false);
  useChange(right, () => {
    playChainPop(run);
    if (run > 0 && run % 4 === 0) otter.cheer();
  });
  useChange(state.slips, () => {
    otter.ouch();
    haptics.error();
    sfx.play('fail', { volume: 0.6 });
  });
  const i = Math.min(state.i, SUMS - 1);
  const sum = prompt.sums[i]!;
  const over = state.i >= SUMS;
  const reveal = state.lockUntil > 0 || over;
  const good = sum.choices.indexOf(sum.answer);
  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <ol className="flex flex-none justify-between px-1" aria-label={`${right} right so far`}>
        {prompt.sums.map((_, k) => <li key={k}><TinyFish on={state.results[k]} /></li>)}
      </ol>
      <div className="relative flex min-h-36 flex-1 items-center justify-center overflow-hidden rounded-card border-4 border-shell/40 bg-shell-soft bg-speckle">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.p
            key={i} data-testid="sd-sum" data-sum={`${sum.a}${sum.op}${sum.b}`} data-i={i}
            className="font-display text-6xl nums"
            initial={calm ? { opacity: 1 } : { x: 70, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={calm ? { opacity: 0 } : { x: -70, opacity: 0 }} transition={{ duration: 0.12 }}
          >
            {sum.a} {sum.op} {sum.b}
          </motion.p>
        </AnimatePresence>
        <p className={cx('absolute bottom-3 font-display text-2xl text-good nums transition-opacity duration-100', reveal ? 'opacity-100' : 'opacity-0')} aria-hidden={!reveal}>= {sum.answer}</p>
      </div>
      <ChoiceRow
        key={i} choices={sum.choices} crossed={state.crossed} disabled={reveal} right={reveal ? good : undefined} calm={calm}
        label={`${sum.a} ${sum.op} ${sum.b}`} onPick={(c, stamp) => record(PICK, c, undefined, stamp)}
      />
    </div>
  );
}
