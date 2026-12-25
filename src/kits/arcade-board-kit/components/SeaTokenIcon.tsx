// A sea token as inline SVG, for how-to lines, legends, HUDs and buttons. Same glyph path and colours as the
// canvas sprite, so a token looks the same everywhere.

import { useId } from 'react';
import { SEA_TOKENS, bubbleUnderlay, lighten, tokenLabel, type SeaTokenId } from '../palette';
import type { TokenStyle } from '../drawTokens';

export interface SeaTokenIconProps {
  id: SeaTokenId;
  /** CSS px. Default 28. */
  size?: number;
  /** Default 'glass'. */
  style?: TokenStyle;
  /** Default tokenLabel(id). Pass "" when the icon is decorative: it is then hidden from screen readers. */
  label?: string;
  className?: string;
}

/** The glyph's nominal circle (diameter 74 of 100) at 56% of the token. */
const GLYPH_TRANSFORM = 'translate(50 50) scale(0.757) translate(-50 -50)';

export function SeaTokenIcon({ id, size = 28, style = 'glass', label, className }: SeaTokenIconProps) {
  const gradient = `sea-token-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const t = SEA_TOKENS[id];
  const text = label ?? tokenLabel(id);
  const a11y = text === '' ? ({ 'aria-hidden': true } as const) : ({ role: 'img', 'aria-label': text } as const);
  return (
    <svg
      {...a11y}
      className={className}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      focusable="false"
      style={{ display: 'inline-block', flexShrink: 0, verticalAlign: 'middle' }}
    >
      {style === 'glass' && (
        <>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={lighten(t.fill, 0.12)} />
              <stop offset="0.5" stopColor={t.fill} />
              <stop offset="1" stopColor={t.shade} />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="92" height="92" rx="30" fill={`url(#${gradient})`} />
          <path d="M12 62 V40 C12 21 21 12 40 12 H64 C44 13 34 16 26 24 C17 32 13 43 12 62 Z" fill="#FFFFFF" opacity="0.32" />
          <rect x="5.5" y="5.5" width="89" height="89" rx="28.5" fill="none" stroke={lighten(t.fill, 0.25)} strokeOpacity="0.6" strokeWidth="3" />
        </>
      )}
      {style === 'bubble' && (
        <>
          <defs>
            <radialGradient id={gradient} gradientUnits="userSpaceOnUse" cx="50" cy="50" fx="35" fy="35" r="43.5">
              <stop offset="0" stopColor={t.fill} stopOpacity="0.55" />
              <stop offset="1" stopColor={t.fill} stopOpacity="0.95" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="43.5" fill={bubbleUnderlay(id)} opacity="0.7" />
          <circle cx="50" cy="50" r="43.5" fill={`url(#${gradient})`} stroke={t.shade} strokeWidth="5" />
        </>
      )}
      {style === 'flat' && <circle cx="50" cy="50" r="44" fill={t.fill} stroke={t.shade} strokeWidth="4" />}
      <path d={t.glyphPath} transform={GLYPH_TRANSFORM} fill={t.ink} opacity={style === 'flat' ? 1 : 0.9} />
      {style === 'bubble' && (
        <>
          <ellipse cx="30" cy="28" rx="11" ry="6" transform="rotate(-45 30 28)" fill="#FFFFFF" opacity="0.55" />
          <circle cx="74" cy="72" r="3" fill="#FFFFFF" opacity="0.55" />
        </>
      )}
    </svg>
  );
}
