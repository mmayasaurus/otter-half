// Every hand-drawn mark of the Stage Kit, in one place. All original art, drawn from semantic tokens through
// `currentColor` and token utility classes; nothing here is interactive or announced (aria-hidden).
import { useId } from 'react';
import type { CSSProperties, JSX, ReactNode } from 'react';
import type { AuthorMark, KeepsakeKind } from './logic';
import type { DepthLevel, OtterMood, StampId, Verdict } from './types';

interface GlyphProps { size?: number; className?: string; style?: CSSProperties }

function Svg(p: GlyphProps & { children: ReactNode; box?: number }): JSX.Element {
  const size = p.size ?? 24;
  const box = p.box ?? 24;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
      className={p.className} style={{ flex: 'none', ...p.style }}>
      {p.children}
    </svg>
  );
}

/** A scalloped disc (wax seal, stamp sunburst): `n` soft bumps of depth `amp` around radius `r`. */
function scallop(cx: number, cy: number, r: number, n: number, amp: number): string {
  const pts: string[] = [];
  const steps = n * 10;
  for (let i = 0; i < steps; i += 1) {
    const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
    const rr = r + amp * Math.cos(n * a);
    pts.push(`${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return `${pts.join(' ')} Z`;
}

// ---- bubble ------------------------------------------------------------------------------------

/**
 * A soap bubble. `variant`: 'empty' = dashed outline only; 'full' = filled with a highlight arc.
 * `rim` tints the rim (identity colour, already validated by the caller). `shimmer` adds the sweeping glint.
 */
export function BubbleArt(p: {
  size: number | string; variant: 'empty' | 'full'; rim?: string | null; shimmer?: boolean; className?: string;
  children?: ReactNode;
}): JSX.Element {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const empty = p.variant === 'empty';
  return (
    <svg width={p.size} height={p.size} viewBox="0 0 100 100" aria-hidden="true" focusable="false"
      className={p.className ?? 'text-primary'} style={{ flex: 'none', display: 'block', overflow: 'visible' }}>
      {empty ? (
        <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="3"
          strokeDasharray="7 9" strokeLinecap="round" />
      ) : (
        <>
          <defs>
            <radialGradient id={`${id}-g`} cx="38%" cy="32%" r="75%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.04" />
              <stop offset="62%" stopColor="currentColor" stopOpacity="0.14" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.36" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="45" fill={`url(#${id}-g)`} />
          <circle cx="50" cy="50" r="45" fill="none" stroke={p.rim ?? 'currentColor'} strokeOpacity={p.rim ? 0.95 : 0.6}
            strokeWidth={p.rim ? 4 : 3} />
          <circle cx="50" cy="50" r="39.5" fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.5" />
          {/* highlight arc and glint */}
          <path d="M21 41 C24 27 35 18 48 16" fill="none" className="stroke-surface" strokeOpacity="0.95"
            strokeWidth="5" strokeLinecap="round" />
          <circle cx="60" cy="17.5" r="3" className="fill-surface" fillOpacity="0.95" />
          <path d="M70 80 C76 75 80 69 82 62" fill="none" className="stroke-surface" strokeOpacity="0.5"
            strokeWidth="3" strokeLinecap="round" />
          {p.shimmer ? (
            <g className="psk-shimmer">
              <path d="M50 8 A42 42 0 0 1 86 29" fill="none" className="stroke-surface" strokeWidth="5"
                strokeLinecap="round" />
            </g>
          ) : null}
        </>
      )}
      {p.children}
    </svg>
  );
}

/** A wax seal: scalloped disc with a pressed shell fan. Drawn for a 24 box; scales with `size`. */
export function WaxSeal(p: GlyphProps): JSX.Element {
  return (
    <Svg {...p} className={p.className ?? 'text-accent'}>
      <path d={scallop(12, 12, 9.4, 9, 1.1)} fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="6.3" className="stroke-accent-ink" strokeOpacity="0.55" strokeWidth="1" />
      <path d="M12 15.6 L8.6 10.4 M12 15.6 L10.6 9.2 M12 15.6 L13.4 9.2 M12 15.6 L15.4 10.4" className="stroke-accent-ink"
        strokeWidth="1.2" />
      <path d="M8.3 10.6 C9.4 8.2 14.6 8.2 15.7 10.6" className="stroke-accent-ink" strokeWidth="1.2" />
    </Svg>
  );
}

