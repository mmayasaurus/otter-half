// One bundle in the tray: a real button, drawn as wood, with the fit-promise knot and calm's fit marks.
import type { PointerEvent } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { cx } from '@/core/ui';
import { ShapeIcon, useCalmEffects } from '@/kits/arcade-board-kit';
import { copy } from '../content';
import { bundle, bundleLabel } from '../logic/bundles';

/** Any bundle of the darkest wood. */
const HOOK = 13;

/** Bundles are drawn as large as fits, at most 18 px a cell. */
export function trayCell(code: number, box = 72): number {
  const { w, h } = bundle(code);
  return Math.min(18, Math.floor(box / Math.max(w, h)));
}

function Knot({ calm }: { calm: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 24 24" width="22" height="22" className="absolute left-1 top-1" aria-hidden="true"
      initial={calm ? { opacity: 0 } : { scale: 0, rotate: -90 }} animate={calm ? { opacity: 1 } : { scale: 1, rotate: 0 }}
      transition={{ duration: calm ? 0.15 : 0.2 }}
    >
      <circle cx="12" cy="12" r="10" fill="#F3DDAE" stroke="#7A4F16" strokeWidth="2" />
      <path d="M7 14c0-6 10-6 10 0M7 10c0 6 10 6 10 0" fill="none" stroke="#7A4F16" strokeWidth="2.2" strokeLinecap="round" />
    </motion.svg>
  );
}

export interface TraySlotProps {
  slot: number;
  code: number;
  swapped: boolean;
  selected: boolean;
  /** My bundle, and it is my move. */
  live: boolean;
  /** Belongs to the partner: smaller, dashed frame. */
  theirs?: boolean;
  owner?: string;
  /** Calm only: whether it still fits. */
  fits?: boolean;
  /** Being dragged: the canvas shows it instead. */
  lifted: boolean;
  /** Changes when the slot should wobble. */
  wobble: number;
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onClick: () => void;
}

export function TraySlot({ slot, code, swapped, selected, live, theirs = false, owner, fits, lifted, wobble, onPointerDown, onClick }: TraySlotProps) {
  const calm = useCalmEffects();
  const marked = fits !== undefined && !theirs;
  const box = theirs ? 44 : marked ? 64 : 72; // the fit mark needs the bottom line
  const b = bundle(code);
  const label = [
    `${owner ? `${owner}: ` : ''}${bundleLabel(code)}`,
    fits === undefined ? '' : fits ? copy.play.fits : copy.play.noRoom,
    swapped ? 'swapped in' : '',
  ].filter(Boolean).join('. ');
  return (
    <motion.button
      type="button" aria-label={`${label}.`} aria-pressed={live ? selected : undefined} aria-disabled={!live || undefined}
      data-testid={`rw-slot-${slot}`} data-code={code} onPointerDown={onPointerDown} onClick={onClick}
      key={wobble} animate={wobble > 0 && !calm ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }} transition={{ duration: 0.3 }}
      className={cx(
        'relative flex min-w-0 touch-none items-center justify-center rounded-card border-2 transition-colors',
        theirs ? 'h-[52px] w-full' : 'h-[92px] w-full',
        selected ? 'border-primary bg-primary-soft' : theirs || fits === false ? 'border-dashed border-line-strong bg-surface-2' : 'border-line bg-surface',
      )}
    >
      <span
        // Dark wood would drown in a dark slot without a rim.
        style={b.tone === bundle(HOOK).tone ? { filter: 'drop-shadow(0 0 1px var(--color-line-strong)) drop-shadow(0 0 1px var(--color-line-strong))' } : undefined}
        className={cx('flex transition-transform', marked && 'mb-3', selected && !calm && '-translate-y-1.5', lifted && 'opacity-0', !live && !theirs && 'opacity-60')}
      >
        <ShapeIcon shape={b.shape} tone={b.tone} cell={trayCell(code, box)} label="" />
      </span>
      {swapped && <Knot calm={calm} />}
      {marked && (
        <span className={cx('absolute inset-x-2 bottom-1 flex items-center justify-center gap-0.5 text-[0.6875rem] font-bold leading-tight', fits ? 'text-good' : 'text-ink-2')} aria-hidden="true">
          {fits ? <><Check size={13} strokeWidth={3.5} />{copy.play.fits}</> : copy.play.noRoom}
        </span>
      )}
    </motion.button>
  );
}

/** Where a used bundle was. */
export function EmptySlot({ theirs = false, onClick }: { theirs?: boolean; onClick?: () => void }) {
  return <div aria-hidden="true" onClick={onClick} className={cx('rounded-card bg-surface-2/60', theirs ? 'h-[52px]' : 'h-[92px]')} />;
}
