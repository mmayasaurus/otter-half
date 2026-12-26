// The clam: a side-on, slightly-from-above scallop in its owner's colour. Closed with a kelp ribbon when sealed, ajar
// with a note peeking out, or open with the note standing up. There is never anything round and shiny inside.
import type { CSSProperties, JSX } from 'react';
import { cx } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import './seal.css';

export type ClamState = 'dim' | 'sealed' | 'ajar' | 'open';
export interface ClamProps { color: string; state: ClamState; teaser?: string; size?: number; label: string }

const LID_ANGLE: Record<ClamState, number> = { dim: -9, sealed: 0, ajar: -20, open: -58 };

export interface ClamArtProps {
  color: string;
  state: ClamState;
  /** Width in px; the art is 6:5. Default 120. */
  size?: number;
  /** Faces left instead of right, so two clams can look at each other. */
  mirror?: boolean;
  /** A soft halo: something is waiting inside. */
  glow?: boolean;
  /** Hides the note of an open clam (it has become a body card, or was taken back). */
  empty?: boolean;
  className?: string;
}

/** The bare drawing, always decorative. */
export function ClamArt({ color, state, size = 120, mirror, glow, empty, className }: ClamArtProps): JSX.Element {
  const dim = state === 'dim';
  const mixed = (amount: number, other: string): string => `color-mix(in oklab, ${color} ${amount}%, ${other})`;
  const outer = dim ? mixed(26, 'var(--oh-surface-2)') : mixed(80, '#fff3dc');
  const lower = dim ? mixed(20, 'var(--oh-surface-2)') : mixed(68, '#ffe9c9');
  const rib = dim ? mixed(34, 'var(--oh-line-strong)') : mixed(72, '#3a1f18');
  const open = state === 'open';
  const noteShown = (open || state === 'ajar') && !empty;
  const noteStyle: CSSProperties = {
    transform: open ? 'translateY(0)' : 'translate(13px, 17px) rotate(9deg)',
    transformOrigin: '70px 50px', transformBox: 'view-box', opacity: noteShown ? 1 : 0,
  };
  return (
    <svg viewBox="0 0 120 100" width={size} height={(size * 100) / 120} aria-hidden="true" focusable="false" className={className}
      style={{ display: 'block', overflow: 'visible', transform: mirror ? 'scaleX(-1)' : undefined }}>
      {glow && <ellipse className="sk-glow" cx="61" cy="58" rx="58" ry="42" fill="var(--oh-select)" opacity="0.6" style={{ filter: 'blur(9px)' }} />}
      <ellipse cx="62" cy="92" rx="42" ry="5" fill="var(--oh-lip)" opacity="0.55" />

      {/* inside of the lower half */}
      <ellipse cx="62" cy="59" rx="45" ry="9.5" fill={dim ? mixed(16, 'var(--oh-surface)') : mixed(26, '#6b3b32')} />

      {/* lid */}
      <g className="sk-lid" style={{ transform: `rotate(${LID_ANGLE[state]}deg)` }}>
        <path d="M17 58 C14 34 34 13 63 13 C91 13 109 33 107 58 C107 64.5 87 69 62 69 C37 69 17 64.5 17 58 Z" fill={outer} />
        <path d="M17 58 C14 34 34 13 63 13 C76 13 87 17 95 24 C84 19 72 19 61 22 C39 28 25 42 23 62.5 C19 61.2 17 59.7 17 58 Z" fill="#fff" opacity={dim ? 0.12 : 0.24} />
        <g fill="none" stroke={rib} strokeLinecap="round" strokeWidth="2.1" opacity={dim ? 0.5 : 0.62}>
          <path d="M21 52 C24 38 33 26 45 19.5" />
          <path d="M23 55.5 C31 41 46 28 66 20.5" />
          <path d="M26 59 C40 46 62 36 87 33" />
          <path d="M32 62.5 C52 53.5 77 48.5 101 50" />
        </g>
        <path d="M17 58 C17 64.5 37 69 62 69 C87 69 107 64.5 107 58" fill="none" stroke={rib} strokeWidth="2" opacity="0.55" strokeLinecap="round" />
        {/* the pale inner side, seen only once the lid tips back */}
        <ellipse className="sk-lid-inner" cx="62" cy="59.5" rx="44" ry="9" fill={mixed(20, '#fff6e6')} stroke={mixed(48, '#e9c9a8')} strokeWidth="1.5"
          opacity={open ? 1 : state === 'ajar' ? 0.95 : 0} />
      </g>

      {/* the rolled note */}
      <g className="sk-note" style={noteStyle}>
        <path d="M49 34 C49 30 52 28 55 28 H82 C85 28 87 30.5 87 33.5 V68 H49 Z" fill="#fffaf0" />
        <path d="M49 34 C49 30 52 28 55 28 H82 C78 29 77 32 77.5 35 H51 C50 35 49 35 49 34 Z" fill="#ecd9b6" />
        <g stroke="#b79a6d" strokeWidth="1.8" strokeLinecap="round" opacity="0.75">
          <path d="M55 42 H80" /><path d="M55 48 H76" /><path d="M55 54 H79" />
        </g>
      </g>

      {/* lower half, in front of the note */}
      <path d="M17 58 C17 65 37 69.5 62 69.5 C87 69.5 107 65 107 58 C108 78 88 92 62 92 C36 92 16 78 17 58 Z" fill={lower} />
      <path d="M17 58 C17 65 37 69.5 62 69.5 C87 69.5 107 65 107 58" fill="none" stroke={mixed(dim ? 18 : 40, '#fff6e6')} strokeWidth="2.6" strokeLinecap="round" />
      <g fill="none" stroke={rib} strokeWidth="2" strokeLinecap="round" opacity={dim ? 0.4 : 0.45}>
        <path d="M27 72 C34 80 44 85 54 87" /><path d="M41 75.5 C50 81.5 62 84.5 74 85" /><path d="M62 76.5 C73 79.5 85 79 95 75" />
      </g>
      {/* hinge */}
      <ellipse cx="17.5" cy="59" rx="4.6" ry="5.6" fill={rib} opacity={dim ? 0.55 : 0.85} />

      {/* kelp ribbon */}
      <g className="sk-ribbon" data-off={state === 'sealed' ? undefined : ''} fill="none" strokeLinecap="round">
        <path className="sk-ribbon-line" pathLength={1} d="M69 12.5 C78 28 80 46 78 66 C77 77 74 86 68 92.5" stroke="#2f6b46" strokeWidth="7" />
        <path className="sk-ribbon-line" pathLength={1} d="M69.5 13 C78 28 80 46 78 66 C77 77 74 86 68 92" stroke="#5a9c63" strokeWidth="2" />
        <g className="sk-ribbon-knot">
          <path d="M78 64 C66 52 55 55 58 63 C60 69 71 69 78 64 Z" fill="#4c8f58" stroke="#2f6b46" strokeWidth="1.8" />
          <path d="M78 64 C88 50 100 52 98 60 C96 67 86 69 78 64 Z" fill="#4c8f58" stroke="#2f6b46" strokeWidth="1.8" />
          <path d="M76 66 C72 72 70 77 71 83 M80 66 C85 71 87 76 87 82" stroke="#2f6b46" strokeWidth="4.5" />
          <circle cx="78" cy="64.5" r="4.6" fill="#3a7a4c" stroke="#24553a" strokeWidth="1.5" />
        </g>
      </g>
    </svg>
  );
}

/** The little paper tag that carries the teaser word. */
export function TeaserTag({ word, className }: { word: string; className?: string }): JSX.Element {
  return (
    <span className={cx('inline-flex max-w-full items-center gap-1.5 rounded-pill border border-line-strong/40 bg-surface px-3 py-1 text-sm text-ink shadow-card', className)}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-pill bg-line-strong/60" />
      <span className="-mr-0.5 truncate pr-0.5 font-display italic">{word}</span>
    </span>
  );
}

/** The art on its own, for list rows and trays. `label` names it for screen readers; pass '' when text beside it does. */
export function Clam({ color, state, teaser, size = 120, label }: ClamProps): JSX.Element {
  const still = useReducedMotion();
  const spoken = teaser && label ? `${label}, teaser: ${teaser}` : label;
  return (
    <span className="sk-clam" data-still={still ? '' : undefined} role={label ? 'img' : undefined} aria-label={label ? spoken : undefined}
      aria-hidden={label ? undefined : true} style={{ width: size }}>
      <ClamArt color={color} state={state} size={size} />
      {teaser && size >= 72 && <TeaserTag word={teaser} className="-mt-2" />}
    </span>
  );
}
