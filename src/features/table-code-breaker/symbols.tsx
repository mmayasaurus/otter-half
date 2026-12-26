// The sea things and the limpet (spec 6.1). Original line art: distinct outlines first, colour second.
import { createContext, use, type ReactElement } from 'react';
import { cx } from '@/core/ui';
import { SYMBOLS } from './content';

/** "Letters on the sea things": a comfort setting, read where the tiles are drawn. */
export const Letters = createContext(false);

/** `ink` fills the thing, `cut` draws into it in the colour of the tile, `glass` is the tile itself. Whole class names, for Tailwind. */
const LOOKS = [
  { glass: 'fill-accent-soft stroke-accent', ink: 'fill-accent stroke-accent', cut: 'fill-accent-soft stroke-accent-soft', word: 'fill-accent' },
  { glass: 'fill-cove-soft stroke-cove', ink: 'fill-cove stroke-cove', cut: 'fill-cove-soft stroke-cove-soft', word: 'fill-cove' },
  { glass: 'fill-pearl-soft stroke-pearl', ink: 'fill-pearl stroke-pearl', cut: 'fill-pearl-soft stroke-pearl-soft', word: 'fill-pearl' },
  { glass: 'fill-good-soft stroke-good', ink: 'fill-good stroke-good', cut: 'fill-good-soft stroke-good-soft', word: 'fill-good' },
  { glass: 'fill-shell-soft stroke-shell', ink: 'fill-shell stroke-shell', cut: 'fill-shell-soft stroke-shell-soft', word: 'fill-shell' },
  { glass: 'fill-together-soft stroke-together', ink: 'fill-together stroke-together', cut: 'fill-together-soft stroke-together-soft', word: 'fill-together' },
] as const;

type Look = (typeof LOOKS)[number];

