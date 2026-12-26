// Thumb Type: the word on a driftwood sign, our own letters under two thumbs.
import { useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { haptics, semitones, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { useShellOtter } from '@/kits/arcade-kit';
import { KEY, letterCode } from '../logic/splashes/thumbType';
import type { ThumbTypePrompt, ThumbTypeState } from '../logic/splashes/thumbType';
import type { SplashPlayProps } from '../logic/types';
import { SeaKeys } from '../ui/SeaKeys';
import { useChange } from '../ui/hooks';

export function ThumbTypePlay({ prompt, state, ease, record, calm }: SplashPlayProps<ThumbTypePrompt, ThumbTypeState>) {
  const otter = useShellOtter();
  const word = prompt.words[state.word];
  useChange(state.typed, () => {
    sfx.play('tap', { pitch: semitones(state.at * 2), volume: 0.7 });
    haptics.tap();
  });
  useChange(state.word, () => {
    sfx.play('success', { volume: 0.6 });
    haptics.medium();
    otter.cheer(600);
  });
  useChange(state.slips, () => {
    sfx.play('fail', { volume: 0.5 });
    haptics.error();
    otter.ouch(600);
  });
  const onKey = useCallback((letter: string, stamp: number) => record(KEY, letterCode(letter), undefined, stamp), [record]);
  const locked = state.lockUntil > 0;
  const upNext = prompt.words.slice(state.word + 1, state.word + 3);
  return (
    <div className="flex h-full flex-col gap-3 p-3 pb-4">
      <div className="relative flex min-h-36 flex-1 flex-col items-center justify-center overflow-hidden rounded-card border-4 border-line-strong/60 bg-surface-2 bg-speckle">
        <span className="absolute left-3 top-3 size-3 rounded-pill bg-line-strong" /><span className="absolute right-3 top-3 size-3 rounded-pill bg-line-strong" />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.p
            key={state.word} data-testid="sd-word" data-word={word ?? ''} data-at={state.at} aria-label={word}
            className="flex font-display text-5xl uppercase leading-none tracking-wide"
            initial={calm ? { opacity: 0 } : { y: 34, opacity: 0 }} animate={calm || !locked ? { x: 0, y: 0, opacity: 1 } : { x: [0, -6, 6, -4, 0], y: 0, opacity: 1 }}
            exit={calm ? { opacity: 0 } : { x: 160, opacity: 0, rotate: 6 }} transition={{ duration: 0.16 }}
          >
            {word ? [...word].map((letter, i) => (
              <span key={i} className={cx('border-b-4 px-0.5 pb-1', i < state.at ? 'border-primary text-primary' : i === state.at ? (locked ? 'border-bad text-bad' : 'border-play') : 'border-transparent')}>{letter}</span>
            )) : <span aria-hidden="true">🌊</span>}
          </motion.p>
        </AnimatePresence>
        <p className="mt-4 h-6 text-lg font-bold lowercase text-ink-2" aria-hidden="true">{upNext.join(' · ')}</p>
      </div>
      <SeaKeys onKey={onKey} locked={locked} hint={ease.hints && word ? word[state.at] : undefined} />
    </div>
  );
}
