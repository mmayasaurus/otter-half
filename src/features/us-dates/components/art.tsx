// Drawings: category tints and inks, paw prints, the jar, card and stamp fans, the blank passport page (spec 6.4).
import type { ReactElement } from 'react';
import { cx } from '@/core/ui';
import type { Category } from '../types';

/** A tinted ground per category. The label is always printed too, so colour never carries the meaning alone. */
export const TINT: Record<Category, string> = {
  cozy: 'bg-accent-soft', food: 'bg-warn-soft', make: 'bg-play-soft', play: 'bg-adventure-soft', outdoors: 'bg-good-soft',
  culture: 'bg-cove-soft', explore: 'bg-primary-soft', move: 'bg-good-soft', talk: 'bg-together-soft', care: 'bg-cove-soft',
  ours: 'bg-surface-2',
};
export const INK: Record<Category, string> = {
  cozy: 'text-accent', food: 'text-warn', make: 'text-play', play: 'text-adventure', outdoors: 'text-good', culture: 'text-cove',
  explore: 'text-primary', move: 'text-good', talk: 'text-together', care: 'text-cove', ours: 'text-ink-2',
};

/** One paw print. Filled in its owner's colour, or an outline where one still fits. */
export function Paw({ color, size = 18, className }: { color?: string; size?: number; className?: string }): ReactElement {
  const ink = color ? { fill: color, stroke: 'color-mix(in oklab, currentColor 45%, transparent)', strokeWidth: 0.8 } : { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeDasharray: '2.4 1.6' };
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={cx('shrink-0 text-ink-3', className)} data-paw={color ? 'inked' : 'open'}>
      <g {...ink}>
        <path d="M12 11.2c3.4 0 6.2 2.9 6.2 5.9 0 2.4-1.8 3.7-3.7 3.7-1 0-1.6-.4-2.5-.4s-1.5.4-2.5.4c-1.9 0-3.7-1.3-3.7-3.7 0-3 2.8-5.9 6.2-5.9Z" />
        <ellipse cx="4.6" cy="10.4" rx="2.1" ry="2.8" transform="rotate(-24 4.6 10.4)" />
        <ellipse cx="9.2" cy="5.9" rx="2.2" ry="3" transform="rotate(-8 9.2 5.9)" />
        <ellipse cx="14.8" cy="5.9" rx="2.2" ry="3" transform="rotate(8 14.8 5.9)" />
        <ellipse cx="19.4" cy="10.4" rx="2.1" ry="2.8" transform="rotate(24 19.4 10.4)" />
      </g>
    </svg>
  );
}

const CREAM = 'color-mix(in oklab, var(--oh-surface) 88%, #f3dcae)';
/** Where the twelve slips lie: x, y, turn. */
const SLIPS: readonly (readonly [number, number, number])[] = [
  [52, 176, -14], [84, 182, 9], [118, 178, -5], [146, 172, 16], [60, 156, 22], [96, 160, -18],
  [132, 154, 6], [72, 136, -8], [108, 138, 24], [142, 134, -20], [88, 116, 12], [122, 114, -12],
];