/** The seal as a child of BubbleArt (100 box). */
export function BubbleSealMark(): JSX.Element {
  return (
    <g className="text-accent">
      <path d={scallop(50, 54, 17, 9, 2)} fill="currentColor" />
      <circle cx="50" cy="54" r="11.5" fill="none" className="stroke-accent-ink" strokeOpacity="0.55" strokeWidth="1.6" />
      <path d="M50 61 L44 51 M50 61 L47.6 49 M50 61 L52.4 49 M50 61 L56 51" fill="none" className="stroke-accent-ink"
        strokeWidth="2" strokeLinecap="round" />
      <path d="M43.5 51.4 C45.5 47 54.5 47 56.5 51.4" fill="none" className="stroke-accent-ink" strokeWidth="2"
        strokeLinecap="round" />
    </g>
  );
}

/** A gift ribbon bow as a child of BubbleArt (100 box), sitting on the lower rim. */
export function BubbleRibbonMark(): JSX.Element {
  return (
    <g className="text-accent" fill="currentColor" stroke="none">
      <path d="M50 84 C40 76 31 78 33 86 C34 91 43 90 50 84 Z" />
      <path d="M50 84 C60 76 69 78 67 86 C66 91 57 90 50 84 Z" />
      <path d="M48 85 L42 97 L47 95 L50 99 L53 95 L58 97 L52 85 Z" fillOpacity="0.85" />
      <circle cx="50" cy="84.5" r="3.6" className="fill-accent-ink" fillOpacity="0.35" />
      <circle cx="50" cy="84.5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </g>
  );
}

/** A water droplet for the pop. */
export function Droplet(p: GlyphProps): JSX.Element {
  return (
    <Svg {...p} box={12} className={p.className ?? 'text-primary'}>
      <path d="M6 1.2 C8.4 4.4 9.8 6 9.8 7.8 A3.8 3.8 0 0 1 2.2 7.8 C2.2 6 3.6 4.4 6 1.2 Z" fill="currentColor"
        fillOpacity="0.55" stroke="currentColor" strokeWidth="1" />
    </Svg>
  );
}

// ---- depth -------------------------------------------------------------------------------------

/** 1 to 4 small wave marks stacked like a tide gauge. */
export function DepthWaves(p: GlyphProps & { depth: DepthLevel }): JSX.Element {
  const rows = [0, 1, 2, 3].slice(0, p.depth);
  const h = 4 + p.depth * 4;
  const size = p.size ?? 20;
  return (
    <svg width={size} height={(size * h) / 20} viewBox={`0 0 20 ${h}`} fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" aria-hidden="true" focusable="false" className={p.className}
      style={{ flex: 'none' }}>
      {rows.map((r) => (
        <path key={r} d={`M2 ${4 + r * 4} q2 -2.6 4 0 t4 0 t4 0 t4 0`} />
      ))}
    </svg>
  );
}

// ---- verdicts ----------------------------------------------------------------------------------

