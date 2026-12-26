// The ten calls (spec 3.1, item 7). Tap sends; press and hold opens that call's meaning.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Button, Card, cx } from '@/core/ui';
import { OTTER_CALLS } from '@/kits/pet-otter-kit';
import { S } from '../content/strings';
import { labelFor } from '../logic/chirps';
import type { Meanings } from '../logic/chirps';
import type { OtterCall } from '../types';
import { CallGlyph } from './CallGlyph';

const HOLD_MS = 500;

function CallButton({ call, label, aria, disabled, onTap, onHold }: { call: OtterCall; label: string; aria: string; disabled: boolean; onTap(): void; onHold(): void }): ReactNode {
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const before = useRef(label);
  const [move, setMove] = useState<{ name: 'squash' | 'wiggle'; n: number }>({ name: 'squash', n: 0 });
  useEffect(() => () => clearTimeout(hold.current), []);
  // A new name gets one proud wiggle, on both phones.
  useEffect(() => {
    if (before.current === label) return;
    before.current = label;
    setMove((m) => ({ name: 'wiggle', n: m.n + 1 }));
  }, [label]);
  const release = (): void => clearTimeout(hold.current);
  return (
    <button type="button" aria-label={aria} aria-disabled={disabled} data-call={call}
      onPointerDown={() => { held.current = false; hold.current = setTimeout(() => { held.current = true; onHold(); }, HOLD_MS); }}
      onPointerUp={release} onPointerLeave={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        release();
        if (held.current || disabled) return;
        setMove((m) => ({ name: 'squash', n: m.n + 1 }));
        onTap();
      }}
      className={cx('pk-press min-h-[68px] min-w-0 touch-manipulation rounded-control bg-tone-soft text-ink select-none focus-visible:outline-3 focus-visible:outline-tone', disabled && 'opacity-55')}>
      <span key={move.n} className={cx('flex flex-col items-center gap-1 px-0.5 py-2', move.n > 0 && (move.name === 'squash' ? 'pk-squash' : 'pk-wiggle'))}>
        <span className="text-tone"><CallGlyph call={call} /></span>
        <span className="block w-full truncate px-0.5 text-center text-xs leading-tight font-bold">{label}</span>
      </span>
    </button>
  );
}

export function Palette({ partnerName, meanings, disabled, caption, pulse, onCall, onMeanings }: {
  /** null: practice mode */
  partnerName: string | null;
  meanings: Meanings; disabled: boolean; caption: string;
  /** scroll here and glow once */
  pulse: boolean;
  onCall(call: OtterCall): void; onMeanings(call?: OtterCall): void;
}): ReactNode {
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (pulse) box.current?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  }, [pulse, reduced]);
  return (
    <div ref={box} data-testid="palette" className={cx('rounded-card max-[380px]:-mx-2', pulse && 'pk-pulse')}>
      <Card padded="sm" className="max-[380px]:px-2">
        <h2 className="px-1 text-lg">{S.palette.heading}</h2>
        <div className="pk-calls mt-2 grid gap-1.5">
          {OTTER_CALLS.map(({ id }) => {
            const label = labelFor(id, meanings);
            return (
              <CallButton key={id} call={id} label={label} disabled={disabled} onTap={() => onCall(id)} onHold={() => onMeanings(id)}
                aria={partnerName === null ? S.palette.practiceButton(id, label) : S.palette.button(id, label, partnerName)} />
            );
          })}
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 pl-1">
          <p role="status" data-testid="palette-caption" className="min-w-0 flex-1 text-sm text-ink-2">{caption}</p>
          <Button variant="ghost" size="sm" onClick={() => onMeanings()}>{S.palette.meanings}</Button>
        </div>
      </Card>
    </div>
  );
}

