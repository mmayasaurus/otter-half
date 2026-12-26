// Three clams in the thumb zone. Real buttons: finger, keyboard and switch input all work.
import { motion } from 'motion/react';
import { cx } from '@/core/ui';
import { useOneFinger } from './hooks';

export interface ChoiceRowProps {
  choices: readonly number[];
  /** Indices that sank after a forgiven slip. */
  crossed: readonly number[];
  disabled?: boolean;
  /** Shown while the answer is revealed. */
  right?: number;
  wrong?: number;
  label: string;
  onPick: (index: number, stamp: number) => void;
  calm: boolean;
}

export function ChoiceRow({ choices, crossed, disabled = false, right, wrong, label, onPick, calm }: ChoiceRowProps) {
  const finger = useOneFinger((event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-choice]');
    if (button && !button.hasAttribute('disabled')) onPick(Number(button.dataset.choice), event.timeStamp);
  });
  return (
    <div role="group" aria-label={label} className="grid h-24 flex-none grid-cols-3 gap-2" {...finger}>
      {choices.map((value, i) => {
        const gone = crossed.includes(i);
        const off = disabled || gone;
        return (
          <motion.button
            key={i} type="button" data-choice={i} data-testid={`sd-choice-${i}`} disabled={off}
            onClick={(event) => {
              if (event.detail === 0) onPick(i, event.timeStamp);
            }}
            animate={gone && !calm ? { y: 14, rotate: -4 } : { y: 0, rotate: 0 }}
            whileTap={calm ? undefined : { scale: 0.95 }}
            className={cx(
              'relative flex min-h-16 min-w-24 touch-none items-center justify-center rounded-t-[2.750rem] rounded-b-card border-2 pt-2 font-display text-4xl shadow-card nums',
              right === i ? 'border-good bg-good text-good-ink' : wrong === i || gone ? 'border-dashed border-line-strong bg-surface-2 text-ink-3 line-through shadow-none' : 'border-play/40 bg-surface text-ink',
              disabled && right !== i && !gone && 'opacity-45',
            )}
          >
            <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="pointer-events-none absolute inset-1 opacity-20" aria-hidden="true">
              <path d="M50 58V6M40 58 24 10M60 58 76 10M32 58 8 26M68 58 92 26" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" />
            </svg>
            <span className="relative">{value}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