export function VerdictGlyph(p: GlyphProps & { verdict: Exclude<Verdict, 'none'>; twinkle?: boolean }): JSX.Element {
  if (p.verdict === 'twin') {
    return (
      <Svg {...p}>
        <circle cx="8.6" cy="12" r="5.6" fill="currentColor" fillOpacity="0.16" />
        <circle cx="15.4" cy="12" r="5.6" fill="currentColor" fillOpacity="0.16" />
        <path d="M6 9.6 C6.6 8.4 7.6 7.8 8.8 7.7" strokeWidth="1.4" />
        <path d="M12.9 9.6 C13.5 8.4 14.5 7.8 15.7 7.7" strokeWidth="1.4" />
      </Svg>
    );
  }
  if (p.verdict === 'split') {
    return (
      <Svg {...p}>
        <path d="M3 12 C6 12 8 12 10.5 12 C14 12 15 7 20.5 6.2" />
        <path d="M10.5 12 C14 12 15 17 20.5 17.8" />
        <path d="M18 4.2 L20.8 6.2 L18.4 8.6" strokeWidth="1.5" />
        <path d="M18.4 15.4 L20.8 17.8 L18 19.8" strokeWidth="1.5" />
      </Svg>
    );
  }
  return (
    <Svg {...p}>
      <g className={p.twinkle ? 'psk-twinkle' : undefined}>
        <path d="M12 2.2 L13.9 10.1 L21.8 12 L13.9 13.9 L12 21.8 L10.1 13.9 L2.2 12 L10.1 10.1 Z" fill="currentColor"
          fillOpacity="0.22" />
        <path d="M6.2 6.2 L9.4 9.4 M17.8 6.2 L14.6 9.4 M6.2 17.8 L9.4 14.6 M17.8 17.8 L14.6 14.6" strokeWidth="1.3" />
        <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      </g>
    </Svg>
  );
}

// ---- stamps ------------------------------------------------------------------------------------

/** Three stamps with distinct silhouettes: a grinning sunburst, a heart-shaped shell, a whirlpool. */
export function StampGlyph(p: GlyphProps & { id: StampId }): JSX.Element {
  if (p.id === 'funniest') {
    return (
      <Svg {...p} box={32}>
        <path d={scallop(16, 16, 12.2, 11, 2)} fill="currentColor" fillOpacity="0.18" />
        <path d="M11.4 13.4 q1.1 -1.7 2.2 0 M18.4 13.4 q1.1 -1.7 2.2 0" strokeWidth="1.7" />
        <path d="M10.6 17.4 C12 22.2 20 22.2 21.4 17.4 Z" fill="currentColor" fillOpacity="0.3" strokeWidth="1.7" />
      </Svg>
    );
  }
  if (p.id === 'sweetest') {
    return (
      <Svg {...p} box={32}>
        <path d="M16 27 C6.5 20.4 3.2 15.6 3.6 10.9 C4 6.4 9.6 3.9 13.4 7.3 C14.6 8.3 15.4 9.5 16 10.8 C16.6 9.5 17.4 8.3 18.6 7.3 C22.4 3.9 28 6.4 28.4 10.9 C28.8 15.6 25.5 20.4 16 27 Z"
          fill="currentColor" fillOpacity="0.18" />
        <path d="M16 26.4 L9 9.6 M16 26.4 L13 8 M16 26.4 L19 8 M16 26.4 L23 9.6" strokeWidth="1.2" />
      </Svg>
    );
  }
  return (
    <Svg {...p} box={32}>
      <circle cx="16" cy="16" r="13" fill="currentColor" fillOpacity="0.18" stroke="none" />
      <path d="M16 16 C16 14.2 18.6 14.2 18.6 16.4 C18.6 19.2 13.8 19.6 13 16.2 C12 12 18.2 9.6 21.4 13.2 C25 17.4 21.6 23.8 15.6 23.6 C9 23.4 5.8 16.6 9 11 C11.4 6.8 16.6 5.4 20.8 6.8"
        strokeWidth="1.9" />
      <path d="M24.4 8.6 L26 6.4 M26.4 11.6 L28.8 10.8" strokeWidth="1.5" />
    </Svg>
  );
}

// ---- keepsakes ---------------------------------------------------------------------------------

