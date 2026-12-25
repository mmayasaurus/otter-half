// Things drawn on the water by this module: a float ring with a flag, the Pearl half on its plank, the lee.
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { bibPath } from '@/kits/pet-otter-kit';
import './cove-scene.css';

const INK = '#2B2320';
const CORK = '#D9A86C';
const CORK_SHADE = '#B07F48';
const ROPE = '#F2E3C4';

/** A cork ring that keeps someone's place. The flag wears the member's colour and their otter's bib mark. */
export function Ring({ size, color, seed, flag = true }: { size: number; color: string; seed?: string; flag?: boolean }): ReactNode {
  const reduced = useReducedMotion();
  return (
    <svg className={cx('block', !reduced && 'pc-bob')} width={size} height={size} viewBox="-48 -72 96 96" aria-hidden="true" focusable="false">
      <ellipse cx={0} cy={7} rx={41} ry={14} fill="#EAFBF6" opacity={0.28} />
      <path d="M-34 0A34 15 0 1 0 34 0A34 15 0 1 0-34 0ZM-20-1A20 7.4 0 1 1 20-1A20 7.4 0 1 1-20-1Z" fillRule="evenodd" fill={CORK} stroke={INK} strokeWidth={2} />
      <path d="M-33.6 2.4A34 15 0 0 0 33.6 2.4L33 6A34 15 0 0 1-33 6Z" fill={CORK_SHADE} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
      <path d="M-27-7.5-17-4M27-7.5 17-4M-22 11-14 5M22 11 14 5" stroke={INK} strokeWidth={6.6} strokeLinecap="round" />
      <path d="M-27-7.5-17-4M27-7.5 17-4M-22 11-14 5M22 11 14 5" stroke={ROPE} strokeWidth={4.2} strokeLinecap="round" />
      {flag && (
        <g transform="translate(0 -9)">
          <path d="M0 0V-52" stroke={INK} strokeWidth={4.6} strokeLinecap="round" />
          <path d="M0 0V-52" stroke={CORK} strokeWidth={2.4} strokeLinecap="round" />
          <g className={reduced ? undefined : 'pc-flag'}>
            <path d="M1-51Q18-55 37-50L31-39 37-27Q18-31 1-27Z" fill={color} stroke={INK} strokeWidth={1.7} strokeLinejoin="round" />
            {seed !== undefined && <path transform="translate(5 -47) scale(.64)" d={bibPath(seed)} fill={ROPE} stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />}
          </g>
        </g>
      )}
    </svg>
  );
}

/** One half of a Pearl, or the whole one for the moment both halves meet. */
export function PearlArt({ size = 44, whole = false }: { size?: number; whole?: boolean }): ReactNode {
  const reduced = useReducedMotion();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path d="M3 33q21-5 42 0l-2 7q-19 4-38 0Z" fill={CORK} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M10 36.5q8-1.4 14-1M29 38q6-.2 10-1" stroke={CORK_SHADE} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <g className={reduced ? undefined : whole ? 'pc-join' : 'pc-glow'}>
        <path d="M12 21a12 12 0 0 0 12 12V9a12 12 0 0 0-12 12Z" fill="#F3EDFB" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
        <path d="M16 18q1.4-4 5-5.6" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" fill="none" />
        {whole
          ? <path className={reduced ? undefined : 'pc-half-in'} d="M36 21a12 12 0 0 1-12 12V9a12 12 0 0 1 12 12Z" fill="#E3D6F7" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
          : <path d="M26 9.2a12 12 0 0 1 0 23.6" fill="none" stroke="#F3EDFB" strokeWidth={1.8} strokeLinecap="round" strokeDasharray="1 4.4" />}
      </g>
    </svg>
  );
}

/** Two leaning fronds that make a quiet corner. */
export function LeanTo({ size }: { size: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false" className="block">
      <path d="M8 92C10 50 22 22 60 12" fill="none" stroke="#3F6B3E" strokeWidth={5} strokeLinecap="round" />
      <path d="M4 94C2 58 8 30 34 8" fill="none" stroke="#54864A" strokeWidth={4} strokeLinecap="round" />
      {[[13, 66, -30], [17, 48, -20], [26, 33, -4], [39, 21, 12], [54, 13, 24], [5, 58, -60], [11, 36, -48], [23, 18, -30]].map(([x, y, r]) => (
        <path key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${r})`} d="M0 0Q12-7 25 1 12 7 0 0Z" fill="#6FA35B" stroke="#355B35" strokeWidth={1.2} />
      ))}
    </svg>
  );
}
