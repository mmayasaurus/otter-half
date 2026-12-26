// Small line art of the kit's own. Everything is decorative (aria-hidden); the word always stands beside it.
import type { JSX, ReactNode } from 'react';
import type { Signal, Speed } from '@/kits/rpg-engine';

interface GlyphProps { size?: number; className?: string }
function Svg({ size = 20, className, box = 24, children }: GlyphProps & { box?: number; children: ReactNode }): JSX.Element {
  return (
    <svg
      width={size} height={size} viewBox={`0 0 ${box} ${box}`} className={className} aria-hidden="true" focusable="false"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}
    >
      {children}
    </svg>
  );
}
/** Art keeps its size beside long words: rpg-art's pictures are flex children that would otherwise shrink to a dot. */
export const Keep = ({ children }: { children: ReactNode }): JSX.Element => <span className="flex flex-none">{children}</span>;
const SOLID = { fill: 'currentColor', stroke: 'none' } as const;

const PAW = (
  <g {...SOLID}>
    <path d="M12 12.2c2.7 0 5 2.2 5 4.5 0 1.9-1.4 2.7-2.9 2.3-1.4-.4-2.8-.4-4.2 0-1.5.4-2.9-.4-2.9-2.3 0-2.3 2.3-4.5 5-4.5z" />
    <ellipse cx="6.3" cy="11.2" rx="1.8" ry="2.3" transform="rotate(-24 6.3 11.2)" />
    <ellipse cx="17.7" cy="11.2" rx="1.8" ry="2.3" transform="rotate(24 17.7 11.2)" />
    <ellipse cx="9.7" cy="7.3" rx="1.9" ry="2.5" transform="rotate(-8 9.7 7.3)" />
    <ellipse cx="14.3" cy="7.3" rx="1.9" ry="2.5" transform="rotate(8 14.3 7.3)" />
  </g>
);
export const PawGlyph = (p: GlyphProps): JSX.Element => <Svg {...p}>{PAW}</Svg>;
/** The other paw: an outline, so it differs without colour. */
export const OtherPawGlyph = (p: GlyphProps): JSX.Element => (
  <Svg {...p}>
    <path d="M12 12.5c2.5 0 4.6 2 4.6 4 0 1.7-1.2 2.3-2.5 2-1.4-.4-2.8-.4-4.2 0-1.3.3-2.5-.3-2.5-2 0-2 2.1-4 4.6-4z" strokeWidth="1.7" />
    <g strokeWidth="1.7">
      <circle cx="6" cy="11" r="1.5" /><circle cx="18" cy="11" r="1.5" /><circle cx="9.6" cy="7" r="1.6" /><circle cx="14.4" cy="7" r="1.6" />
    </g>
  </Svg>
);
export const TwoPawsGlyph = (p: GlyphProps): JSX.Element => (
  <Svg {...p}>
    <g transform="translate(-2.5 3) scale(.72)">{PAW}</g>
    <g transform="translate(9 -1) scale(.72)">{PAW}</g>
  </Svg>
);
export const StepsGlyph = (p: GlyphProps): JSX.Element => (
  <Svg {...p}>
    <g {...SOLID}>
      <path d="M8 3c2 0 3.2 2 3.2 4.5 0 1.8-.6 3-.9 4.1H6C5.6 10.3 4.8 9 4.8 7.2 4.8 4.7 6 3 8 3z" /><path d="M6 13h4.2c.2 1.9-.6 3.1-2 3.1S5.9 15 6 13z" />
      <path d="M16.2 8c1.9 0 3 1.8 3 4 0 1.8-.8 3-1.1 4.3h-4.2c-.3-1.2-.9-2.3-.9-4 0-2.4 1.2-4.3 3.2-4.3z" /><path d="M14 17.7h4.1c.1 1.9-.8 3-2.1 3s-2.2-1.1-2-3z" />
    </g>
  </Svg>
);