export function KeepsakeGlyph(p: GlyphProps & { kind: KeepsakeKind }): JSX.Element {
  switch (p.kind) {
    case 'doodle':
      return (
        <Svg {...p}>
          <path d="M3 17.5 C5 12.5 7 20.5 9.4 16 C11 13 12 18 13.6 16.4" />
          <path d="M14.2 14.6 L19.6 5.4 L21.8 6.8 L16.4 16 L13.8 17.2 Z" fill="currentColor" fillOpacity="0.2" />
        </Svg>
      );
    case 'book':
      return (
        <Svg {...p}>
          <path d="M12 6.4 C9.4 4.6 6 4.4 3 5.4 V18.4 C6 17.4 9.4 17.6 12 19.4 C14.6 17.6 18 17.4 21 18.4 V5.4 C18 4.4 14.6 4.6 12 6.4 Z"
            fill="currentColor" fillOpacity="0.16" />
          <path d="M12 6.4 V19.4" />
        </Svg>
      );
    case 'reading':
      return (
        <Svg {...p}>
          <path d="M7 3.5 H17 V20.5 L12 16.4 L7 20.5 Z" fill="currentColor" fillOpacity="0.18" />
          <path d="M10 8 H14" strokeWidth="1.4" />
        </Svg>
      );
    case 'collage':
      return (
        <Svg {...p}>
          <rect x="3.5" y="3.5" width="7.4" height="7.4" rx="1.6" fill="currentColor" fillOpacity="0.2" />
          <rect x="13.1" y="3.5" width="7.4" height="7.4" rx="1.6" />
          <rect x="3.5" y="13.1" width="7.4" height="7.4" rx="1.6" />
          <rect x="13.1" y="13.1" width="7.4" height="7.4" rx="1.6" fill="currentColor" fillOpacity="0.2" />
        </Svg>
      );
    case 'ending':
      return (
        <Svg {...p}>
          <path d="M6 21 V3.5" />
          <path d="M6 4.5 C10 2.6 12.6 6.6 18.6 4.6 V13 C12.6 15 10 11 6 12.9 Z" fill="currentColor" fillOpacity="0.2" />
        </Svg>
      );
    case 'title':
      return (
        <Svg {...p}>
          <circle cx="12" cy="9" r="5.4" fill="currentColor" fillOpacity="0.2" />
          <path d="M8.6 13.4 L7 21 L12 18.2 L17 21 L15.4 13.4" />
        </Svg>
      );
    case 'glyph':
      return (
        <Svg {...p}>
          <path d="M4 6.5 C4 5 5.2 4 6.6 4 H17.4 C18.8 4 20 5 20 6.5 V13.5 C20 15 18.8 16 17.4 16 H11 L7 20 V16 H6.6 C5.2 16 4 15 4 13.5 Z"
            fill="currentColor" fillOpacity="0.16" />
          <path d="M9 8.4 L11 11.6 M15 8.4 L13 11.6 M9.4 12.4 H14.6" strokeWidth="1.4" />
        </Svg>
      );
    case 'discovery':
      return <VerdictGlyph {...p} verdict="discovery" />;
    case 'night':
      return (
        <Svg {...p}>
          <path d="M15.6 3.6 A6.4 6.4 0 1 0 20.4 12 A5 5 0 0 1 15.6 3.6 Z" fill="currentColor" fillOpacity="0.2" />
          <path d="M3 18.4 q2.25 -2.4 4.5 0 t4.5 0 t4.5 0 t4.5 0" />
          <path d="M5 21.4 q1.75 -1.8 3.5 0 t3.5 0 t3.5 0" strokeWidth="1.3" />
        </Svg>
      );
    case 'card':
      return (
        <Svg {...p}>
          <rect x="6" y="3" width="12" height="18" rx="2.4" fill="currentColor" fillOpacity="0.16" />
          <path d="M12 8.6 L14.4 12 L12 15.4 L9.6 12 Z" strokeWidth="1.4" />
        </Svg>
      );
    default:
      return (
        <Svg {...p}>
          <path d="M12 20.5 C6 20.5 3 16 3.4 11.6 C3.8 7 7.6 3.5 12 3.5 C16.4 3.5 20.2 7 20.6 11.6 C21 16 18 20.5 12 20.5 Z"
            fill="currentColor" fillOpacity="0.18" />
          <path d="M12 20.4 L6.4 7 M12 20.4 L9.8 4.2 M12 20.4 L14.2 4.2 M12 20.4 L17.6 7" strokeWidth="1.2" />
        </Svg>
      );
  }
}

