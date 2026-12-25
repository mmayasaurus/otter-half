// The kit's own small drawings. All inline SVG, all driven by currentColor.
import type { ReactNode, SVGProps } from 'react';

interface GlyphProps {
  size?: number;
  className?: string;
}

function Svg({ size = 20, children, className, ...rest }: GlyphProps & SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={{ flex: 'none' }}
      {...rest}
    >
      {children}
    </svg>
  );
}

const PEBBLE = 'M12.4 3.2c5.4-.4 8.6 3.3 8.3 8.6-.3 5.5-3.5 9-8.9 9-5.3 0-8.6-3.2-8.5-8.5.1-5.4 3.7-8.7 9.1-9.1Z';

/** Under an adrift letter: three little crests. */
export function WaveUnder({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 7" className={className} aria-hidden="true" fill="none" stroke="var(--oh-accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1.5 4.8Q4.6 .4 8 4.6 11.6 .4 15.4 4.6 19 .4 22.5 4.6" />
    </svg>
  );
}

/** Under a gone letter: one dot. */
export function DotUnder({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 7" className={className} aria-hidden="true">
      <circle cx="12" cy="4" r="2.6" fill="var(--oh-ink-3)" />
    </svg>
  );
}

export const QuestionPebble = (p: GlyphProps) => (
  <Svg {...p}>
    <path d={PEBBLE} />
    <path d="M9.6 9.7c.2-3 5-2.9 4.9 0-.1 1.9-2.4 1.9-2.4 3.8" />
    <path d="M12.1 16.6v.1" strokeWidth="2.6" />
  </Svg>
);

export const NetGlyph = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="M3.5 6.5h17" />
    <path d="M4.5 6.5c.4 7.6 3 13 7.5 13s7.1-5.4 7.5-13" />
    <path d="M9 6.5 16.8 14M15 6.5 7.2 14M12 19.5v-3.5" strokeWidth="1.5" />
  </Svg>
);

export const ShortRuler = (p: GlyphProps) => (
  <Svg {...p}>
    <rect x="3.5" y="8.5" width="17" height="7.5" rx="2.2" transform="rotate(-8 12 12)" />
    <path d="M8 9.3l.3 2.6M12 8.7l.4 3.4M16 8.2l.3 2.6" strokeWidth="1.7" />
  </Svg>
);

export const CrossedPebble = (p: GlyphProps) => (
  <Svg {...p}>
    <path d={PEBBLE} />
    <path d="M7 17 17.2 7" />
  </Svg>
);

/** Deep find: a droplet with a ring spreading from it. */
export const DropletRing = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="M12 2.8c2.7 3.3 4.5 5.7 4.5 8.2a4.5 4.5 0 0 1-9 0c0-2.5 1.8-4.9 4.5-8.2Z" fill="currentColor" fillOpacity="0.25" />
    <path d="M6.3 16.6c-1.9.5-3 1.2-3 2 0 1.5 3.9 2.7 8.7 2.7s8.7-1.2 8.7-2.7c0-.8-1.1-1.5-3-2" />
  </Svg>
);

export const Sparkle = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="M11 4c.8 4.3 2.5 6 6.8 6.9-4.3.8-6 2.5-6.8 6.9-.8-4.4-2.5-6.1-6.8-6.9C8.5 10 10.2 8.3 11 4Z" fill="currentColor" fillOpacity="0.25" />
    <path d="M18.5 16.5v4M16.5 18.5h4" />
  </Svg>
);

export const PawBump = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="M2.5 15.5c2.7-.2 4-1.2 5-3 .8-1.5 3.6-1.4 3.8.6.2 2.3-2.5 5.4-6.3 5.6" />
    <path d="M21.5 15.5c-2.7-.2-4-1.2-5-3-.8-1.5-3.6-1.4-3.8.6-.2 2.3 2.5 5.4 6.3 5.6" />
    <path d="M12 4v3M7.5 5.5l1.3 2M16.5 5.5l-1.3 2" />
  </Svg>
);

export const FlagGlyph = (p: GlyphProps) => (
  <Svg strokeWidth="2.6" {...p}>
    <path d="M6 21V4" />
    <path d="M6 4.5c4-2 7 2 12 0v8c-5 2-8-2-12 0" fill="currentColor" />
  </Svg>
);

export const Hourglass = (p: GlyphProps) => (
  <Svg {...p}>
    <path d="M6.5 3h11M6.5 21h11" />
    <path d="M7.5 3c0 4.5 3.7 6 4.5 9-.8 3-4.5 4.5-4.5 9M16.5 3c0 4.5-3.7 6-4.5 9 .8 3 4.5 4.5 4.5 9" />
    <path d="M9.8 19.8c.5-1.6 1.5-2.5 2.2-3.3.7.8 1.7 1.7 2.2 3.3Z" fill="currentColor" />
  </Svg>
);

export const PauseGlyph = (p: GlyphProps) => (
  <Svg strokeWidth="3.2" {...p}>
    <path d="M8.5 6v12M15.5 6v12" />
  </Svg>
);

/** An otter on its back, feet up, not looking at any clock. */
export function FloatingOtter({ className }: { className?: string }) {
  return (
    <svg width="46" height="24" viewBox="0 0 46 24" aria-hidden="true" className={className} style={{ flex: 'none' }}>
      <path d="M1.5 18.5c3-2.4 5.7-2.4 8.5 0s5.7 2.4 8.5 0 5.7-2.4 8.5 0 5.7 2.4 8.5 0 5.7-2.4 9 0" fill="none" stroke="var(--oh-primary)" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
      <path d="M6.5 13.5c0-3.7 2.6-6 5.8-6 2.6 0 4 1.5 6.7 1.9 5.5.8 12-.2 15.6 1.6 1.7.9 3.9.4 5.4-.8.5 3.4-2.7 5.8-6.8 5.8H13c-3.9 0-6.5-.3-6.5-2.5Z" fill="currentColor" />
      <circle cx="9.3" cy="7.8" r="1.7" fill="currentColor" />
      <path d="M32.5 11.5l.8-4.5M35.2 11.7l2-3.8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M17.5 10.5c1.5-2.2 3.5-2.6 5.3-1.3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M10.8 11.3c.6.7 1.5.7 2.1 0" fill="none" stroke="var(--oh-surface)" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/** "Found by both": two linked rings in the two member colours, one solid, one dashed. */
export function TwinRings({ a, b, size = 20 }: { a: string; b: string; size?: number }) {
  return (
    <svg width={size} height={size * 0.7} viewBox="0 0 20 14" aria-hidden="true" fill="none" strokeWidth="2.4" style={{ flex: 'none' }}>
      <circle cx="7" cy="7" r="5.2" stroke={a} />
      <circle cx="13" cy="7" r="5.2" stroke={b} strokeDasharray="3 2.2" />
    </svg>
  );
}