/** A glass jar of folded slips with a cloth lid tied in kelp twine. */
export function JarArt({ mine, theirs, size = 200, rattling = false }: { mine: string; theirs: string; size?: number; rattling?: boolean }): ReactElement {
  const paper = (i: number): string => (i % 3 === 0 ? `color-mix(in oklab, ${mine} 62%, #fff3dc)` : i % 3 === 1 ? `color-mix(in oklab, ${theirs} 62%, #fff3dc)` : CREAM);
  return (
    <svg viewBox="0 0 200 220" width={size} height={size * 1.1} aria-hidden="true" className="overflow-visible">
      <ellipse cx="100" cy="209" rx="72" ry="7" fill="var(--oh-lip)" opacity="0.45" />
      <path d="M48 58c-14 8-20 20-20 36v92c0 12 8 20 20 20h104c12 0 20-8 20-20V94c0-16-6-28-20-36Z" fill="color-mix(in oklab, var(--oh-cove-soft) 62%, var(--oh-surface))" stroke="var(--oh-line-strong)" strokeWidth="3" strokeLinejoin="round" />
      <g className={rattling ? 'dates-slips' : undefined}>{SLIPS.map(([x, y, turn], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <rect x="-17" y="-9" width="34" height="18" rx="2.5" fill={paper(i)} stroke="color-mix(in oklab, var(--oh-ink) 34%, transparent)" strokeWidth="1.2" />
          <path d="M-17-1.5 0 3.5 17-1.5" fill="none" stroke="color-mix(in oklab, var(--oh-ink) 26%, transparent)" strokeWidth="1.2" />
        </g>
      ))}</g>
      <path d="M40 92c1-12 6-20 14-25" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="6" strokeLinecap="round" />
      <path d="M40 112v46" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="6" strokeLinecap="round" />
      <path d="M44 56c-8 8-13 13-17 22 9-3 15 2 22-4 7 6 14-2 22 3 8-5 14 3 23-1 8 4 15-3 23 1 8-4 14 3 22-1 7 5 14-1 23 2-4-9-10-14-17-22Z" fill="var(--oh-accent-soft)" stroke="var(--oh-line-strong)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M46 54c-5-22 20-37 54-37s59 15 54 37c-18 7-90 7-108 0Z" fill="var(--oh-accent-soft)" stroke="var(--oh-line-strong)" strokeWidth="2.5" strokeLinejoin="round" />
      {[[74, 34], [100, 28], [127, 35], [88, 44], [114, 44]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="3" fill="var(--oh-accent)" opacity="0.55" />)}
      <path d="M44 55c20 8 92 8 112 0" fill="none" stroke="var(--oh-adventure)" strokeWidth="5" strokeLinecap="round" />
      <path d="M132 60c10-8 20-5 17 2s-14 4-17-2c-2 9 4 19 11 20m-11-20c-7 7-7 15-3 21" fill="none" stroke="var(--oh-adventure)" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

/** Three card backs, fanned. */
export function CardFan({ size = 72 }: { size?: number }): ReactElement {
  return (
    <svg viewBox="0 0 96 84" width={size} height={size * 0.875} aria-hidden="true" className="overflow-visible">
      {([[-16, 'var(--oh-cove-soft)'], [0, 'var(--oh-warn-soft)'], [16, 'var(--oh-together-soft)']] as const).map(([turn, fill]) => (
        <g key={turn} transform={`rotate(${turn} 48 96)`}>
          <rect x="27" y="12" width="42" height="58" rx="7" fill={fill} stroke="var(--oh-line-strong)" strokeWidth="2.2" />
          <rect x="32" y="17" width="32" height="48" rx="4" fill="none" stroke="var(--oh-line-strong)" strokeOpacity="0.45" strokeWidth="1.4" strokeDasharray="3 3" />
          <path d="M39 43c3-5 6-5 9 0s6 5 9 0" fill="none" stroke="var(--oh-ink-2)" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

/** Two overlapping ink rings: a passport with something in it, or room for it. */
export function StampFan({ filled, size = 72 }: { filled: boolean; size?: number }): ReactElement {
  return (
    <svg viewBox="0 0 96 84" width={size} height={size * 0.875} aria-hidden="true" className="overflow-visible">
      <rect x="16" y="8" width="64" height="68" rx="8" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="2.2" />
      <path d="M48 8v68" stroke="var(--oh-line-strong)" strokeOpacity="0.5" strokeWidth="1.6" />
      {filled ? (
        <g fill="none" strokeWidth="2.6">
          <circle cx="36" cy="33" r="14" stroke="var(--oh-accent)" transform="rotate(-20 36 33)" strokeDasharray="22 3 30 4" />
          <circle cx="36" cy="33" r="9" stroke="var(--oh-accent)" strokeWidth="1.4" />
          <circle cx="62" cy="50" r="15" stroke="var(--oh-cove)" strokeDasharray="34 4 18 3" />
          <path d="m62 42 2.4 5.3 5.7.6-4.3 3.9 1.2 5.7-5-2.9-5 2.9 1.2-5.7-4.3-3.9 5.7-.6Z" fill="var(--oh-cove)" stroke="none" />
        </g>
      ) : (
        <circle cx="48" cy="42" r="17" fill="none" stroke="var(--oh-ink-3)" strokeWidth="2" strokeDasharray="4 5" />
      )}
    </svg>
  );
}

/** An open passport with nothing in it yet. */
export function BlankPassport({ size = 190 }: { size?: number }): ReactElement {
  return (
    <svg viewBox="0 0 220 140" width={size} height={size * 0.636} aria-hidden="true" className="text-ink-3">
      <path d="M110 24C86 10 48 10 20 18v100c28-8 66-8 90 6 24-14 62-14 90-6V18c-28-8-66-8-90 6Z" fill="var(--oh-surface)" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M110 24v100" stroke="currentColor" strokeWidth="2" />
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="5 6">
        <circle cx="64" cy="58" r="21" />
        <circle cx="156" cy="58" r="21" />
      </g>
      <path d="M44 96h40M50 105h28M136 96h40M142 105h28" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.6" />
    </svg>
  );
}

/** An open inkpad, for the otter that is ready when you are. */
export function Inkpad({ className }: { className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 60 36" width={54} height={32} aria-hidden="true" className={className}>
      <path d="M8 16 14 3h40l-6 13Z" fill="var(--oh-surface-2)" stroke="var(--oh-line-strong)" strokeWidth="2.2" strokeLinejoin="round" />
      <rect x="5" y="16" width="46" height="15" rx="4" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="2.2" />
      <rect x="11" y="20" width="34" height="7" rx="2.5" fill="var(--oh-accent)" />
    </svg>
  );
}
