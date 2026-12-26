// The line between the piles and the hand: how far I have to go, and the one thing I can do about it (spec 3.2, 3.3).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ArrowDownUp, Group } from 'lucide-react';
import { pulse, sfx, useReducedMotion } from '@/core/fx';
import { Button, IconButton, cx } from '@/core/ui';
import { UI } from './content';
import type { Strip as StripText } from './grouping';

const ROLL_MS = 250;

/** The number runs down to its new value; it never makes a fuss about going up. */
function useRolling(value: number, still: boolean): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (still || value >= start) {
      setShown(value);
      return;
    }
    const began = performance.now();
    let frame = 0;
    const roll = (now: number): void => {
      const t = Math.min(1, (now - began) / ROLL_MS);
      setShown(Math.round(start + (value - start) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(roll);
    };
    frame = requestAnimationFrame(roll);
    // a phone in the pocket draws no frames: the right number is there anyway
    const end = setTimeout(() => setShown(value), ROLL_MS + 80);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(end);
    };
  }, [value, still]);
  return shown;
}

export type StripControl =
  | { kind: 'pass' | 'notYet' | 'done'; onPress(): void }
  | { kind: 'knock'; gin: boolean; total: number; onPress(): void }
  | null;

export function Strip({ strip, knocking, note, control, onTidy, onSort, sortLabel, onArrange, mirrored, spoken }: {
  strip: StripText;
  /** The total the proposed knock goes down with. */
  knocking: number | null;
  /** The quiet second line. */
  note: string | null;
  control: StripControl;
  onTidy?: () => void;
  onSort?: () => void;
  sortLabel: string;
  onArrange?: () => void;
  mirrored: boolean;
  spoken: string;
}): ReactElement {
  const still = useReducedMotion();
  const shown = useRolling(strip.total, still);
  const could = useRef(strip.canKnock);
  useEffect(() => {
    if (strip.canKnock && !could.current) sfx.play('tick', { volume: 0.5 });
    could.current = strip.canKnock;
  }, [strip.canKnock]);
  const gin = control?.kind === 'knock' && control.gin;
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (gin && !still && button.current) pulse(button.current);
  }, [gin, still]);

  const text = knocking !== null ? UI.knockWith(knocking) : strip.text.replace(/\d+/, String(shown));
  return (
    <div className={cx('flex min-h-11 w-full shrink-0 items-center gap-1.5 px-3', mirrored && 'flex-row-reverse')} data-testid="gin-strip">
      <div className={cx('min-w-0 flex-1', mirrored && 'text-right')}>
        <p className={cx('nums leading-tight font-extrabold text-balance', strip.canKnock || strip.total === 0 ? 'text-good' : 'text-ink')} data-testid="gin-total" data-total={strip.total}>{text}</p>
        {note && <p className="text-xs leading-tight text-ink-2" data-note>{note}</p>}
        <p tabIndex={0} className="sr-only" data-spoken>{spoken}</p>
      </div>
      {onTidy && <Button size="sm" variant="secondary" onClick={onTidy}>{strip.tidy === null ? UI.tidy : UI.tidyTo(strip.tidy)}</Button>}
      {onSort && <IconButton label={sortLabel} icon={ArrowDownUp} variant="soft" onClick={onSort} />}
      {onArrange && <IconButton label={UI.arrange} icon={Group} variant="soft" onClick={onArrange} />}
      {control && (
        <Button
          ref={button} className="min-w-20" onClick={control.onPress} data-testid={control.kind === 'knock' ? 'gin-knock' : control.kind === 'pass' ? 'gin-pass' : undefined}
          variant={control.kind === 'knock' ? 'accent' : 'secondary'} aria-label={control.kind === 'knock' ? UI.knockWith(control.total) : undefined}
        >
          {control.kind === 'knock' ? (control.gin ? UI.gin : UI.knock) : { pass: UI.pass, notYet: UI.notYet, done: UI.done }[control.kind]}
        </Button>
      )}
    </div>
  );
}
