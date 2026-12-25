// The three envelope looks: a glass bottle, a sealed letter and a brass capsule. Drawn in code, always decorative;
// the button or sheet around them carries the words.
import type { CSSProperties, JSX } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import type { EnvelopeLook } from './types';
import './seal.css';

export type LookStage = 'closed' | 'opening' | 'open';
export interface LookArtProps {
  look: EnvelopeLook;
  stage: LookStage;
  /** Width in px; the art is 4:3. */
  size?: number;
  /** Ready to open: a warm halo and a little nudge every few seconds. */
  ready?: boolean;
  /** Capsule dial: whole days until it opens; undefined for rules without a date. */
  days?: number;
  /** Colour of the ribbon on the sender's things. */
  color?: string;
}

const part = (transform: string, origin: string, opacity = 1): CSSProperties => ({ transform, transformOrigin: origin, opacity });
const Shadow = ({ rx = 56 }: { rx?: number }): JSX.Element => <ellipse cx="80" cy="110" rx={rx} ry="5.5" fill="var(--oh-lip)" opacity="0.55" />;

export function LookArt({ look, stage, size = 128, ready, days, color = '#e8674f' }: LookArtProps): JSX.Element {
  const still = useReducedMotion();
  const Art = look === 'bottle' ? Bottle : look === 'letter' ? Letter : Capsule;
  return (
    <span aria-hidden="true" data-still={still ? '' : undefined} className="relative inline-block shrink-0" style={{ width: size, height: size * 0.75 }}>
      {ready && <span className="sk-glow absolute inset-[4%] rounded-pill" style={{ background: 'var(--oh-select)', filter: `blur(${Math.round(size / 9)}px)` }} />}
      <span className={cx('relative block', ready && stage === 'closed' && 'sk-nudge')}>
        <svg viewBox="0 0 160 120" width={size} height={size * 0.75} focusable="false" className="block overflow-visible">
          <Art stage={stage} days={days} color={color} still={still} />
        </svg>
      </span>
    </span>
  );
}

interface ArtProps { stage: LookStage; days?: number; color: string; still: boolean }

function Bottle({ stage, color, still }: ArtProps): JSX.Element {
  const closed = stage === 'closed';
  return (
    <>
      <Shadow />
      <g className={closed ? 'sk-float' : undefined} style={{ transformBox: 'view-box', transformOrigin: '80px 66px' }}>
        <g transform="rotate(-9 80 66)">
          {/* the rolled note, behind the glass */}
          <g className="sk-part" style={part(closed ? 'translate(0,0)' : 'translate(58px,-12px) scale(0.5)', '70px 66px', closed ? 1 : 0)}>
            <rect x="34" y="52" width="62" height="27" rx="6" fill="#fff6e2" />
            <path d="M34 58 C34 54 37 52 40 52 C44 55 44 76 40 79 C37 79 34 77 34 73 Z" fill="#e8d2a8" />
            <path d="M50 60 H86 M50 66 H80 M50 72 H84" stroke="#b79a6d" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
            <rect x="61" y="51" width="7" height="29" rx="2" fill={color} />
          </g>
          {/* glass */}
          <path d="M30 40 H88 C100 40 104 52 114 53 H130 V79 H114 C104 80 100 92 88 92 H30 C19 92 14 82 14 66 C14 50 19 40 30 40 Z"
            fill="#7fcfc0" fillOpacity="0.42" stroke="#2f8f87" strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M30 40 C19 40 14 50 14 66 C14 82 19 92 30 92 C24 84 22 76 22 66 C22 56 24 48 30 40 Z" fill="#2f8f87" opacity="0.32" />
          <path d="M32 48 H84 C91 48 95 53 99 57" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" opacity="0.72" />
          <path d="M40 85 H74" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity="0.4" />
          <rect x="124" y="49" width="10" height="34" rx="4.5" fill="#a5ddd0" stroke="#2f8f87" strokeWidth="3" />
          {/* cork */}
          {(closed || stage === 'opening') && (
            <g className={closed ? undefined : 'sk-cork-pop'} opacity={still && !closed ? 0 : 1}>
              <path d="M134 55 H146 C149 55 151 57 151 60 V72 C151 75 149 77 146 77 H134 Z" fill="#c98f55" stroke="#8a5a2b" strokeWidth="2.6" strokeLinejoin="round" />
              <circle cx="140" cy="62" r="1.5" fill="#8a5a2b" /><circle cx="145" cy="69" r="1.3" fill="#8a5a2b" /><circle cx="139" cy="72" r="1.1" fill="#8a5a2b" />
            </g>
          )}
        </g>
      </g>
      <path d="M12 104 q8 -6 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0" fill="none" stroke="var(--oh-cove)" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
    </>
  );
}