/** An author's stripe beside a book page: solid, dotted or wavy, so the pattern names the author too. */
export function AuthorStripe(p: { mark: AuthorMark; color: string; className?: string }): JSX.Element {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <span aria-hidden="true" data-author-stripe={p.mark} className={`block w-1.5 flex-none ${p.className ?? ''}`} style={{ color: p.color }}>
      <svg width="6" height="100%" focusable="false" className="block h-full">
        <defs>
          {p.mark === 'dotted' ? (
            <pattern id={id} width="6" height="8" patternUnits="userSpaceOnUse"><circle cx="3" cy="4" r="2" fill="currentColor" /></pattern>
          ) : null}
          {p.mark === 'wavy' ? (
            <pattern id={id} width="6" height="12" patternUnits="userSpaceOnUse">
              <path d="M3 -3 q-3.4 3 0 6 t0 6 t0 6" fill="none" stroke="currentColor" strokeWidth="2" />
            </pattern>
          ) : null}
        </defs>
        {p.mark === 'solid' ? <rect x="1.5" width="3" height="100%" rx="1.5" fill="currentColor" />
          : <rect width="6" height="100%" fill={`url(#${id})`} />}
      </svg>
    </span>
  );
}

// ---- small marks -------------------------------------------------------------------------------

export function BottleGlyph(p: GlyphProps): JSX.Element {
  return (
    <Svg {...p}>
      <path d="M9.6 3 H14.4 V6.4 C16.8 8 18 10.2 18 13 V18.4 C18 19.8 16.8 21 15.4 21 H8.6 C7.2 21 6 19.8 6 18.4 V13 C6 10.2 7.2 8 9.6 6.4 Z"
        fill="currentColor" fillOpacity="0.16" />
      <path d="M9.6 6.4 H14.4" />
      <path d="M9 13.2 H15 V17 H9 Z" strokeWidth="1.3" />
    </Svg>
  );
}

export function SpyglassGlyph(p: GlyphProps): JSX.Element {
  return (
    <Svg {...p}>
      <path d="M3.4 14.2 L12.6 9.4 L14.6 13.2 L5.4 18 Z" fill="currentColor" fillOpacity="0.18" />
      <path d="M12.6 9.4 L18 6.6 L20.6 11.4 L14.6 13.2" />
      <path d="M19.6 5.2 L22 9.8" strokeWidth="1.4" />
    </Svg>
  );
}

export function QuoteGlyph(p: GlyphProps): JSX.Element {
  return (
    <Svg {...p}>
      <path d="M4 15.4 C4 11 6 7.8 9.6 6.6 L10.4 8.4 C8.4 9.4 7.6 10.8 7.5 12.2 H10.4 V17.6 H4 Z" fill="currentColor"
        fillOpacity="0.25" strokeWidth="1.4" />
      <path d="M13.6 15.4 C13.6 11 15.6 7.8 19.2 6.6 L20 8.4 C18 9.4 17.2 10.8 17.1 12.2 H20 V17.6 H13.6 Z"
        fill="currentColor" fillOpacity="0.25" strokeWidth="1.4" />
    </Svg>
  );
}

export function HourglassGlyph(p: GlyphProps): JSX.Element {
  return (
    <Svg {...p}>
      <path d="M7 3.5 H17 M7 20.5 H17" />
      <path d="M8 3.5 C8 8 11 10 12 12 C13 10 16 8 16 3.5" />
      <path d="M8 20.5 C8 16 11 14 12 12 C13 14 16 16 16 20.5 Z" fill="currentColor" fillOpacity="0.3" />
    </Svg>
  );
}

export function StarGlyph(p: GlyphProps & { filled: boolean }): JSX.Element {
  return (
    <Svg {...p}>
      <path d="M12 3 L14.6 8.8 L20.8 9.5 L16.2 13.7 L17.5 19.9 L12 16.8 L6.5 19.9 L7.8 13.7 L3.2 9.5 L9.4 8.8 Z"
        fill={p.filled ? 'currentColor' : 'none'} />
    </Svg>
  );
}

