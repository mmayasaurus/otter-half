// The 54 faces, composed from a handful of parts by one component. No human figures, no mirrored court art.
import type { ReactNode } from 'react';
import { heightOf, indexMetrics } from '../geometry';
import { JOKER_A, isJoker, rankOf, suitOf } from '../model';
import { suitVar } from '../palette';
import { rankLabel } from '../text';
import type { CardId } from '../types';
import { STARFISH_PATH, SUIT_PATHS } from './suits';

const CAP = 0.705; // cap height of Nunito, in em
const DISPLAY_CAP = 0.7; // cap height of Fraunces, in em

/** Places a 100 x 100 drawing with its centre at (cx, cy). */
function Shape({ d, cx, cy, size, children, ...rest }: { d?: string; cx: number; cy: number; size: number; children?: ReactNode; opacity?: number }) {
  return (
    <g transform={`translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 100})`} {...rest}>
      {d ? <path d={d} /> : children}
    </g>
  );
}

function Starfish({ outlined, cx, cy, size }: { outlined: boolean; cx: number; cy: number; size: number }) {
  return (
    <Shape cx={cx} cy={cy} size={size}>
      <path
        d={STARFISH_PATH}
        style={outlined ? { fill: 'none', stroke: 'currentColor', strokeWidth: size < 20 ? 9 : 5, strokeLinejoin: 'round' } : undefined}
      />
    </Shape>
  );
}

/** J an oar, Q a scallop shell, K a lantern. Each fills a 100 x 100 box in the current colour. */
const MOTIFS: Record<11 | 12 | 13, ReactNode> = {
  11: (
    <g transform="rotate(38 50 50)">
      <path d="M50 -4C61 -4 65 7 65 20C65 34 60 42 54.5 45V92H45.5V45C40 42 35 34 35 20C35 7 39 -4 50 -4Z" />
      <rect x="36" y="90" width="28" height="11" rx="5.5" />
      <path d="M50 8V33" style={{ stroke: 'var(--tck-face)', strokeWidth: 5, strokeLinecap: 'round' }} />
    </g>
  ),
  12: (
    <g>
      <path d="M50 12C76 12 96 31 95 52C94 60 88 63 82 66L63 81L67 90C68 94 66 96 62 96H38C34 96 32 94 33 90L37 81L18 66C12 63 6 60 5 52C4 31 24 12 50 12Z" />
      <path
        d="M50 28V72M33 33L43 72M67 33L57 72M19 47L36 71M81 47L64 71"
        style={{ fill: 'none', stroke: 'var(--tck-face)', strokeWidth: 5, strokeLinecap: 'round' }}
      />
    </g>
  ),
  13: (
    <g>
      <path d="M36 22C36 6 64 6 64 22" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 7, strokeLinecap: 'round' }} />
      <path d="M32 21H68C72 21 74 25 73 28L71 33H29L27 28C26 25 28 21 32 21Z" />
      <path d="M27 37H73L79 80H21Z" />
      <rect x="17" y="83" width="66" height="13" rx="6" />
      <path d="M50 44C59 53 61 58 61 63C61 70 56 74 50 74C44 74 39 70 39 63C39 58 41 53 50 44Z" style={{ fill: 'var(--tck-face)' }} />
    </g>
  ),
};

export interface CardFaceProps {
  id: CardId;
  width: number;
  largeIndex: boolean;
  leftHanded: boolean;
  fourColour: boolean;
}