function Paw({ x, y, s = 1, fill }: { x: number; y: number; s?: number; fill: string }): JSX.Element {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill}>
      <path d="M0 -1 C5 -1 8 3 7.5 6.5 C7 9.5 3 9 0 9 C-3 9 -7 9.5 -7.5 6.5 C-8 3 -5 -1 0 -1 Z" />
      <ellipse cx="-7.5" cy="-2.5" rx="2.3" ry="3" transform="rotate(-28 -7.5 -2.5)" /><ellipse cx="-2.7" cy="-6" rx="2.4" ry="3.2" />
      <ellipse cx="2.7" cy="-6" rx="2.4" ry="3.2" /><ellipse cx="7.5" cy="-2.5" rx="2.3" ry="3" transform="rotate(28 7.5 -2.5)" />
    </g>
  );
}

function Letter({ stage, color }: ArtProps): JSX.Element {
  const closed = stage === 'closed';
  const half = (side: -1 | 1): CSSProperties => part(closed ? 'translate(0,0)' : `translate(${side * 17}px, 14px) rotate(${side * 24}deg)`, '80px 67px', stage === 'open' ? 0 : 1);
  return (
    <>
      <Shadow rx={60} />
      <g transform="rotate(-3 80 66)">
        <path d="M22 34 H138 V98 C138 102 136 104 132 104 H28 C24 104 22 102 22 98 Z" fill="#e9d3a9" />
        {/* the page slides up a little once the flap is open */}
        <g className="sk-part" style={part(closed ? 'translate(0,16px)' : 'translate(0,-13px)', '80px 60px', closed ? 0 : 1)}>
          <rect x="32" y="26" width="96" height="66" rx="4" fill="#fffaf0" stroke="#dcc596" strokeWidth="1.5" />
          <path d="M42 38 H112 M42 47 H104 M42 56 H110" stroke="#b79a6d" strokeWidth="2.4" strokeLinecap="round" opacity="0.6" />
        </g>
        <path d="M22 36 L74 72 C78 75 82 75 86 72 L138 36 V98 C138 102 136 104 132 104 H28 C24 104 22 102 22 98 Z" fill="#fdf0d3" stroke="#cdb07c" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M26 102 L68 68 M134 102 L92 68" stroke="#dcc596" strokeWidth="2.2" strokeLinecap="round" />
        {/* flap */}
        <g className="sk-part" style={part(closed ? 'scaleY(1)' : 'scaleY(-0.62)', '80px 34px', stage === 'open' ? 0.96 : 1)}>
          <path d="M22 34 H138 L86 70 C82 73 78 73 74 70 Z" fill={closed ? '#fff7e4' : '#efdcb4'} stroke="#cdb07c" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M34 38 H126" stroke={color} strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        </g>
        {/* kelp-green wax, in two halves */}
        <g className="sk-part" style={half(-1)}>
          <path d="M80 48 C73 46 65 49 62 55 C57 58 58 65 60 69 C59 76 66 82 72 82 C75 85 78 85 80 84 L77 76 L82 68 L77 59 Z" fill="#3a7a4c" />
        </g>
        <g className="sk-part" style={half(1)}>
          <path d="M80 48 C88 45 95 50 98 56 C103 60 101 66 100 70 C100 77 94 82 88 82 C85 85 82 85 80 84 L77 76 L82 68 L77 59 Z" fill="#347045" />
        </g>
        <g className="sk-part" style={part('scale(1)', '80px 66px', closed ? 1 : 0)}>
          <circle cx="80" cy="66" r="13.5" fill="#4c9560" /><Paw x={80} y={66} s={1.05} fill="#2b5f3b" />
        </g>
      </g>
    </>
  );
}