/** The lantern of the talking overlay: a warm glow that breathes when motion is allowed. */
export function LanternGlyph(p: GlyphProps & { glow?: boolean }): JSX.Element {
  return (
    <Svg {...p} box={48}>
      <circle cx="24" cy="27" r="17" className={p.glow ? 'fill-shell-soft psk-glow' : 'fill-shell-soft'} stroke="none"
        fillOpacity="0.8" />
      <path d="M19 9.5 C19 5.5 29 5.5 29 9.5" strokeWidth="2" />
      <path d="M17 12 H31 L33 16 H15 Z" fill="currentColor" fillOpacity="0.25" strokeWidth="2" />
      <path d="M16.5 16 C13.5 22 13.5 31 16.5 37 H31.5 C34.5 31 34.5 22 31.5 16" className="fill-surface" strokeWidth="2" />
      <path d="M24 16 V37 M19.6 16 C18 22 18 31 19.6 37 M28.4 16 C30 22 30 31 28.4 37" strokeWidth="1.2" strokeOpacity="0.5" />
      <path d="M24 32 C20.6 32 19.6 28.4 22.2 25.6 C23 27 23.8 27 24 24.4 C24.3 22.6 25.2 21.6 26 21 C25.6 23.4 28.6 25 28.4 28.2 C28.2 30.4 26.4 32 24 32 Z"
        className="fill-shell" stroke="none" />
      <path d="M15 37 H33 L31 41 H17 Z" fill="currentColor" fillOpacity="0.25" strokeWidth="2" />
    </Svg>
  );
}

