// Drawn parts of the kit: shells, paw prints, the suitcase, pearl numerals. Plain SVG, semantic colours.
import { useId } from 'react';
import { cx } from '@/core/ui';
import type { DayMark } from '../types';
import './rhythm.css';

const FAN =
  'M13.6 28.4C8 25.6 4 21.6 3.4 17.4A4.3 4.3 0 0 1 6.6 10A4.5 4.5 0 0 1 13.4 4.9A4.8 4.8 0 0 1 22.6 4.9A4.5 4.5 0 0 1 29.4 10A4.3 4.3 0 0 1 32.6 17.4C32 21.6 28 25.6 22.4 28.4Z';
const FOOT = 'M13.8 28.2L10.8 31.2Q10 32.8 12 32.8H24Q26 32.8 25.2 31.2L22.2 28.2Z';
const RIBS = 'M18 27.4V8.6M16 27C13.6 22 11.4 17 10.6 12.4M20 27C22.4 22 24.6 17 25.4 12.4M14.4 27.4C10.6 24.4 7.8 21 6.6 17.6M21.6 27.4C25.4 24.4 28.2 21 29.4 17.6';

export interface ShellMarkProps {
  mark: DayMark;
  size?: number;
  today?: boolean;
  /** Before the Raft existed: a faint outline. */
  before?: boolean;
  /** Play the lighting moment. */
  lighting?: boolean;
  /** Take the parent's width when that is smaller than `size` (large text on a small phone). */
  fit?: boolean;
}

