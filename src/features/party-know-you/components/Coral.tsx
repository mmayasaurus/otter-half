// The ten corals, drawn in code. Every piece stands on (0, 0) and grows upwards; a cluster places up to 24 of them.
// Raw colours live only here and in reef.css: this is the picture, not the interface.
import type { CSSProperties, JSX } from 'react';
import { AREA_IDS, stageOf } from '../areas';
import { SLOTS, fishFor, slotsFor } from '../reef';
import type { Slot } from '../reef';
import type { AreaId } from '../types';

/** Three tints and a shade per area. */
const TINTS: Record<Exclude<AreaId, 'us'>, readonly [string, string, string, string]> = {
  food: ['#f2a65a', '#f7bd7c', '#e98d47', '#b4602a'],
  comforts: ['#f5a3b5', '#f9bfca', '#ea879e', '#b9566e'],
  childhood: ['#f3c74f', '#f8d97c', '#e6b235', '#a97b16'],
  habits: ['#5dbfae', '#83d2c4', '#42a897', '#236f63'],
  favourites: ['#b28ae0', '#c9a9ec', '#9a70cf', '#6a4599'],
  peeves: ['#ef7a63', '#f59c89', '#de604a', '#a13a29'],
  dreams: ['#6fa8ec', '#95c0f4', '#548fd9', '#305f9f'],
  fears: ['#8fbf62', '#abd184', '#76a94a', '#4c7527'],
  play: ['#ee86c0', '#f5a8d2', '#dd69aa', '#9c3b73'],
};
/** The Us anemone, when somebody is not here yet. */
const LONELY = '#9fb0bd';

