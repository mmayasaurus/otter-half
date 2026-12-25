// A win made solid: a minnow, dolphin or whale on a plinth in one of six materials. All drawn here.
import type { ReactElement } from 'react';
import type { WinSize } from './types';

/** plinth, its shaded side, and the figurine */
const MATERIALS: readonly [string, string][] = [
  ['var(--oh-shell-soft)', 'var(--oh-shell)'],
  ['var(--oh-pearl-soft)', 'var(--oh-pearl)'],
  ['var(--oh-cove-soft)', 'var(--oh-cove)'],
  ['var(--oh-accent-soft)', 'var(--oh-accent)'],
  ['var(--oh-good-soft)', 'var(--oh-good)'],
  ['var(--oh-together-soft)', 'var(--oh-together)'],
];

function Figurine({ size, light, deep }: { size: WinSize; light: string; deep: string }): ReactElement {
  const body = { fill: deep };
  const belly = { fill: light };
  const eye = { fill: 'var(--oh-surface)' };
  if (size === 'minnow') {
    return (
      <g transform="translate(24 40) rotate(-14 26 12)">
        <path {...body} d="M2 13C10 2 28 1 38 12l11-8c2 6 2 12 0 18l-11-7C28 25 10 24 2 13Z" />
        <path {...belly} d="M8 15c8 6 18 6 26 0-6 2-18 2-26 0Z" />
        <path {...body} d="M18 5c3-5 8-6 12-5-2 3-3 6-4 8Z" />
        <circle {...eye} cx="11" cy="10" r="1.800" />
      </g>
    );
  }
  if (size === 'dolphin') {
    return (
      <g transform="translate(14 14)">
        <path {...body} d="M4 42C8 20 26 6 46 10c10 2 17 8 20 14 3 2 6 3 8 6-4 2-9 2-13 0-8 0-14 2-20 7-8 7-12 13-13 20l9 6c-7 3-15 2-20-2-3-1-7 1-10 3 0-7 2-11 5-13 0-3-6-3-8-9Z" />
        <path {...body} d="M34 10c1-7 6-11 13-11-3 4-3 8-2 12Z" />
        <path {...belly} d="M66 27c-14-3-28 2-38 16 8-6 20-13 38-16Z" />
        <circle {...eye} cx="57" cy="20" r="2.200" />
      </g>
    );
  }
  return (
    <g transform="translate(6 18)">
      <path {...body} d="M4 34C4 14 22 4 44 6c18 2 28 12 28 24 5-1 7-5 6-11-4-1-8-4-9-8 5-1 9 1 12 4 2-4 6-7 11-7 0 5-3 9-7 11 1 16-7 29-25 34-24 6-56 3-56-19Z" />
      <path {...belly} d="M6 38c14 8 34 8 50 2-4 11-18 15-30 13C14 52 7 46 6 38Z" />
      <path d="M30 4c-1-6-5-8-9-8M30 4c1-6 5-8 9-8" fill="none" stroke={deep} strokeWidth="3" strokeLinecap="round" />
      <circle {...eye} cx="17" cy="29" r="2.600" />
    </g>
  );
}

export function Trophy({ size, variant, px = 84 }: { size: WinSize; variant: number; px?: number }): ReactElement {
  const [light, deep] = MATERIALS[((variant % 6) + 6) % 6];
  return (
    <svg aria-hidden="true" viewBox="0 0 100 112" width={px} height={px * 1.12}>
      <ellipse cx="50" cy="106" rx="38" ry="5" fill="var(--oh-ink)" opacity="0.1" />
      <Figurine size={size} light={light} deep={deep} />
      <path d="M26 84h48l6 20H20Z" fill={light} stroke={deep} strokeWidth="2" strokeLinejoin="round" />
      <rect x="22" y="78" width="56" height="8" rx="4" fill={deep} />
      <path d="M42 94h16" stroke={deep} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}