export const SPEED_GLYPH: Record<Speed, (p: GlyphProps) => JSX.Element> = {
  swift: (p) => <Svg {...p}><path d="M5 5.5 11 12l-6 6.5M13 5.5 19 12l-6 6.5" strokeWidth="2.6" /></Svg>,
  steady: (p) => <Svg {...p}><path d="M5 12h14" strokeWidth="4.5" /></Svg>,
  slow: (p) => <Svg {...p}><circle cx="12" cy="5" r="2.2" /><path d="M12 7.5V20M8 11h8M4.5 14c.4 3.6 3.6 6 7.5 6s7.1-2.4 7.5-6" strokeWidth="2.3" /></Svg>,
};
export const SIGNAL_GLYPH: Record<Signal, (p: GlyphProps) => JSX.Element> = {
  // a tag being pinned on
  'setting-up': (p) => <Svg {...p}><path d="M4 11.5V5.5A1.5 1.5 0 0 1 5.5 4h6L20 12.5 12.5 20z" /><circle cx="8.3" cy="8.3" r="1.3" fill="currentColor" /></Svg>,
  // an umbrella
  'cover-me': (p) => <Svg {...p}><path d="M3 13a9 9 0 0 1 18 0c-1.5-1.5-4.5-1.5-6 0-1.5-1.5-4.5-1.5-6 0-1.5-1.5-4.5-1.5-6 0zM12 4V2.8M12 13v5.5a2 2 0 0 0 4 0" /></Svg>,
  // a big wave
  'going-big': (p) => <Svg {...p}><path d="M2.5 19c5 0 5.5-3 6-7 .5-4.5 4-7.5 8-7 3 .4 4.5 3 4 5-.8-1.5-3-2-4.5-.5-2 2-.5 6.5 5.5 7M2.5 21.5h19" /></Svg>,
  // two speech bubbles
  'your-call': (p) => <Svg {...p}><path d="M4 5h10v7H8.5L5.5 15v-3H4zM17 9.5h3.5v7H19V20l-3.5-3.5H11" /></Svg>,
  // a loosened knot
  untying: (p) => <Svg {...p}><path d="M2.5 15.5c5 0 7-1.5 7-5 0-2.5-1.3-4-3-4s-3 1.5-3 3.3c0 4 6 5.7 9.5 5.7 4 0 7.5-1.7 7.5-5.4 0-2-1.2-3.6-3-3.6s-3 1.5-3 4c0 3.5 2 5 7 5" /></Svg>,
  // a jar filling up
  'saving-up': (p) => <Svg {...p}><path d="M7 4h10M8 4v2.5C6 7.5 5.5 9 5.5 11v7A2.5 2.5 0 0 0 8 20.5h8a2.5 2.5 0 0 0 2.5-2.5v-7c0-2-.5-3.5-2.5-4.5V4" /><path d="M6 14c2-1.3 4 1.3 6 0s4 1.3 6 0" /></Svg>,
};

export const HourglassGlyph = (p: GlyphProps): JSX.Element => (
  <Svg {...p}><path d="M6 3h12M6 21h12M7.5 3c0 4.5 3 6 4.5 9-1.5 3-4.5 4.5-4.5 9M16.5 3c0 4.5-3 6-4.5 9 1.5 3 4.5 4.5 4.5 9" /></Svg>
);
export const LockGlyph = (p: GlyphProps): JSX.Element => <Svg {...p}><rect x="5" y="11" width="14" height="9.5" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Svg>;
export const CheckGlyph = (p: GlyphProps): JSX.Element => <Svg {...p}><path d="M5 12.5 10 17.5 19.5 7" strokeWidth="3.2" /></Svg>;
export const SparkGlyph = (p: GlyphProps): JSX.Element => <Svg {...p}><path {...SOLID} d="M12 2.5c.9 5.3 3.2 8 9 9.5-5.8 1.5-8.1 4.2-9 9.5-.9-5.3-3.2-8-9-9.5 5.8-1.5 8.1-4.2 9-9.5z" /></Svg>;
export const TwinGlyph = (p: GlyphProps): JSX.Element => <Svg {...p}><circle cx="9" cy="12" r="5.5" /><circle cx="15" cy="12" r="5.5" /></Svg>;
export const ArrowGlyph = ({ dir, ...p }: GlyphProps & { dir: 'up' | 'down' | 'right' | 'same' | 'swap' }): JSX.Element => (
  <Svg {...p}>
    <path
      strokeWidth="2.8"
      d={{ up: 'M12 20V5M5.5 11 12 4.5l6.5 6.5', down: 'M12 4v15M5.5 13l6.5 6.5 6.5-6.5', right: 'M4 12h15M13 5.5l6.5 6.5-6.5 6.5', same: 'M5 9h14M5 15h14', swap: 'M4 8.5h14l-4-4M20 15.5H6l4 4' }[dir]}
    />
  </Svg>
);
export const DropGlyph = (p: GlyphProps): JSX.Element => <Svg {...p}><path d="M5 9.5 12 16l7-6.5" strokeWidth="3.2" /></Svg>;
export const BiscuitGlyph = (p: GlyphProps): JSX.Element => (
  <Svg {...p}>
    <path d="M20 12.5A8 8 0 1 1 11.5 4c0 2 1.2 3 2.8 2.8-.2 2 1 3 2.7 2.7.2 1.8 1.4 3 3 3z" />
    <g {...SOLID}><circle cx="9" cy="10" r="1.2" /><circle cx="8.5" cy="15" r="1.2" /><circle cx="13" cy="13.5" r="1.2" /><circle cx="13.5" cy="17.5" r="1" /></g>
  </Svg>
);
/** What a settled Loose End ties itself into. */
export const BowGlyph = ({ size = 26 }: { size?: number }): JSX.Element => (
  <svg width={size} height={(size * 18) / 26} viewBox="0 0 26 18" aria-hidden="true" fill="none" stroke="var(--oh-accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <path d="M13 8C9 1 2 1 2 6s7 6 11 2zM13 8c4-7 11-7 11-2s-7 6-11 2z" fill="var(--oh-accent-soft)" />
    <path d="M12 9.5 8 16.5M14 9.5l4 7" /><circle cx="13" cy="8" r="2.1" fill="var(--oh-accent)" />
  </svg>
);

