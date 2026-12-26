// Who lives in a tide pool: twelve line drawings in a 36-unit box around (0, 0). Cream bodies with a dark outline, so
// they read on both kinds of pool. The boards look the same in both app themes, so the colours are fixed like theirs.
import type { ReactElement } from 'react';

export interface Inks { body: string; edge: string }

const CORAL = '#F58A6E';
const GOLD = '#F2C15F';
const LILAC = '#C3AEEC';
const KELP = '#86C79A';

/** `b` is the pale body, `e` the outline. At most five shapes each: on Classic they are 22 px wide. */
const ART: Record<number, (b: string, e: string) => ReactElement> = {
  // shore crab, one claw up
  1: (_b, e) => (
    <>
      <path d="M-9 9L-14 14M9 9L14 14M-11 4L-16 5M11 4L16 5M-10 1C-15 -2 -14 -7 -11 -8M10 1C15 -2 15 -6 12 -8" stroke={CORAL} strokeWidth={3.4} />
      <ellipse cy={5} rx={11.5} ry={8} fill={CORAL} />
      <path d="M12 -7C6 -8 5 -16 10 -17L12 -12L16 -17C20 -13 18 -7 12 -7Z" fill={CORAL} />
      <path d="M-4 2V3M4 2V3" stroke={e} strokeWidth={3.6} />
    </>
  ),
  // periwinkle
  2: (b, e) => (
    <>
      <path d="M-14 12C-17 1 -10 -12 3 -14C13 -13 17 -3 15 5C14 10 11 12 8 12Z" fill={GOLD} />
      <path d="M8 12C1 12 -4 7 -2 1C0 -4 8 -4 9 1C9 5 5 6 4 3" stroke={e} />
      <ellipse cx={11} cy={11} rx={5} ry={3.4} fill={b} />
    </>
  ),
  // sea star
  3: (_b, e) => (
    <>
      <path d="M0 -16L4.6 -5.5L16 -5L7 2.6L10.5 14L0 7.6L-10.5 14L-7 2.6L-16 -5L-4.6 -5.5Z" fill={CORAL} />
      <path d="M-3 -1V0M3 -1V0" stroke={e} strokeWidth={3.4} />
    </>
  ),
  // hermit crab, new house
  4: (b, e) => (
    <>
      <path d="M6 12L9 15M12 10L16 14M13 4L17 2" />
      <ellipse cx={9} cy={6} rx={6.5} ry={5.6} fill={CORAL} />
      <path d="M-15 12L-12 -6L-1 -15L8 -3L5 12Z" fill={b} />
      <path d="M-5 12V5H1V12M-7 -3H-1" />
      <path d="M10 3V4" stroke={e} strokeWidth={3.4} />
    </>
  ),
  // limpet, unmoved
  5: (b, e) => (
    <>
      <path d="M-16 11C-12 2 -6 -10 0 -10C6 -10 12 2 16 11Z" fill={b} />
      <path d="M0 -9V-1M-6 -2L-9 6M6 -2L9 6" strokeWidth={2} />
      <path d="M-4 5H-1M2 5H5" stroke={e} strokeWidth={2.8} />
    </>
  ),
  // shrimp, mostly eyebrows
  6: (_b, e) => (
    <>
      <path d="M11 -7C4 -13 -8 -11 -11 -2C-13 6 -8 13 0 13L6 17L8 9L2 8C-2 7 -3 3 0 1C4 -1 10 1 11 -7Z" fill={CORAL} />
      <path d="M-4 -10L-2 -2M-10 -3L-3 1M-9 8L-2 5M3 2V6M7 1V5" strokeWidth={2} />
      <path d="M3 -13C5 -18 10 -18 12 -14M10 -11C13 -15 17 -14 17 -10" stroke={GOLD} strokeWidth={4} />
      <path d="M5 -6V-5.6" stroke={e} strokeWidth={3.6} />
    </>
  ),
  // anemone
  7: (b) => (
    <>
      <path d="M-8 0C-15 -3 -15 -9 -12 -12M-4 -2C-7 -8 -6 -13 -4 -16M4 -2C7 -8 6 -13 4 -16M8 0C15 -3 15 -9 12 -12M0 -2V-12" stroke={LILAC} strokeWidth={5} />
      <path d="M-10 -1C-4 -4 4 -4 10 -1L12 14H-12Z" fill={b} />
      <path d="M-4 5C-2 8 2 8 4 5" />
    </>
  ),
  // small flat fish
  8: (_b, e) => (
    <>
      <path d="M10 1L16 -7V9Z" fill={GOLD} />
      <path d="M-16 2C-10 -12 6 -11 12 1C6 12 -9 13 -16 2Z" fill={GOLD} />
      <path d="M-9 -2V-1.6M-4 -4.4V-4M1 5H4M5 0H7" stroke={e} strokeWidth={3.2} />
    </>
  ),
  // tiny octopus in a teacup
  9: (b, e) => (
    <>
      <path d="M-9 3C-14 -14 14 -14 9 3Z" fill={LILAC} />
      <path d="M12 5C19 4 18 12 10 12" />
      <path d="M-13 1H13C13 11 8 15 0 15C-8 15 -13 11 -13 1Z" fill={b} />
      <path d="M-8 1C-10 5 -8 8 -6 7M5 1C4 6 7 7 8 5" stroke={LILAC} strokeWidth={4} />
      <path d="M-3.4 -4.6V-4M3.4 -4.6V-4" stroke={e} strokeWidth={3.4} />
    </>
  ),
  // message in a bottle
  10: (b) => (
    <g transform="rotate(38)">
      <path d="M-3.5 -17H3.5V-10C8 -8 9 -5 9 -2V13C9 16 7 17 5 17H-5C-7 17 -9 16 -9 13V-2C-9 -5 -8 -8 -3.5 -10Z" fill={KELP} />
      <path d="M-4.6 -1H4.6V12H-4.6Z" fill={b} strokeWidth={1.6} />
      <path d="M-2 4H2M-2 8H1" strokeWidth={1.6} />
      <path d="M0 -18V-14" stroke={GOLD} strokeWidth={6} strokeLinecap="butt" />
    </g>
  ),
  // seahorse with a scarf
  11: (_b, e) => (
    <>
      <path d="M-15 -8L-6 -10C-6 -14 -3 -16 -2 -18L1 -15L5 -17L6 -13L10 -12L8 -8C10 -4 14 -1 13 5C12 10 8 11 6 13C4 16 0 18 -4 16C-8 14 -7 9 -3 9C-1 9 0 11 -1 12C3 12 2 8 0 5C-3 1 -2 -2 -1 -4L-14 -4Z" fill={GOLD} />
      <path d="M13 0L17 3L13 7" fill={GOLD} />
      <path d="M-1 -2.6L9 -4M7 -3L6 5" stroke={CORAL} strokeWidth={5} />
      <path d="M0 -10V-9.6" stroke={e} strokeWidth={3.6} />
    </>
  ),
  // a pearl, winking
  12: (b, e) => (
    <>
      <circle r={13.5} fill={LILAC} />
      <path d="M-8 -5C-7 -8 -4 -10 -1 -10" stroke={b} strokeWidth={3.4} />
      <path d="M-5 -0.6V0M2.6 0H7" stroke={e} strokeWidth={3} />
      <path d="M-4 5.6C-2 8 2 8 4 5.6" strokeWidth={2.2} />
    </>
  ),
};

/** Nothing for resident 0 and for numbers a newer version may know. */
export function Resident({ who, inks }: { who: number; inks: Inks }): ReactElement | null {
  const art = ART[who];
  if (!art) return null;
  return (
    <g fill="none" stroke={inks.edge} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
      {art(inks.body, inks.edge)}
    </g>
  );
}