/** Barnacle, the Sandbar's house otter: an otter face under a barnacle-shell cap. Original art. */
export function BarnacleGlyph(p: GlyphProps): JSX.Element {
  return (
    <svg width={p.size ?? 32} height={p.size ?? 32} viewBox="0 0 48 48" aria-hidden="true" focusable="false"
      className={p.className} style={{ flex: 'none', ...p.style }}>
      {/* ears */}
      <circle cx="10.5" cy="23" r="4.2" className="fill-shell" />
      <circle cx="37.5" cy="23" r="4.2" className="fill-shell" />
      <circle cx="10.5" cy="23" r="2" className="fill-shell-soft" />
      <circle cx="37.5" cy="23" r="2" className="fill-shell-soft" />
      {/* head */}
      <path d="M24 46 C12.4 46 7 39.6 7 31.4 C7 22.8 14 17 24 17 C34 17 41 22.8 41 31.4 C41 39.6 35.6 46 24 46 Z"
        className="fill-shell" />
      {/* muzzle */}
      <path d="M24 44 C17.6 44 14 41 14 37 C14 33.4 18 31 24 31 C30 31 34 33.4 34 37 C34 41 30.4 44 24 44 Z"
        className="fill-surface" />
      {/* eyes, nose, smile */}
      <ellipse cx="17.2" cy="28.4" rx="1.9" ry="2.3" className="fill-ink" />
      <ellipse cx="30.8" cy="28.4" rx="1.9" ry="2.3" className="fill-ink" />
      <circle cx="17.9" cy="27.6" r="0.7" className="fill-surface" />
      <circle cx="31.5" cy="27.6" r="0.7" className="fill-surface" />
      <path d="M20.8 33.4 C20.8 32 27.2 32 27.2 33.4 C27.2 35.2 25.4 36.4 24 36.4 C22.6 36.4 20.8 35.2 20.8 33.4 Z"
        className="fill-ink" />
      <path d="M24 36.4 V38.4 M24 38.4 C22.8 40.4 20.4 40.4 19.4 39 M24 38.4 C25.2 40.4 27.6 40.4 28.6 39" fill="none"
        className="stroke-ink" strokeWidth="1.3" strokeLinecap="round" />
      {/* whiskers */}
      <path d="M13.4 36 L8.4 35 M13.6 38.4 L9 39.6 M34.6 36 L39.6 35 M34.4 38.4 L39 39.6" fill="none"
        className="stroke-ink-3" strokeWidth="1" strokeLinecap="round" />
      {/* barnacle cap: a little volcano of ridged plates with an open top */}
      <path d="M12.6 20.6 C14.4 12.6 18.4 6.4 20.6 4.6 H27.4 C29.6 6.4 33.6 12.6 35.4 20.6 C30 17.6 18 17.6 12.6 20.6 Z"
        className="fill-surface-2 stroke-line-strong" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M20.6 4.6 C22 3.4 26 3.4 27.4 4.6 C26 6 22 6 20.6 4.6 Z" className="fill-ink-3" />
      <path d="M18.6 9 L16.6 18.4 M22.4 6 L21.4 17.4 M25.6 6 L26.6 17.4 M29.4 9 L31.4 18.4" fill="none"
        className="stroke-line-strong" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

// ---- partner badges and moods ------------------------------------------------------------------

/** The 16 px partner badge glyphs (spec 4.2). `motion` runs the thinking dots. */
export function PartnerBadgeGlyph(p: { state: 'away' | 'here' | 'thinking' | 'sealed'; motion?: boolean }): JSX.Element {
  switch (p.state) {
    case 'away':
      return (
        <Svg size={12} box={12} className="text-ink-2">
          <path d="M8.2 1.8 A4.6 4.6 0 1 0 10.4 8 A3.6 3.6 0 0 1 8.2 1.8 Z" fill="currentColor" strokeWidth="1" />
        </Svg>
      );
    case 'here':
      return (
        <Svg size={12} box={12} className="text-good">
          <circle cx="6" cy="6" r="3.4" fill="currentColor" stroke="none" />
        </Svg>
      );
    case 'thinking':
      return (
        <Svg size={12} box={12} className="text-ink">
          <circle cx="2.4" cy="6.4" r="1.25" fill="currentColor" stroke="none" className={p.motion ? 'psk-dot' : undefined} />
          <circle cx="6" cy="6.4" r="1.25" fill="currentColor" stroke="none" className={p.motion ? 'psk-dot psk-dot-2' : undefined} />
          <circle cx="9.6" cy="6.4" r="1.25" fill="currentColor" stroke="none" className={p.motion ? 'psk-dot psk-dot-3' : undefined} />
        </Svg>
      );
    default:
      return (
        <Svg size={12} box={12} className="text-primary">
          <circle cx="6" cy="6" r="4.6" fill="currentColor" fillOpacity="0.2" strokeWidth="1.2" />
          <path d="M3.8 6.2 L5.4 7.8 L8.3 4.5" strokeWidth="1.4" />
        </Svg>
      );
  }
}

/** The 12 px mood badge (tiers 1 and 3). `idle` has none. */
export function MoodGlyph(p: { mood: Exclude<OtterMood, 'idle'>; size?: number }): JSX.Element {
  const size = p.size ?? 12;
  switch (p.mood) {
    case 'curious':
      return (
        <Svg size={size} box={12} className="text-primary">
          <path d="M3.8 4.4 C3.8 1.6 8.4 1.6 8.4 4.3 C8.4 6 6.1 6 6.1 7.8" strokeWidth="1.5" />
          <path d="M3.6 10.2 q1.2 -1.2 2.4 0 t2.4 0" strokeWidth="1.1" />
        </Svg>
      );
    case 'delighted':
      return (
        <Svg size={size} box={12} className="text-shell">
          <path d="M6 1 L7.1 4.9 L11 6 L7.1 7.1 L6 11 L4.9 7.1 L1 6 L4.9 4.9 Z" fill="currentColor" stroke="none" />
        </Svg>
      );
    case 'smug':
      return (
        <Svg size={size} box={12} className="text-ink">
          <path d="M2.2 6.8 C4 3.6 8 3.2 10 4.6" strokeWidth="1.6" />
          <circle cx="6.4" cy="8.6" r="1" fill="currentColor" stroke="none" />
        </Svg>
      );
    default:
      return (
        <Svg size={size} box={12} className="text-ink-2">
          <path d="M3.4 3 H8.6 L3.4 9 H8.6" strokeWidth="1.5" />
        </Svg>
      );
  }
}

/** The back of a sealed card for the flip effect: a kelp-and-wave pattern (decoration only). */
export function CardBackPattern(): JSX.Element {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg width="100%" height="100%" aria-hidden="true" focusable="false" className="text-primary absolute inset-0"
      preserveAspectRatio="none">
      <defs>
        <pattern id={`${id}-w`} width="28" height="16" patternUnits="userSpaceOnUse">
          <path d="M0 8 q3.5 -5 7 0 t7 0 t7 0 t7 0" fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.6"
            strokeLinecap="round" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id}-w)`} />
    </svg>
  );
}