export function CardFace({ id, width: w, largeIndex, leftHanded, fourColour }: CardFaceProps) {
  const h = heightOf(w);
  const joker = isJoker(id);
  const outlined = joker && id !== JOKER_A;
  const suit = joker ? null : suitOf(id);
  const rank = joker ? 0 : rankOf(id);
  const color = suit ? suitVar(suit, fourColour) : outlined ? 'var(--tck-dark)' : 'var(--tck-red)';
  const m = indexMetrics(w, largeIndex);
  const inset = Math.max(3, w * 0.055);
  const big = w >= 73;

  // The index: rank over suit, top corner, the only part that must read when overlapped.
  const label = joker ? '' : rankLabel(rank);
  const ix = inset + m.column / 2;
  const cap = m.rank * CAP;
  const rankBase = inset + 1 + cap;
  const pipY = rankBase + m.rank * 0.17 + m.pip / 2;
  const index = (key: string) => (
    <g key={key}>
      {joker ? (
        <Starfish outlined={outlined} cx={ix} cy={inset + m.rank * 0.5} size={m.rank * 1.05} />
      ) : (
        <>
          <text
            x={ix}
            y={rankBase}
            textAnchor="middle"
            dominantBaseline="alphabetic"
            className="tck-rank"
            style={{ fontSize: m.rank }}
            {...(label.length > 1 ? { textLength: m.column - 3, lengthAdjust: 'spacingAndGlyphs' } : {})}
          >
            {label}
          </text>
          <Shape d={SUIT_PATHS[suit!]} cx={ix} cy={pipY} size={m.pip} />
        </>
      )}
    </g>
  );
  const corner = leftHanded ? `translate(${w - inset * 2 - m.column} 0)` : undefined;

  // The centre leans a little away from the index, and sits below it.
  const lean = w * 0.05 * (leftHanded ? -1 : 1);
  const cx = w / 2 + lean;
  const cy = h * (largeIndex ? 0.64 : 0.6);
  // Rings and medallions are wide: they are drawn once around (cx, cy), then shrunk and moved clear of the index
  // (of both indexes on a large card, which carries one in each corner).
  const side = leftHanded ? -1 : 1;
  const frame = big
    ? { scale: largeIndex ? 0.64 : 0.76, x: w / 2, y: h / 2 }
    : w < 51
      ? { scale: largeIndex ? 0.68 : 0.8, x: w * (0.5 + side * (largeIndex ? 0.15 : 0.1)), y: h * (largeIndex ? 0.71 : 0.66) }
      : { scale: largeIndex ? 0.78 : 0.92, x: w * (0.5 + side * (largeIndex ? 0.1 : 0.065)), y: h * (largeIndex ? 0.66 : 0.62) };
  const framed = `translate(${frame.x} ${frame.y}) scale(${frame.scale}) translate(${-cx} ${-cy})`;
  let centre: ReactNode;
  if (joker) {
    const size = w * 0.62;
    centre = (
      <g transform={framed}>
        <circle cx={cx} cy={cy} r={w * 0.36} style={{ fill: color, opacity: 0.1 }} />
        <Starfish outlined={outlined} cx={cx} cy={cy} size={size} />
        {[0, 1, 2, 3, 4].map((i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
          return (
            <circle
              key={i}
              cx={cx + Math.cos(a) * size * 0.2}
              cy={cy + size * 0.03 + Math.sin(a) * size * 0.2}
              r={size * 0.032}
              style={{ fill: outlined ? color : 'var(--tck-face)' }}
            />
          );
        })}
      </g>
    );
  } else if (rank > 10) {
    const mw = w * 0.56;
    const mh = h * 0.6;
    const top = cy - mh / 2 + h * 0.02;
    const letter = w * 0.4;
    centre = (
      <g transform={framed}>
        <rect x={cx - mw / 2} y={top} width={mw} height={mh} rx={mw / 2} style={{ fill: color, opacity: 0.11 }} />
        <rect
          x={cx - mw / 2 + w * 0.035}
          y={top + w * 0.035}
          width={mw - w * 0.07}
          height={mh - w * 0.07}
          rx={mw / 2 - w * 0.035}
          style={{ fill: 'none', stroke: color, strokeWidth: Math.max(0.8, w * 0.016) }}
        />
        <Shape cx={cx} cy={top + mh * 0.31} size={w * 0.25}>
          {MOTIFS[rank as 11 | 12 | 13]}
        </Shape>
        <text x={cx} y={top + mh * 0.68 + (letter * DISPLAY_CAP) / 2} textAnchor="middle" dominantBaseline="alphabetic" className="tck-court" style={{ fontSize: letter }}>
          {label}
        </text>
      </g>
    );
  } else {
    const ace = rank === 1;
    const size = w * (ace ? 0.5 : big ? 0.4 : 0.42);
    const x = big && !ace ? w / 2 : cx;
    const y = big && !ace ? h * 0.46 : cy;
    centre = (
      <g transform={ace ? framed : undefined}>
        {ace && <circle cx={x} cy={y} r={w * 0.365} style={{ fill: 'none', stroke: color, strokeWidth: Math.max(0.8, w * 0.018), opacity: 0.75 }} />}
        <Shape d={SUIT_PATHS[suit!]} cx={x} cy={y} size={size} />
        {big && !ace && (
          <text x={x} y={y + size / 2 + h * 0.045 + w * 0.16 * DISPLAY_CAP} textAnchor="middle" dominantBaseline="alphabetic" className="tck-court" style={{ fontSize: w * 0.16 }}>
            {label}
          </text>
        )}
      </g>
    );
  }

  return (
    <svg className="tck-face" viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" aria-hidden="true" focusable="false" style={{ fill: color, color }}>
      {centre}
      <g transform={corner}>{index('near')}</g>
      {big && (
        <g transform={`rotate(180 ${w / 2} ${h / 2})`}>
          <g transform={corner}>{index('far')}</g>
        </g>
      )}
    </svg>
  );
}