const DRAW: readonly ((k: Look) => ReactElement)[] = [
  // crab: a wide body under two raised claws
  (k) => (
    <>
      <g className={k.ink} fill="none" strokeWidth="2.6" strokeLinecap="round">
        <path d="M12 23 8 16M28 23l4-7" fill="none" />
        <path d="M11 29l-4 3M14 31l-2 4M29 29l4 3M26 31l2 4" fill="none" strokeWidth="2.2" />
      </g>
      <ellipse cx="20" cy="25" rx="10.5" ry="7" className={k.ink} strokeWidth="0" />
      <path d="M8.6 17.6A5.2 5.2 0 1 1 13 9.4L9.6 12.2l4 1.3a5.2 5.2 0 0 1-5 4.1ZM31.4 17.6A5.2 5.2 0 1 0 27 9.4l3.4 2.8-4 1.3a5.2 5.2 0 0 0 5 4.1Z" className={k.ink} strokeWidth="0" />
      <g className={k.cut} strokeWidth="0"><circle cx="16.4" cy="23" r="1.7" /><circle cx="23.6" cy="23" r="1.7" /></g>
    </>
  ),
  // fish: a sideways lens with a tail
  (k) => (
    <>
      <path d="M5 20C9 11.5 20 9.5 27 18.2L35 11.5c-1.7 5.5-1.7 11.5 0 17L27 21.8C20 30.5 9 28.5 5 20Z" className={k.ink} strokeWidth="1" strokeLinejoin="round" />
      <circle cx="12.5" cy="18" r="1.9" className={k.cut} strokeWidth="0" />
      <path d="M19 15.5q3 4.5 0 9" className={k.cut} style={{ fill: 'none' }} strokeWidth="1.9" strokeLinecap="round" />
    </>
  ),
  // jelly: a dome with three trailing threads
  (k) => (
    <>
      <path d="M8 21C8 12 13 6.5 20 6.5S32 12 32 21c-2 1.8-4 1.8-6 0-2 1.8-4 1.8-6 0-2 1.8-4 1.8-6 0-2 1.8-4 1.8-6 0Z" className={k.ink} strokeWidth="1" strokeLinejoin="round" />
      <path d="M13 25c-2.5 3 2 5-.5 9M20 25c-2.5 3.5 2.5 5.5 0 10M27 25c2.5 3-2 5 .5 9" className={k.ink} style={{ fill: 'none' }} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M13 16c.5-2.8 2-4.5 4.2-5.2" className={k.cut} style={{ fill: 'none' }} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  // kelp: one upright wavy frond
  (k) => (
    <>
      <path d="M20 35C15 29 25 25 20 19S24 10 20.5 5" className={k.ink} style={{ fill: 'none' }} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M19 31C12 32 8 29 7 24c6-.5 10 1.5 12 7ZM21.5 26c6.5.5 10.5-2.5 11.5-8-6 0-10.5 2.5-11.5 8ZM19.5 19c-6 0-9-3-9.5-8 5.5.5 9 3 9.5 8ZM21.5 14c5 0 7.5-3 8-7.5-4.5.5-7.5 3-8 7.5Z" className={k.ink} strokeWidth="0" />
    </>
  ),
  // scallop: a fan with ribs
  (k) => (
    <>
      <path d="M17 32 6.5 19.5C5 15 8 12 11 12c.5-3.5 5-5 7-2.8C19 7.5 21 7.5 22 9.2 24 7 28.5 8.5 29 12c3 0 6 3 4.5 7.5L23 32Z" className={k.ink} strokeWidth="1" strokeLinejoin="round" />
      <path d="M14 30.5h12l2 4H12Z" className={k.ink} strokeWidth="1" strokeLinejoin="round" />
      <path d="M18 29 12 17M20 29V14M22 29l6-12" className={k.cut} style={{ fill: 'none' }} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  // whelk: a tilted spiral cone
  (k) => (
    <g transform="rotate(38 20 20)">
      <path d="M20 2.5C23 8 29.5 15 29.5 23.5 29.5 30 26 33.5 21.5 34.5L18 39.5l-1.2-5C12.5 33 10.5 29 10.5 23.5 10.5 15 17 8 20 2.5Z" className={k.ink} strokeWidth="1" strokeLinejoin="round" />
      <path d="M16.5 10.5q4 3 7.5.5M13 17q7 5 14 .5M11.5 24.5q9 5.5 17 0" className={k.cut} style={{ fill: 'none' }} strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
];

/** One sea thing on its sea-glass tile. Decorative: whoever draws it says the name. */
export function SeaThing({ sym, size, className, quiet = false }: { sym: number; size?: number | string; className?: string; quiet?: boolean }): ReactElement | null {
  const letters = use(Letters);
  const look = LOOKS[sym];
  if (!look) return null;
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={cx('block shrink-0', className)} aria-hidden="true" {...(quiet ? {} : { 'data-sym': sym })}>
      <rect x="1.2" y="1.2" width="37.6" height="37.6" rx="10" className={look.glass} strokeWidth="2" />
      <g transform={letters ? 'translate(5.5 6.5) scale(.8)' : 'translate(2.6 2.6) scale(.87)'}>{DRAW[sym]!(look)}</g>
      {letters && (
        <text x="5" y="14.5" fontSize="13" fontWeight="900" className={cx(look.word, 'font-body')}>{SYMBOLS[sym]!.letter}</text>
      )}
    </svg>
  );
}

/** A ribbed cone seen from the front. It never looks like any of the things under it, and says nothing about them. */
export function Limpet({ size, className }: { size?: number | string; className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={cx('block shrink-0', className)} aria-hidden="true">
      <path d="M3 32.5C6 20 12 10.5 17 7q3-1.8 6 0c5 3.5 11 13 14 25.5q-2.5 3.5-5.5 1.5-3 3-6 .5-2.8 2.5-5.5 0-2.7 2.5-5.5 0-3 2.5-6-.5-3 2-5.5-1.5Z" className="fill-surface-2 stroke-line-strong" strokeWidth="2" strokeLinejoin="round" />
      <path d="M18 11C14 17 11 24 9.5 32M19.4 11.5C17.5 18 16 25 15.3 33M20.6 11.5C22.5 18 24 25 24.7 33M22 11c4 6 7 13 8.5 21" className="fill-none stroke-line-strong" strokeWidth="1.5" strokeLinecap="round" opacity=".75" />
      <ellipse cx="20" cy="9.5" rx="3.2" ry="1.8" className="fill-line-strong" opacity=".6" />
    </svg>
  );
}
