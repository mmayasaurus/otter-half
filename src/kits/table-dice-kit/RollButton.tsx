// The roll button. It says what a roll is — final — and cannot be asked twice for the same roll.
import { useEffect, useRef, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button } from '@/core/ui';
import { DICE_COPY } from './copy';
import { PipFace } from './PipFace';
import { rollLabel } from './records';

/** A press is ignored for at most this long after the last one, unless `busy` or `disabled` changes first. */
const REPEAT_MS = 1500;

export interface RollButtonProps {
  /** Default "Roll". */
  label?: string;
  /** Rolls left this turn; 0 disables the button. */
  left?: number;
  disabled?: boolean;
  busy?: boolean;
  /** Default "A roll can't be taken back."; false hides it. */
  caption?: string | false;
  onRoll(): void;
}

export function RollButton({ label, left, disabled, busy, caption = DICE_COPY.rollCaption, onRoll }: RollButtonProps): ReactElement {
  const lock = useRef<ReturnType<typeof setTimeout> | null>(null);
  const release = (): void => {
    if (lock.current !== null) clearTimeout(lock.current);
    lock.current = null;
  };
  useEffect(() => release, [busy, disabled]);

  const text = rollLabel(left, label);
  const press = (): void => {
    if (lock.current !== null) return;
    lock.current = setTimeout(release, REPEAT_MS);
    haptics.medium();
    sfx.play('tap');
    onRoll();
  };

  return (
    <div className="w-full">
      <Button
        variant="primary"
        size="lg"
        block
        loading={busy}
        disabled={disabled || (left !== undefined && left <= 0)}
        icon={<PipFace value={5} size={18} decorative />}
        onClick={press}
        aria-label={caption ? `${text}. ${caption}` : text}
      >
        {text}
      </Button>
      {caption && (
        <p className="mt-1.5 text-center text-xs text-ink-3" aria-hidden="true">
          {caption}
        </p>
      )}
    </div>
  );
}
