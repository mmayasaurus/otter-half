// A shape per zone, so nothing about where a piece goes depends on colour (spec 9).
import type { Zone } from '../types';

const PATHS: Readonly<Record<Zone, string>> = {
  floor: 'M3 13h10M5 13V8h6v5',
  rug: 'M2.5 11.5h11l-2 -4h-7z',
  wall: 'M4 3.5h8v7H4zM8 1.5v2',
  hang: 'M3 2.5h10M8 2.5v4M5.5 9a2.5 2.5 0 0 1 5 0v2.5h-5z',
  water: 'M2 11q1.5 -2 3 0t3 0t3 0t3 0M5.5 7.5h5l-1 2h-3z',
  shelf: 'M2.5 12h11M4.5 12V9.5h2.5V12M9 12V7h2.5v5',
  rack: 'M2.5 3.5h11M5 3.5v8.5h6V3.5M5 9.5h6',
};

export function ZoneGlyph({ zone, size = 14 }: { zone: Zone; size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[zone]} />
    </svg>
  );
}
