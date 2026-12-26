// The two shopkeepers. Quill wears three of today's wearables on its shell; Marigold holds a kelp duster.
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { ItemArt } from '@/kits/pet-goods-kit';
import type { ItemId } from '@/kits/pet-goods-kit';
import { COPY, KEEPER_NAME } from '../content/copy';
import type { KeeperId } from '../logic/types';
import './market.css';

const LINE = '#4a2b26';

function QuillArt({ idle }: { idle: boolean }): ReactNode {
  const blink = idle ? 'tm-blink' : undefined;
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <g fill="none" stroke="#b9523f" strokeWidth="4.2">
        <path d="M17 58 7 62 4 70" /><path d="M20 63 12 69 11 75" /><path d="M63 58l10 4 3 8" /><path d="M60 63l8 6 1 6" />
      </g>
      <g stroke={LINE} strokeWidth="1.6">
        <path d="M14 54C6 54 3 46 6 40c1 4 3 5 5 5-1-3 0-7 4-8 5 3 6 11 3 16Z" fill="#e0705a" />
        <path d="M66 54c8 0 11-8 8-14-1 4-3 5-5 5 1-3 0-7-4-8-5 3-6 11-3 16Z" fill="#e0705a" />
        <path d="M11 45c1 2 2 3 4 3M69 45c-1 2-2 3-4 3" fill="none" />
        <path d="M12 52C12 34 24 25 40 25s28 9 28 27c0 13-12 20-28 20S12 65 12 52Z" fill="#d9654f" />
        <path d="M17 50c1-13 10-20 23-20s22 7 23 20" fill="none" stroke="#f0a08a" strokeWidth="2.4" />
      </g>
      <g stroke={LINE} strokeWidth="1.6">
        <path d="M32 58 30 48M48 58l2-10" stroke="#b9523f" strokeWidth="3" />
        <g className={blink}><circle cx="29.5" cy="46" r="5.2" fill="#fff8ee" /><circle cx="30.4" cy="46.6" r="2.4" fill={LINE} stroke="none" /></g>
        <g className={blink} data-late="true"><circle cx="50.5" cy="46" r="5.2" fill="#fff8ee" /><circle cx="49.6" cy="46.6" r="2.4" fill={LINE} stroke="none" /></g>
        <path d="M34 61c3 4 9 4 12 0" fill="none" />
      </g>
      <g fill="#f3b3a0"><circle cx="24" cy="57" r="2.6" /><circle cx="56" cy="57" r="2.6" /></g>
    </g>
  );
}

function MarigoldArt({ idle }: { idle: boolean }): ReactNode {
  return (
    <g strokeLinecap="round" strokeLinejoin="round" stroke="#7a3208" strokeWidth="1.6">
      <g className={idle ? 'tm-flick' : undefined}>
        <path d="M22 42C14 30 5 27 3 30c3 5 4 8 3 12 1 4 0 8-3 13 3 3 12-1 19-13Z" fill="#f28a1e" />
        <path d="M8 34c4 3 7 5 9 8-2 3-5 6-9 8" fill="none" stroke="#c8610c" />
      </g>
      <path d="M28 27C34 14 50 12 58 22" fill="#f28a1e" /><path d="M30 58c5 11 17 13 24 5" fill="#f28a1e" />
      <path d="M16 42c5-13 16-20 30-20 15 0 27 8 27 20S61 63 46 63C32 63 21 55 16 42Z" fill="#ff9d2e" />
      <path d="M25 33c8-7 24-10 36-4" fill="none" stroke="#ffd08a" strokeWidth="2.6" />
      <path d="M33 38c3 2 3 6 0 8M40 34c3 3 3 7 0 10M40 47c3 2 3 6 0 8" fill="none" stroke="#dd7410" />
      <path d="M58 29c-5 7-5 19 0 27" fill="none" stroke="#c8610c" />
      <circle cx="64" cy="37" r="4.6" fill="#fff8ee" /><circle cx="65.2" cy="37.4" r="2.2" fill="#3b1d0a" stroke="none" />
      <path d="M59.6 31.4c2-2 5.4-2.2 8-.4" fill="none" />
      <path d="M72 46c-3 2-6 2-8 0" fill="none" />
      <g className={idle ? 'tm-dust' : undefined}>
        <path d="M49 52 65 74" stroke="#8a5a2b" strokeWidth="2.6" fill="none" />
        <path d="M62 68c6-3 13 0 16 6-5 3-12 2-16-1M60 70c-2 4 0 9 4 10 3-3 3-7 1-10" fill="#5f8f3e" stroke="#33571f" />
      </g>
      <path d="M44 47c6-1 11 3 11 9-6 2-12-2-11-9Z" fill="#f28a1e" />
    </g>
  );
}

/** Where today's three pieces sit on Quill's shell, in the 80 × 80 drawing. */
const PINS = [{ x: 13, y: 25, r: -18 }, { x: 31, y: 17, r: 3 }, { x: 49, y: 25, r: 17 }];

export function KeeperPortrait({ keeper, wearing = [], size = 72, className }: { keeper: KeeperId; wearing?: ItemId[]; size?: number; className?: string }): ReactNode {
  const idle = !useReducedMotion();
  const unit = size / 80;
  return (
    <span className={cx('relative inline-block shrink-0', className)} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 80 80" width={size} height={size} overflow="visible" focusable="false" className="block">
        {keeper === 'quill' ? <QuillArt idle={idle} /> : <MarigoldArt idle={idle} />}
      </svg>
      {keeper === 'quill' && wearing.slice(0, 3).map((id, i) => {
        const pin = PINS[i] as (typeof PINS)[number];
        return (
          <span key={id} className="absolute" style={{ left: pin.x * unit, top: pin.y * unit, rotate: `${pin.r}deg` }}>
            <ItemArt itemId={id} size={18} decorative />
          </span>
        );
      })}
    </span>
  );
}

export interface KeeperSaysProps {
  keeper: KeeperId;
  text: string;
  wearing?: ItemId[];
  onTap?: () => void;
  /** a new key pops the bubble again */
  sayKey?: string | number;
  size?: number;
}

/** The portrait with its speech bubble. */
export function KeeperSays({ keeper, text, wearing, onTap, sayKey, size = 72 }: KeeperSaysProps): ReactNode {
  const portrait = <KeeperPortrait keeper={keeper} size={size} {...(wearing ? { wearing } : {})} />;
  return (
    <div className="flex items-center gap-3">
      {onTap ? (
        <button type="button" onClick={onTap} aria-label={COPY.stall.keeper(keeper)}
          className="shrink-0 rounded-card transition-transform ease-squish active:scale-95 focus-visible:outline-3 focus-visible:outline-tone">{portrait}</button>
      ) : portrait}
      <p key={sayKey ?? text} data-testid={`${keeper}-line`} className="tm-fade relative min-w-0 flex-1 rounded-card bg-surface-2 px-3.5 py-2.5 text-sm leading-snug text-ink">
        <span aria-hidden="true" className="absolute top-1/2 -left-1.5 size-3 -translate-y-1/2 rotate-45 bg-surface-2" />
        <span className="relative mb-0.5 block text-xs font-bold text-ink-2">{KEEPER_NAME[keeper]}<span className="sr-only">: </span></span>
        <span className="relative">{text}</span>
      </p>
    </div>
  );
}