function Capsule({ stage, days, color, still }: ArtProps): JSX.Element {
  const closed = stage === 'closed';
  const shown = closed ? days : days === undefined ? undefined : 0;
  const ticks = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <>
      <Shadow />
      {!closed && <ellipse cx="80" cy="42" rx="46" ry="18" fill="var(--oh-select)" opacity="0.8" style={{ filter: 'blur(8px)' }} />}
      <g className="sk-part" style={part(closed ? 'translate(0,24px)' : 'translate(0,2px)', '80px 60px', closed ? 0 : 1)}>
        <path d="M58 24 C58 20 61 18 65 18 H100 C104 18 106 21 106 25 V66 H58 Z" fill="#fffaf0" />
        <path d="M66 28 H97 M66 35 H92" stroke="#b79a6d" strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
      </g>
      {/* body */}
      <path d="M28 46 H132 V92 C132 101 126 107 117 107 H43 C34 107 28 101 28 92 Z" fill="#c9923a" />
      <path d="M28 46 H44 V107 H43 C34 107 28 101 28 92 Z" fill="#9c6a22" opacity="0.55" />
      <path d="M112 46 H122 V106 H112 Z" fill="#f0cd83" opacity="0.6" />
      <path d="M28 93 H132" stroke="#84571a" strokeWidth="2.4" opacity="0.6" />
      {[36, 52, 108, 124].map((x) => <circle key={x} cx={x} cy="99.5" r="2.3" fill="#7a5017" />)}
      <path d="M28 46 H132 V92 C132 101 126 107 117 107 H43 C34 107 28 101 28 92 Z" fill="none" stroke="#7a5017" strokeWidth="2.8" strokeLinejoin="round" />
      {/* lid */}
      <g className="sk-part" style={part(closed ? 'rotate(0)' : 'translate(4px,-3px) rotate(-24deg)', '30px 48px')}>
        <path d="M24 50 V38 C24 29 31 24 40 24 H120 C129 24 136 29 136 38 V50 Z" fill="#dba749" stroke="#7a5017" strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M36 31 H108" stroke="#f8e0a6" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
        <path d="M24 43.5 H136" stroke={color} strokeWidth="4.5" opacity="0.8" />
        {[32, 128].map((x) => <circle key={x} cx={x} cy="37" r="2.3" fill="#7a5017" />)}
      </g>
      {/* dial */}
      <circle cx="80" cy="74" r="21" fill="#7a5017" />
      <circle cx="80" cy="74" r="17.5" fill="#fff4d8" />
      <g className={stage === 'opening' && !still ? 'sk-dial-spin' : undefined}>
        {ticks.map((a) => <path key={a} d="M80 58.5 V61.8" stroke="#7a5017" strokeWidth={a % 90 ? 1.2 : 2.2} strokeLinecap="round" transform={`rotate(${a} 80 74)`} />)}
        {shown === undefined && <path d="M80 74 L80 63.5 M80 74 L87 78" stroke="#7a5017" strokeWidth="2.6" strokeLinecap="round" />}
      </g>
      {shown === undefined ? <circle cx="80" cy="74" r="2.4" fill="#7a5017" /> : (
        <text x="80" y="79.5" textAnchor="middle" fontSize={shown > 99 ? 11 : 15.5} fontWeight="800" fill="#5a3a0e" fontFamily="inherit">{shown > 99 ? '99+' : shown}</text>
      )}
    </>
  );
}
