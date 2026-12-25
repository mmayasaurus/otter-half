// A piece you can put on: a toggle button around the goods kit's plain ItemCard, with the info corner as a sibling
// button on top, so no button ever sits inside another (spec 3.2).
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Check, Info } from 'lucide-react';
import { cx } from '@/core/ui';
import { ItemCard } from './bridge';

const HOLD_MS = 450;

const State = ({ words }: { words: string | null | undefined }): ReactNode => (
  <span className="flex min-h-5 items-center gap-1 text-xs font-bold text-primary">
    {words && <><Check size={14} strokeWidth={3} aria-hidden="true" />{words}</>}
  </span>
);

/** A small shape on the corner of a card: a gift, a match. */
export const Mark = ({ children }: { children: ReactNode }): ReactNode => (
  <span className="grid size-6 place-items-center rounded-pill bg-together-soft text-together">{children}</span>
);

const frame = (pressed: boolean): string =>
  cx('block h-full w-full min-w-0 select-none rounded-card outline-offset-2 transition-transform duration-150 ease-squish active:scale-[0.97]',
    pressed && 'ring-3 ring-primary');

export function Tile({ itemId, label, state, pressed, badge, onPress, onInfo, infoLabel }: {
  itemId: string;
  /** the full accessible name */
  label: string;
  /** "Wearing", "Trying", "Kept" */
  state?: string | null;
  pressed: boolean;
  badge?: ReactNode;
  onPress: () => void;
  onInfo?: () => void;
  infoLabel?: string;
}): ReactNode {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const stop = (): void => clearTimeout(timer.current);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="relative min-w-0">
      <button type="button" aria-pressed={pressed} aria-label={label} className={frame(pressed)}
        style={{ touchAction: 'manipulation', WebkitTouchCallout: 'none' }}
        onPointerDown={() => {
          held.current = false;
          stop();
          if (onInfo) {
            timer.current = setTimeout(() => {
              held.current = true;
              onInfo();
            }, HOLD_MS);
          }
        }}
        onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
        onContextMenu={(e) => {
          if (onInfo) e.preventDefault();
        }}
        onClick={() => {
          if (held.current) held.current = false;
          else onPress();
        }}>
        <ItemCard itemId={itemId} badge={badge || undefined} footer={<State words={state} />} className="h-full" />
      </button>
      {onInfo && (
        <button type="button" aria-label={infoLabel} onClick={onInfo} className="absolute right-0 top-0 grid size-11 place-items-start justify-items-end rounded-card p-3 text-ink-2">
          <Info size={18} strokeWidth={2.4} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** The first cell of every slot: nothing at all. */
export function BareTile({ label, state, pressed, onPress }: { label: string; state: string | null; pressed: boolean; onPress: () => void }): ReactNode {
  return (
    <button type="button" aria-pressed={pressed} aria-label={label} onClick={onPress} className={frame(pressed)}>
      <span className="flex h-full min-h-32 w-full flex-col gap-2 rounded-card bg-surface p-2 pb-2.5 text-left shadow-card">
        <span className="grid min-h-20 w-full flex-1 place-items-center rounded-control border-2 border-dashed border-line-strong text-ink-3">
          <svg width={40} height={30} viewBox="0 0 40 30" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
            <path d="M5 19 Q12 13 20 19 T35 19 M11 25 Q16 21 20 25 T29 25 M17 11 Q20 8 23 11" />
          </svg>
        </span>
        <span className="px-0.5 text-sm font-bold leading-tight text-ink">Nothing</span>
        <span className="mt-auto px-0.5"><State words={state} /></span>
      </span>
    </button>
  );
}