/** One day as a shell. Each mark has its own shape cue, not only its own glow. */
export function ShellMark({ mark, size = 36, today, before, lighting, fit = false }: ShellMarkProps) {
  const id = useId();
  const box = fit ? { width: `min(${size}px, 100%)`, aspectRatio: '1' } : { width: size, height: size };
  if (before) {
    return (
      <svg className="mr-shell shrink-0" style={box} viewBox="0 0 36 36" aria-hidden="true">
        <path d={FAN} fill="none" stroke="var(--oh-line)" strokeWidth="1.5" />
        <path d={FOOT} fill="none" stroke="var(--oh-line)" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  const both = mark === 'both';
  const half = mark === 'one';
  const body = both ? 'var(--oh-shell-soft)' : 'var(--oh-surface-2)';
  const edge = both ? 'var(--oh-shell)' : 'var(--oh-line-strong)';
  return (
    <span className="relative inline-block shrink-0" style={box}>
      {today && (
        <span
          aria-hidden="true"
          className="absolute rounded-full border-2 border-primary"
          style={{ inset: size < 30 ? -3 : fit ? -4 : -5 }}
        />
      )}
      <svg className={cx('mr-shell h-full w-full', lighting && 'mr-shell--lighting')} viewBox="0 0 36 36" aria-hidden="true">
        {both && (
          <>
            <defs>
              <radialGradient id={`${id}g`}>
                <stop offset="0.3" stopColor="var(--oh-select)" stopOpacity="0.85" />
                <stop offset="1" stopColor="var(--oh-select)" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${id}p`} cx="0.35" cy="0.3" r="0.8">
                <stop offset="0" stopColor="var(--color-white)" />
                <stop offset="1" stopColor="var(--oh-pearl)" stopOpacity="0.75" />
              </radialGradient>
            </defs>
            <circle className="mr-shell__glow" cx="18" cy="18" r="21" fill={`url(#${id}g)`} />
          </>
        )}
        <path d={FOOT} fill={half ? 'var(--oh-shell)' : body} stroke={edge} strokeWidth="1.4" strokeLinejoin="round" />
        <path d={FAN} fill={body} />
        {half && (
          <>
            <clipPath id={`${id}h`}>
              <rect x="0" y="18.4" width="36" height="18" />
            </clipPath>
            <path className="mr-shell__half" d={FAN} fill="var(--oh-select)" clipPath={`url(#${id}h)`} />
            <path d="M4 18.4H32" stroke="var(--oh-shell)" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
        <path d={RIBS} fill="none" stroke={edge} strokeWidth="1.1" strokeLinecap="round" opacity={both ? 0.55 : 0.42} />
        <path d={FAN} fill="none" stroke={edge} strokeWidth="1.5" strokeLinejoin="round" />
        {both && (
          <g className="mr-shell__pearl" style={{ transformOrigin: '18px 21px' }}>
            <circle cx="18" cy="21" r="5.4" fill="var(--color-white)" />
            <circle cx="18" cy="21" r="5.4" fill={`url(#${id}p)`} stroke="var(--oh-shell)" strokeWidth="1" />
            <circle cx="16.2" cy="19.2" r="1.4" fill="var(--color-white)" />
          </g>
        )}
        {mark === 'ashore' && (
          <g transform="translate(18.5 17)">
            <SuitcasePath />
          </g>
        )}
      </svg>
      {lighting &&
        [-20, -12, -4, 5, 13, 21].map((dx, i) => (
          <span key={dx} className="mr-spark" style={{ '--dx': `${dx}px`, animationDelay: `${260 + i * 55}ms` } as React.CSSProperties} />
        ))}
    </span>
  );
}

function SuitcasePath() {
  return (
    <>
      <path d="M5 4V2.6A1.6 1.6 0 0 1 6.6 1H9.4A1.6 1.6 0 0 1 11 2.6V4" fill="none" stroke="var(--oh-ink-2)" strokeWidth="1.6" />
      <rect x="0.6" y="3.8" width="14.8" height="11.6" rx="2.6" fill="var(--oh-surface)" stroke="var(--oh-ink-2)" strokeWidth="1.6" />
      <path d="M4.6 4V15.2M11.4 4V15.2" stroke="var(--oh-ink-2)" strokeWidth="1.3" />
    </>
  );
}

/** A small suitcase with a luggage tag in the member's colour. */
export function Suitcase({ size = 20, tag }: { size?: number; tag?: string }) {
  return (
    <svg width={size} height={size} viewBox="-1 -1 21 20" aria-hidden="true" className="shrink-0">
      <SuitcasePath />
      <path d="M12.4 8.6L15.2 9.6" stroke="var(--oh-ink-2)" strokeWidth="1.2" />
      <path d="M15 8L19 9.6L17.6 14.4L13.8 13Z" fill={tag ?? 'var(--oh-accent)'} stroke="var(--oh-ink-2)" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/** One otter print: a wide heel, four toes and a hint of webbing. Drawn in a 48 by 48 box in `currentColor`. */
export function PawShape() {
  return (
    <>
      <path d="M12 21C10 12 38 12 36 21L33 33H15Z" opacity="0.28" />
      <path d="M24 22.5C31.5 22.5 37.5 29 37.5 35.2C37.5 40 33.8 42 30 41C27.6 40.3 26 40 24 40S20.4 40.3 18 41C14.2 42 10.5 40 10.5 35.2C10.5 29 16.5 22.5 24 22.5Z" />
      <ellipse cx="9.4" cy="20.4" rx="4" ry="5.4" transform="rotate(-28 9.4 20.4)" />
      <ellipse cx="18.4" cy="12.4" rx="4.2" ry="5.8" transform="rotate(-9 18.4 12.4)" />
      <ellipse cx="29.6" cy="12.4" rx="4.2" ry="5.8" transform="rotate(9 29.6 12.4)" />
      <ellipse cx="38.6" cy="20.4" rx="4" ry="5.4" transform="rotate(28 38.6 20.4)" />
    </>
  );
}

const DIGITS: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111',
};

/** A number written in pearls. */
export function PearlNumber({ value, className }: { value: number; className?: string }) {
  const id = useId();
  const digits = String(value).split('');
  const width = digits.length * 4 - 1;
  let n = 0;
  return (
    <svg viewBox={`-0.6 -0.6 ${width + 0.2} 5.2`} className={className} role="img" aria-label={String(value)}>
      <defs>
        <radialGradient id={id} cx="0.34" cy="0.3" r="0.85">
          <stop offset="0" stopColor="var(--color-white)" />
          <stop offset="0.55" stopColor="var(--oh-pearl-soft)" />
          <stop offset="1" stopColor="var(--oh-pearl)" />
        </radialGradient>
      </defs>
      {digits.map((digit, d) =>
        [...(DIGITS[digit] ?? '')].map((on, i) =>
          on === '1' ? (
            <circle
              key={`${d}-${i}`} className="mr-pearl" cx={d * 4 + (i % 3)} cy={Math.floor(i / 3)} r="0.47" fill={`url(#${id})`}
              stroke="var(--oh-pearl)" strokeWidth="0.05" style={{ animationDelay: `${300 + n++ * 28}ms` }}
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