/** The built-in stand-in for FrayMascot: a rope end with two dot eyes and one strand out of place. */
export function RopeEnd({ size = 24, className }: GlyphProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" style={{ flex: 'none' }}>
      <g stroke="var(--oh-line-strong)" strokeWidth="1.4" strokeLinecap="round" fill="none">
        <path d="M8 8 6 3M10.5 7.5 10 1.8M13.5 7.5 14.3 2" /><path d="M16 8.2c1.5-1.5 2-3.2 4.3-3" />
      </g>
      <path d="M6.5 8.5C6.5 7 9 6.5 12 6.5s5.5.5 5.5 2V21c0 1.2-2.5 2-5.5 2s-5.5-.8-5.5-2z" fill="var(--oh-shell-soft)" stroke="var(--oh-line-strong)" strokeWidth="1.4" />
      <path d="M6.5 17c3 2 8 1 11-1.5M6.5 21c3 2 8 1 11-1.5" stroke="var(--oh-line-strong)" strokeWidth="1.2" fill="none" />
      <path d="M6.3 8.8h11.4v2H6.3z" fill="var(--oh-accent)" />
      <circle cx="9.8" cy="13.6" r="1.15" fill="var(--oh-ink)" /><circle cx="14.2" cy="13.6" r="1.15" fill="var(--oh-ink)" />
      <path d="M11.2 15.4q.8.7 1.6 0" stroke="var(--oh-ink)" strokeWidth=".9" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** One picture for each kind of notice, 120 by 72. */
export function NoticeArt({ kind, size = 132 }: { kind: 'needs-update' | 'missing-chapter' | 'offline' | 'error' | 'no-hero'; size?: number }): JSX.Element {
  const rope = { stroke: 'var(--oh-shell)', strokeWidth: 4, fill: 'none', strokeLinecap: 'round' as const };
  const thin = { stroke: 'var(--oh-line-strong)', strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const art: Record<typeof kind, ReactNode> = {
    'needs-update': (
      <>
        <path d="M22 14 46 8l28 7 24-6v50l-24 6-28-7-24 6z" {...thin} fill="var(--oh-surface)" />
        <path d="M46 8v50M74 15v50" {...thin} strokeWidth="1.4" />
        <path d="M30 46c8-12 12 4 20-8s12 2 18-10" {...rope} strokeWidth="2.6" strokeDasharray="1 6" />
        <circle cx="84" cy="24" r="12" fill="var(--oh-primary)" /><path d="M84 30V19M79 23.5l5-5 5 5" stroke="var(--oh-primary-ink)" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
    'missing-chapter': (
      <>
        <path d="M34 48c4-16 14-22 26-22s22 6 26 22z" fill="var(--oh-adventure-soft)" stroke="var(--oh-adventure)" strokeWidth="2.4" strokeDasharray="4 5" strokeLinecap="round" />
        <path d="M60 26V12l12 5-12 5" fill="var(--oh-accent-soft)" stroke="var(--oh-accent)" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M8 50q7-5 14 0t14 0 14 0 14 0 14 0 14 0 14 0M20 60q7-5 14 0t14 0 14 0 14 0 14 0" stroke="var(--oh-cove)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </>
    ),
    offline: (
      <>
        <path d="M54 62h16l-3-34H57z" {...thin} fill="var(--oh-surface)" /><path d="M55.5 46h13M56.5 37h11" stroke="var(--oh-accent)" strokeWidth="4" />
        <path d="M55 28h14v-9l-7-6-7 6z" {...thin} fill="var(--oh-shell-soft)" />
        <path d="M44 14q-6 7 0 14M36 9q-10 12 0 24M80 14q6 7 0 14M88 9q10 12 0 24" {...thin} strokeDasharray="2 6" />
        <path d="M14 63q7-5 14 0t14 0 14 0 14 0 14 0 14 0" stroke="var(--oh-cove)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </>
    ),
    error: (
      <>
        <path d="M6 42c16 0 20-6 26-14s18-8 18 2-14 10-14 0M114 42c-16 0-20 6-28 8s-20-2-18-10" {...rope} />
        <path d="m52 42 6 5M55 36l8 0M66 32l-1-7" stroke="var(--oh-shell)" strokeWidth="2" strokeLinecap="round" />
        <path d="M58 58q4 5 8 0" {...thin} strokeDasharray="1 5" />
      </>
    ),
    'no-hero': (
      <>
        <path d="M4 40c14-14 26-14 36-4M116 40c-14-14-26-14-36-4" {...rope} />
        <path d="M40 36c6 6 8 10 14 8M80 36c-6 6-8 10-14 8" {...rope} strokeDasharray="1 8" />
        <circle cx="60" cy="42" r="15" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="2" strokeDasharray="4 4" />
        <g transform="translate(49.5 30)" color="var(--oh-adventure)">{PAW}</g>
      </>
    ),
  };
  return <svg width={size} height={(size * 72) / 120} viewBox="0 0 120 72" aria-hidden="true">{art[kind]}</svg>;
}
