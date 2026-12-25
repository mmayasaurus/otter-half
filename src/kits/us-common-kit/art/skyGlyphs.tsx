// The eight sky glyphs (spec 6.2): 24 × 24, the stickers' stroke language at a finer weight.
import type { ReactElement } from 'react';
import '../ui/kit.css';
import { SKY_KINDS } from '../content/sky';
import type { SkyKind } from '../types';

const GLYPHS: Record<SkyKind, ReactElement> = {
  sunny: (
    <>
      <circle className="gold" cx="12" cy="12" r="4.6" />
      <path d="M12 2.400v2M12 19.600v2M2.4 12h2M19.6 12h2M5.2 5.200l1.4 1.400M17.4 17.400l1.4 1.400M18.8 5.200l-1.4 1.400M6.6 17.400l-1.4 1.4" />
    </>
  ),
  breezy: (
    <>
      <path d="M2.5 9h11.200a2.7 2.7 0 1 0-2.5-3.700M2.5 13h16.300a2.5 2.5 0 1 1-2.3 3.500M2.5 17h8.700a2.2 2.2 0 1 1-2 3.1" />
      <path className="kelp" d="M17 8.800q1-4 5-4q0 4.2-5 4z" />
    </>
  ),
  cloudy: (
    <>
      <circle className="gold" cx="16.5" cy="7.5" r="3.4" />
      <path className="cloud" d="M7 19a4 4 0 0 1-.4-8a5.2 5.2 0 0 1 10-1.200a4.6 4.6 0 0 1 .6 9.200z" />
    </>
  ),
  foggy: (
    <>
      <path className="cloud" d="M7 12.500a3.6 3.6 0 0 1 0-7.200a5 5 0 0 1 9.4-1.200a4.2 4.2 0 0 1 .6 8.400z" />
      <path d="M3 16h12M18 16h3M5.5 19.500h3M11.5 19.500h8" />
    </>
  ),
  drizzly: (
    <>
      <path className="cloud" d="M7 14a3.8 3.8 0 0 1-.4-7.600a5.2 5.2 0 0 1 10-1.200a4.4 4.4 0 0 1 .6 8.800z" />
      <path className="sea" d="M8 17q-1.6 2.4 0 3.400q1.6-1 0-3.400zM16 17q-1.6 2.4 0 3.400q1.6-1 0-3.400zM12 18.400q-1.6 2.4 0 3.400q1.6-1 0-3.400z" />
    </>
  ),
  stormy: (
    <>
      <path className="pearl" d="M7 14a3.8 3.8 0 0 1-.4-7.600a5.2 5.2 0 0 1 10-1.200a4.4 4.4 0 0 1 .6 8.800z" />
      <path className="gold" d="M12.8 11.500l-4 5.500h3l-1 5l5-6.500h-3l1.6-4z" />
    </>
  ),
  starry: (
    <>
      <path className="pearl" d="M14.5 3.200a8.8 8.8 0 1 0 6.3 12.600a7.2 7.2 0 0 1-6.3-12.600z" />
      <path className="gold" d="M19.5 3.500l.9 2.100l2.1.9l-2.1.9l-.9 2.100l-.9-2.100l-2.1-.9l2.1-.9z" />
    </>
  ),
  glowing: (
    <>
      <path className="blush" d="M12 18.500C6 14.2 4.8 11.4 5.8 8.900C7 6.2 10.3 6.3 12 9.200C13.7 6.3 17 6.2 18.2 8.900C19.2 11.4 18 14.2 12 18.500z" />
      <path d="M12 1.800v1.800M4.2 3.600l1.2 1.300M19.8 3.600l-1.2 1.300M1.6 11.500h1.200M21.2 11.500h1.200M5 19.500l1-1M19 19.500l-1-1M12 21.500v.8" />
    </>
  ),
};

/** One sky, named for screen readers. An unknown kind draws a cloud. */
export function SkyGlyph({ kind, size = 24 }: { kind: SkyKind; size?: number }): ReactElement {
  return (
    <svg className="uck-art" data-fine="true" viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={SKY_KINDS[kind]?.label ?? 'Sky'}>
      {GLYPHS[kind] ?? GLYPHS.cloudy}
    </svg>
  );
}