function Piece({ area, fill, shade, bend }: { area: AreaId; fill: string; shade: string; bend: number }): JSX.Element {
  const stroke = { fill: 'none', stroke: fill, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (area) {
    case 'food': // plate coral
      return (
        <>
          <path d="M-3 0 L-2 -20 L2 -20 L3 0Z" fill={shade} />
          <ellipse cx="0" cy="-10" rx="12" ry="4" fill={shade} />
          <ellipse cx="0" cy="-11.6" rx="12" ry="3.6" fill={fill} />
          <ellipse cx="2" cy="-20" rx="9.5" ry="3.6" fill={shade} />
          <ellipse cx="2" cy="-21.6" rx="9.5" ry="3.2" fill={fill} />
          <ellipse cx="-1" cy="-29" rx="6" ry="2.6" fill={fill} />
        </>
      );
    case 'comforts': // bubble coral
      return (
        <>
          <path d="M-12 0 Q-13 -13 -4 -14 Q6 -18 12 -7 Q13 -2 12 0Z" fill={shade} />
          <circle cx="-6" cy="-9" r="7.5" fill={fill} />
          <circle cx="6" cy="-8" r="6.5" fill={fill} />
          <circle cx="0" cy="-18" r="7" fill={fill} />
          <path d="M-9.5 -12 q1.5 -2.6 4 -2.6 M-3 -21.5 q1.5 -2.4 3.8 -2.4" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'childhood': // staghorn
      return (
        <>
          <path d="M0 0 V-34 M0 -10 Q-9 -14 -10 -25 M0 -15 Q8 -19 10 -30 M-6 -16 L-14 -20 M6 -21 L13 -22" {...stroke} strokeWidth="4.6" />
          <g fill="#fff" fillOpacity=".7"><circle cx="0" cy="-34" r="1.6" /><circle cx="-10" cy="-25" r="1.6" /><circle cx="10" cy="-30" r="1.6" /></g>
        </>
      );
    case 'habits': // tube coral
      return (
        <>
          {([[-7, 19], [6, 24], [0, 32]] as const).map(([x, h]) => (
            <g key={x}>
              <rect x={x - 4.5} y={-h} width="9" height={h} rx="3" fill={fill} />
              <ellipse cx={x} cy={-h} rx="5.2" ry="2.8" fill={fill} />
              <ellipse cx={x} cy={-h} rx="3.2" ry="1.5" fill={shade} />
            </g>
          ))}
        </>
      );
    case 'favourites': // sea fan
      return (
        <>
          <path d="M0 0 L0 -8 C-18 -12 -19 -34 -5 -38 C1 -40 5 -40 9 -36 C19 -28 13 -12 0 -8Z" fill={fill} fillOpacity=".78" />
          <path d="M0 0 V-37 M0 -9 Q-9 -16 -10 -31 M0 -9 Q8 -16 10 -29 M0 -14 Q-12 -17 -13 -23 M0 -14 Q9 -17 12 -20" fill="none" stroke={shade} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'peeves': // thorn coral
      return (
        <>
          <path d="M-13 0 L-15 -13 L-7 -7 L-7 -23 L-1 -10 L4 -28 L6 -9 L14 -18 L12 0Z" fill={fill} stroke={shade} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-4 -2 L-6 -14 M3 -2 L4 -17 M8 -1 L10 -10" stroke={shade} strokeWidth="1.2" strokeLinecap="round" />
        </>
      );
    case 'dreams': // sea whip
      return (
        <>
          <path d={`M0 0 Q${-bend} -14 0 -26 T${bend * 0.7} -50`} {...stroke} strokeWidth="3.6" />
          <path d={`M4 0 Q${bend} -10 6 -20 T9 -36`} {...stroke} stroke={shade} strokeWidth="2.8" />
          <g fill="#fff" fillOpacity=".8"><circle cx={bend * 0.7} cy="-50" r="2.4" /><circle cx="9" cy="-36" r="1.9" /></g>
        </>
      );
    case 'fears': // brain coral
      return (
        <>
          <path d="M-14 0 C-17 -17 -7 -24 1 -24 C10 -24 17 -14 14 0Z" fill={fill} />
          <path d="M-9 -4 q3 -5 0 -9 M-3 -3 q4 -4 1 -9 q-2 -4 1 -8 M4 -3 q3 -5 0 -9 q-1 -4 2 -7 M10 -4 q2 -4 0 -8" fill="none" stroke={shade} strokeWidth="1.7" strokeLinecap="round" />
        </>
      );
    case 'play': // finger coral
      return (
        <>
          <path d="M-8 0 Q-13 -9 -8 -17 Q-5 -21 -9 -26 M0 0 Q4 -10 0 -19 Q-3 -26 2 -34 M8 0 Q12 -7 8 -13 Q6 -18 11 -23" {...stroke} strokeWidth="6" />
          <path d="M1 -31 Q0 -29 -0.5 -27 M10 -21 Q9 -19.5 8.6 -17.5" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'us': // twin anemone: each half in one otter's colour, leaning towards the other
      return (
        <>
          <path d={`M0 0 Q${bend * 0.4} -13 ${bend} -24 M-3 0 Q-7 -11 ${bend - 7} -20 M3 0 Q7 -11 ${bend + 7} -21`} {...stroke} strokeWidth="4.4" />
          <g fill="#fff" fillOpacity=".85"><circle cx={bend} cy="-24" r="2.3" /><circle cx={bend - 7} cy="-20" r="2" /><circle cx={bend + 7} cy="-21" r="2" /></g>
        </>
      );
  }
}

/** The colours of the two members, in member order, so both phones draw the same reef. */
export interface ReefColors { left?: string; right?: string }

function paint(area: AreaId, slot: Slot, colors: ReefColors | undefined): [string, string] {
  if (area === 'us') {
    const own = slot.x < 0 ? colors?.left : colors?.right;
    return [own ?? LONELY, own ?? LONELY];
  }
  const t = TINTS[area];
  return [t[slot.tint], t[3]];
}

/** Three rocks, so that no two neighbours are alike: outline, light on top, and a tuft of seagrass beside or behind. */
const ROCKS = [
  { body: 'M-50 5 C-49 -7 -36 -10 -24 -8 C-12 -14 12 -13 22 -8 C36 -11 49 -6 50 5 C38 12 -38 12 -50 5Z', light: 'M-34 -3 q7 -4 15 -2 M10 -6 q9 -3 17 1', grass: -45, pebble: 41 },
  { body: 'M-45 5 C-50 -4 -40 -12 -28 -9 C-22 -18 -2 -18 6 -10 C16 -15 32 -12 36 -6 C47 -6 50 2 45 5 C34 12 -34 12 -45 5Z', light: 'M-22 -10 q8 -5 17 -2 M17 -7 q6 -3 12 0', grass: 42, pebble: -44 },
  { body: 'M-49 5 C-50 -3 -43 -8 -35 -7 C-26 -13 -10 -11 -3 -8 C8 -18 26 -16 32 -8 C45 -9 52 0 47 5 C36 12 -36 12 -49 5Z', light: 'M-31 -4 q6 -4 13 -2 M9 -10 q7 -4 14 0', grass: -36, pebble: 46 },
] as const;

function Rock({ area }: { area: AreaId }): JSX.Element {
  const at = AREA_IDS.indexOf(area);
  const rock = ROCKS[(at + Math.floor(at / 3)) % ROCKS.length]!; // shifted by one per row of the scene
  return (
    <>
      <g transform={`translate(${rock.grass} 4)`}>
        <path d="M-5 0 Q-9 -9 -6 -18 M0 0 Q3 -13 -1 -26 M5 0 Q10 -8 8 -15" className="ky-grass ky-sway" />
      </g>
      <path d={rock.body} className="ky-rock" />
      <path d="M-42 5 C-26 1 26 1 42 5 C30 11 -30 11 -42 5Z" className="ky-rock-shade" />
      <path d={rock.light} className="ky-rock-line" />
      <ellipse cx={rock.pebble} cy="8" rx="6.5" ry="3.6" className="ky-rock" />
    </>
  );
}

/** One area at its size. `fresh` = how many of the newest pieces sprout on arrival. */
export function CoralCluster({ area, pieces, fresh = 0, colors }: { area: AreaId; pieces: number; fresh?: number; colors?: ReefColors }): JSX.Element {
  const shown = Math.min(pieces, SLOTS);
  const slots = slotsFor(area).slice(0, shown).map((s, i) => ({ s, i })).sort((a, b) => a.s.y - b.s.y);
  return (
    <g data-cluster={area} data-pieces={pieces}>
      <Rock area={area} />
      <g className="ky-sway">
        {slots.map(({ s, i }) => {
          const [fill, shade] = paint(area, s, colors);
          const lean = area === 'us' ? (s.x < 0 ? 1 : -1) * Math.min(14, Math.abs(s.lean)) : s.lean;
          const bend = area === 'us' ? (s.x < 0 ? 7 : -7) : s.lean >= 0 ? 7 : -7;
          const isFresh = i >= shown - fresh;
          return (
            <g key={i} transform={`translate(${s.x} ${s.y}) rotate(${lean * 0.55}) scale(${s.size * 0.92})`}>
              <g className={isFresh ? 'ky-sprout' : undefined} style={isFresh ? { animationDelay: `${0.35 + (i - (shown - fresh)) * 0.14}s` } : undefined}>
                <Piece area={area} fill={fill} shade={shade} bend={bend} />
              </g>
            </g>
          );
        })}
      </g>
      {Array.from({ length: fishFor(pieces) }, (_, i) => (
        <g key={i} className="ky-fish" transform={`translate(0 ${-44 - (i % 3) * 12})`}>
          <g style={{ animationDelay: `${-i * 2.3}s` } as CSSProperties}>
            <path d="M-7 0 q6 -6 12 0 q-6 6 -12 0 M-7 0 l-5 -4 v8z" fill={TINTS[(['food', 'dreams', 'play', 'childhood', 'favourites'] as const)[i % 5]!][0]} />
            <circle cx="2" cy="-1" r="1" fill="#12303c" />
          </g>
        </g>
      ))}
    </g>
  );
}

/** One area on its own, for the top of its page. */
export function CoralPortrait({ area, pieces, colors }: { area: AreaId; pieces: number; colors?: ReefColors }): JSX.Element {
  return (
    <div className="ky-water overflow-hidden rounded-card" aria-hidden="true" data-stage={stageOf(pieces)}>
      <svg viewBox="-90 -78 180 100" className="block h-auto w-full" focusable="false">
        <path d="M-90 8 Q-40 0 10 7 T90 5 V22 H-90Z" className="ky-sand" />
        <g transform="translate(0 4) scale(1.18)"><CoralCluster area={area} pieces={pieces} colors={colors} /></g>
      </svg>
    </div>
  );
}

/** A single piece, as the picture beside an area's name. */
export function CoralGlyph({ area, colors }: { area: AreaId; colors?: ReefColors }): JSX.Element {
  const [fill, shade] = area === 'us' ? [colors?.left ?? LONELY, LONELY] : [TINTS[area][0], TINTS[area][3]];
  return (
    <svg width="40" height="40" viewBox="-28 -48 56 52" aria-hidden="true" focusable="false" className="flex-none">
      {area === 'us' ? (
        <>
          <g transform="translate(-8 0) scale(1.2)"><Piece area="us" fill={fill} shade={shade} bend={5} /></g>
          <g transform="translate(8 0) scale(1.2)"><Piece area="us" fill={colors?.right ?? LONELY} shade={shade} bend={-5} /></g>
        </>
      ) : <g transform={area === 'dreams' ? 'scale(.9)' : 'scale(1.15)'}><Piece area={area} fill={fill} shade={shade} bend={7} /></g>}
    </svg>
  );
}
