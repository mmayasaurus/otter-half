// Everything drawn on the chart: boats, fog, and what a pebble does when it comes down. All of it is inline SVG in board
// units (one cell is 100 wide), in the inks of the member's own board theme.
import { useLayoutEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useBoardLook } from '@/kits/table-board-kit';
import type { Seat } from '@/kits/table-core-kit';
import { SIZE } from './fleet';

export const VIEW_BOX = `0 0 ${SIZE * 100} ${SIZE * 100}`;
export const centre = (cell: number): [number, number] => [(cell % SIZE) * 100 + 50, Math.floor(cell / SIZE) * 100 + 50];
/** The member's own boats are dark or light by seat, as the pieces of every other board game here. */
const toneOf = (owner: Seat): 'dark' | 'light' => (owner === 0 ? 'dark' : 'light');

/** Plays keyframes once when the element appears; a phone without Web Animations simply shows the end. */
function useEntrance<T extends SVGElement>(frames: Keyframe[], options: KeyframeAnimationOptions): RefObject<T | null> {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const run = ref.current?.animate?.(frames, { fill: 'both', ...options });
    return () => run?.cancel();
    // the element is keyed by what it shows, so one entrance per mount is right
  }, []);
  return ref;
}

const FADE: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];
const QUICK: KeyframeAnimationOptions = { duration: 150, easing: 'ease-out' };

export function Enter({ frames, options, children }: { frames: Keyframe[]; options: KeyframeAnimationOptions; children: ReactNode }): ReactElement {
  const reduced = useReducedMotion();
  const ref = useEntrance<SVGGElement>(reduced ? FADE : frames, reduced ? QUICK : options);
  return <g ref={ref}>{children}</g>;
}

// ---- boats ---------------------------------------------------------------------------------------------------

/** Seen from the crow's nest: round bow to the left, one mast for every two spaces. Drawn from (0,−50) to (len × 100, 50). */
const hull = (len: number, inset = 0): string => {
  const [bow, stern, half] = [11 + inset, len * 100 - 13 - inset, 31 - inset];
  return `M${stern} ${-half + 5}Q${stern + 6} 0 ${stern} ${half - 5}L${bow + 62} ${half}Q${bow} ${half - 4} ${bow} 0Q${bow} ${-half + 4} ${bow + 62} ${-half}Z`;
};

const FLAG = 'M0 0Q14 -9 25 -3T46 -8L42 8Q32 14 22 9T0 13Z';

export interface BoatProps {
  len: number;
  at: number;
  dir: number;
  owner: Seat;
  sunk?: boolean;
  selected?: boolean;
  /** Only an outline of where it would land. */
  outline?: 'free' | 'blocked';
  /** Ink the outline in and settle, once. */
  settling?: boolean;
  faded?: boolean;
  /** Moved with the finger, in board units. */
  shift?: readonly [number, number];
}

export function BoatShape({ len, at, dir, owner, sunk, selected, outline, settling, faded, shift }: BoatProps): ReactElement {
  const { theme, style } = useBoardLook();
  const reduced = useReducedMotion();
  const ink = style[toneOf(owner)];
  const [x, y] = centre(at);
  const place = dir === 1 ? `translate(${x} ${y - 50}) rotate(90)` : `translate(${x - 50} ${y})`;
  if (outline) {
    return (
      <path
        transform={place} d={hull(len)} fill={outline === 'free' ? theme.mark : theme.ground} fillOpacity={outline === 'free' ? 0.12 : 0.6} stroke={outline === 'free' ? theme.mark : theme.alert}
        strokeWidth={outline === 'free' ? 5 : 8} strokeDasharray={outline === 'free' ? '16 11' : '3 15'} strokeLinecap="round" data-landing={outline}
      />
    );
  }
  const masts = Array.from({ length: Math.floor(len / 2) }, (_, i) => 100 + i * 200);
  const middle = len * 50;
  const still = reduced || !settling;
  return (
    <g transform={shift ? `translate(${shift[0]} ${shift[1]}) ${place}` : place} opacity={faded ? 0.25 : 1} data-boat={`${len},${at},${dir}`}>
      <g transform={sunk ? `translate(0 5) rotate(4 ${middle} 0)` : undefined} opacity={sunk ? 0.78 : 1}>
        <Settle still={still} middle={middle}>
          <path d={hull(len)} transform="translate(0 6)" fill={theme.well} opacity={0.3} />
          <path d={hull(len)} fill={ink.body} stroke={theme.line} strokeWidth={5} strokeLinejoin="round" />
          <path d={hull(len, 9)} fill={ink.shade} stroke={ink.edge} strokeWidth={2.5} strokeLinejoin="round" />
          <path d={Array.from({ length: len - 1 }, (_, i) => `M${(i + 1) * 100} -21V21`).join('')} stroke={ink.edge} strokeWidth={3} opacity={0.55} />
          <path d={`M${40} -8H${len * 100 - 34}M${40} 8H${len * 100 - 34}`} stroke={ink.edge} strokeWidth={1.6} opacity={0.35} />
          {masts.map((m) => (
            <g key={m} transform={`translate(${m} 0)`}>
              <path d={FLAG} transform={dir === 1 ? 'rotate(-90)' : undefined} fill={ink.edge} stroke={theme.line} strokeWidth={2.5} strokeLinejoin="round" />
              <circle r={8} fill={ink.body} stroke={ink.edge} strokeWidth={3.5} />
            </g>
          ))}
        </Settle>
      </g>
      {selected && (
        <path d={hull(len, -7)} fill="none" stroke={theme.mark} strokeWidth={7} strokeDasharray="13 7" strokeLinecap="round" data-selected-boat="" />
      )}
      {sunk && (
        <g fill="none" stroke={theme.mark} strokeWidth={3.5} opacity={0.75}>
          <circle cx={middle - 14} cy={-37} r={6} />
          <circle cx={middle + 4} cy={-45} r={3.5} />
        </g>
      )}
    </g>
  );
}

function Settle({ still, middle, children }: { still: boolean; middle: number; children: ReactNode }): ReactElement {
  return still ? <g>{children}</g> : (
    <Enter
      frames={[
        { opacity: 0, transform: 'rotate(-5deg) scale(1.1)' }, { opacity: 1, transform: 'rotate(3deg) scale(1.04)', offset: 0.45 },
        { opacity: 1, transform: 'rotate(-1.5deg) scale(0.99)', offset: 0.75 }, { opacity: 1, transform: 'none' },
      ].map((f) => ({ ...f, transformOrigin: `${middle}px 0px` }))}
      options={{ duration: 620, easing: 'ease-out' }}
    >
      {children}
    </Enter>
  );
}

/** A side view for the strip: `len` spaces long, `len` ÷ 2 sails. */
export function Silhouette({ len, sunk, px = 11 }: { len: number; sunk: boolean; px?: number }): ReactElement {
  const w = len * 20;
  const masts = Array.from({ length: Math.floor(len / 2) }, (_, i) => w / 2 + (i - (Math.floor(len / 2) - 1) / 2) * 34);
  return (
    <svg viewBox={`-2 -2 ${w + 4} 44`} width={len * px} height={(len * px * 44) / (w + 4)} aria-hidden="true" className="block overflow-visible">
      <g transform={sunk ? `rotate(8 ${w / 2} 30)` : undefined} fill="currentColor" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
        <path d={`M2 25H${w - 3}L${w - 8} 37Q${w / 2} 40 14 37Q5 34 2 25Z`} strokeWidth={2} />
        {masts.map((m) => <path key={m} d={`M${m} 24V3M${m + 3} 5Q${m + 15} 12 ${m + 4} 20Z`} strokeWidth={2.4} />)}
      </g>
      {sunk && <path d={`M-1 33L${w + 1} 9`} stroke="currentColor" strokeWidth={4} strokeLinecap="round" />}
    </svg>
  );
}

// ---- fog -----------------------------------------------------------------------------------------------------

/** Three puffs, chosen by the cell, so both phones and every render agree. Centred on the cell. */
const PUFFS = [
  'M-44 18C-54 2 -40 -14 -26 -11C-22 -32 6 -37 14 -20C32 -28 50 -12 42 3C54 14 44 31 28 27C18 39 -8 39 -16 28C-28 35 -42 30 -44 18Z',
  'M-46 6C-48 -14 -28 -22 -18 -14C-8 -36 22 -34 26 -15C44 -16 52 4 42 14C44 30 22 38 10 28C-2 40 -26 36 -28 24C-40 24 -47 16 -46 6Z',
  'M-42 22C-54 10 -48 -8 -34 -10C-34 -28 -10 -36 2 -23C16 -36 40 -26 38 -8C52 0 48 22 34 24C26 36 4 36 -4 27C-16 38 -36 34 -42 22Z',
] as const;
const WISPS = ['M-24 8Q-8 -2 8 6T32 4', 'M-28 2Q-12 12 4 3T30 8', 'M-26 6Q-10 -4 6 4T28 0'] as const;

export function Fog({ cells, lifting }: { cells: readonly number[]; lifting: boolean }): ReactElement {
  const { theme } = useBoardLook();
  const reduced = useReducedMotion();
  return (
    <g data-fog={cells.length} pointerEvents="none">
      {cells.map((cell) => {
        const [x, y] = centre(cell);
        const wave = reduced ? 0 : (cell % SIZE + Math.floor(cell / SIZE)) * 28;
        return (
          <g
            key={cell} transform={`translate(${x} ${y})`}
            style={lifting ? { opacity: 0, transition: `opacity ${reduced ? 150 : 200}ms ease-out ${wave}ms` } : undefined}
          >
            <rect x={-50} y={-50} width={100} height={100} fill={theme.well} opacity={0.62} />
            <path d={PUFFS[cell % 3]!} fill={theme.ground} opacity={0.82} />
            <path d={WISPS[cell % 3]!} fill="none" stroke={theme.well} strokeWidth={4} strokeLinecap="round" opacity={0.4} />
          </g>
        );
      })}
    </g>
  );
}

/** The kit's own coordinates lie under the fog, so the edge cells get theirs again on top. */
export function EdgeNames({ cells }: { cells: readonly number[] }): ReactElement {
  const { theme } = useBoardLook();
  const foggy = new Set(cells);
  const text = { fontSize: 25, fontWeight: 800, fill: theme.line, stroke: theme.ground, strokeWidth: 6, paintOrder: 'stroke', strokeLinejoin: 'round', className: 'font-body' } as const;
  return (
    <g>
      {Array.from({ length: SIZE }, (_, i) => i).map((i) => (
        <g key={i}>
          {foggy.has((SIZE - 1) * SIZE + i) && <text {...text} x={i * 100 + 94} y={SIZE * 100 - 7} textAnchor="end">{String.fromCharCode(97 + i)}</text>}
          {foggy.has(i * SIZE) && <text {...text} x={6} y={i * 100 + 24}>{SIZE - i}</text>}
        </g>
      ))}
    </g>
  );
}

// ---- pebbles -------------------------------------------------------------------------------------------------

/** Centred on (0,0) in a 100-unit box, like every piece of the board kit. */
export function PebbleShape(): ReactElement {
  const { theme } = useBoardLook();
  return (
    <g>
      <path d="M-24 5C-26 -12 -8 -22 8 -19C23 -16 29 -2 24 10C19 21 -4 24 -14 19C-20 16 -24 12 -24 5Z" fill={theme.mark} stroke={theme.ground} strokeWidth={5} strokeLinejoin="round" />
      <path d="M-12 -6Q-3 -13 8 -11" fill="none" stroke={theme.ground} strokeWidth={4} strokeLinecap="round" opacity={0.75} />
    </g>
  );
}

export const FLIGHT_MS = 260;

export type Fx =
  | { t: 'placed' }
  | { t: 'gather'; mine: boolean; left: number }
  | { t: 'flight'; mine: boolean; cell: number; left: number }
  | { t: 'land'; mine: boolean; cell: number; hit: boolean; left: number }
  | { t: 'sunk'; boat: number; len: number; at: number; dir: 0 | 1; name: number }
  | { t: 'reply'; seat: Seat }
  | { t: 'over' };

/** My pebbles come from my side of the table, my partner's from the far side. */
const handY = (mine: boolean): number => (mine ? SIZE * 100 + 12 : -12);

function InHand({ mine, left }: { mine: boolean; left: number }): ReactElement {
  return (
    <Enter frames={[{ opacity: 0, transform: `translateY(${mine ? 40 : -40}px)` }, { opacity: 1, transform: 'none' }]} options={{ duration: 180, easing: 'ease-out' }}>
      {Array.from({ length: left }, (_, i) => (
        <g key={i} transform={`translate(${400 + (i - (left - 1) / 2) * 62} ${handY(mine)}) scale(0.85)`}><PebbleShape /></g>
      ))}
    </Enter>
  );
}

function Flight({ cell, mine, ms }: { cell: number; mine: boolean; ms: number }): ReactElement | null {
  const reduced = useReducedMotion();
  const [x, y] = centre(cell);
  if (reduced) return null;
  const fromY = handY(mine);
  const high = Math.min(y, fromY) - 90;
  return (
    <Enter
      frames={[
        { transform: `translate(400px, ${fromY}px) scale(0.85)`, easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' },
        { transform: `translate(${(400 + x) / 2}px, ${Math.max(high, -60)}px) scale(1.5)`, offset: 0.55, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
        { transform: `translate(${x}px, ${y}px) scale(0.7)` },
      ]}
      options={{ duration: ms }}
    >
      <PebbleShape />
    </Enter>
  );
}

function Landing({ cell, hit, foggy }: { cell: number; hit: boolean; foggy: boolean }): ReactElement {
  const { theme } = useBoardLook();
  const [x, y] = centre(cell);
  const part = (side: -1 | 1): ReactElement => (
    <Enter frames={[{ opacity: 0.85, transform: 'none' }, { opacity: 0, transform: `translate(${side * 46}px, -14px) scale(0.7)` }]} options={{ duration: 340, easing: 'ease-out' }}>
      <path d={PUFFS[cell % 3]!} transform="scale(0.72)" fill={theme.ground} />
    </Enter>
  );
  const ring = (delay: number, size: number): ReactElement => (
    <Enter frames={[{ opacity: 0, transform: 'scale(0.2)' }, { opacity: 0.95, offset: 0.2 }, { opacity: 0, transform: 'scale(1)' }]} options={{ duration: 380, delay, easing: 'ease-out' }}>
      <circle r={size} fill="none" stroke={theme.mark} strokeWidth={5} />
    </Enter>
  );
  return (
    <g transform={`translate(${x} ${y})`} data-landed={hit ? 'hit' : 'miss'}>
      {foggy && <>{part(-1)}{part(1)}</>}
      {ring(0, hit ? 48 : 64)}
      {!hit && ring(70, 46)}
      {hit && (
        <Enter
          frames={[{ opacity: 0, transform: 'translateY(6px) scale(0.6)' }, { opacity: 1, transform: 'translateY(-46px) scale(1.1)', offset: 0.35 }, { opacity: 1, transform: 'translateY(-50px) scale(1)', offset: 0.8 }, { opacity: 0, transform: 'translateY(-56px)' }]}
          options={{ duration: 620, easing: 'ease-out' }}
        >
          <text
            textAnchor="middle" x={cell % SIZE === 0 ? 22 : cell % SIZE === SIZE - 1 ? -22 : 0} y={cell < SIZE ? 104 : 0} fontSize={44} fontWeight={800} fill={theme.alert} stroke={theme.ground}
            strokeWidth={9} paintOrder="stroke" strokeLinejoin="round" className="font-display"
          >
            plonk
          </text>
        </Enter>
      )}
    </g>
  );
}

/** The crew leaves in the dinghy, dry, unhurried, and with the teapot. */
function Crew({ at, len, dir }: { at: number; len: number; dir: 0 | 1 }): ReactElement | null {
  const { theme, style } = useBoardLook();
  const reduced = useReducedMotion();
  if (reduced) return null;
  const [ax, ay] = centre(at);
  const x = dir === 0 ? ax + (len - 1) * 50 : ax;
  const y = dir === 1 ? ay + (len - 1) * 50 : ay;
  const way = x > 400 ? -1 : 1;
  const down = y < 160 ? 70 : -70;
  return (
    <g transform={`translate(${x} ${y + down})`} data-crew="">
      <Enter
        frames={[{ opacity: 0, transform: 'none' }, { opacity: 1, transform: `translate(${way * 24}px, -4px) rotate(-3deg)`, offset: 0.2 }, { opacity: 1, transform: `translate(${way * 130}px, 4px) rotate(3deg)`, offset: 0.75 }, { opacity: 0, transform: `translate(${way * 190}px, 0px)` }]}
        options={{ duration: 1500, easing: 'linear' }}
      >
        <g transform={`scale(${way} 1)`} strokeLinejoin="round" strokeLinecap="round">
          <path d="M-46 4H48Q42 28 20 28H-22Q-42 28 -46 4Z" fill={style.light.body} stroke={theme.line} strokeWidth={5} />
          {[-24, 4].map((cx) => (
            <g key={cx} fill={style.light.edge} stroke={theme.ground} strokeWidth={3}>
              <circle cx={cx - 9} cy={-20} r={5} /><circle cx={cx + 9} cy={-20} r={5} />
              <circle cx={cx} cy={-10} r={14} />
              <path d={`M${cx - 4} -10h.1M${cx + 5} -10h.1`} strokeWidth={5} />
            </g>
          ))}
          <path d="M26 2Q22 -14 34 -15Q46 -14 42 2ZM44 -8L54 -14M34 -15V-19" fill={theme.ground} stroke={theme.line} strokeWidth={4} />
          <path d="M-6 0L-34 34" stroke={theme.line} strokeWidth={6} />
        </g>
      </Enter>
    </g>
  );
}

function Lantern(): ReactElement {
  const { theme, style } = useBoardLook();
  return (
    <Enter
      frames={[{ opacity: 0, transform: 'translate(60px, 250px) rotate(24deg)' }, { opacity: 1, transform: 'translate(260px, 330px) rotate(-14deg)', offset: 0.4 }, { opacity: 1, transform: 'translate(560px, 300px) rotate(16deg)', offset: 0.8 }, { opacity: 0, transform: 'translate(740px, 250px) rotate(-6deg)' }]}
      options={{ duration: 900, easing: 'ease-in-out' }}
    >
      <circle cy={62} r={150} fill={theme.wellMark} opacity={0.3} />
      <circle cy={62} r={84} fill={theme.wellMark} opacity={0.4} />
      <g stroke={theme.line} strokeWidth={6} strokeLinejoin="round" fill={style.light.body}>
        <path d="M0 0V26M-20 26H20L26 40H-26Z" />
        <path d="M-24 40H24L20 88H-20Z" fill={theme.wellMark} />
        <path d="M-26 88H26V98H-26Z" />
      </g>
    </Enter>
  );
}

/** Five anchors go in along the edge, always at the same five places: nothing to read into it. */
function AnchorRipples(): ReactElement {
  const { theme } = useBoardLook();
  return (
    <g fill="none" stroke={theme.mark} strokeWidth={6} data-anchors="">
      {[100, 250, 400, 550, 700].map((x, i) => (
        <g key={x} transform={`translate(${x} 22)`}>
          <Enter frames={[{ opacity: 0, transform: 'scale(0.2)' }, { opacity: 1, offset: 0.3 }, { opacity: 0, transform: 'scale(1.4)' }]} options={{ duration: 380, delay: i * 45, easing: 'ease-out' }}>
            <circle r={18} /><circle r={34} opacity={0.6} />
          </Enter>
        </g>
      ))}
    </g>
  );
}

/** One thing that happens on the chart of `owner`. Landings and crews outlive their step, so they are kept in a list. */
export interface FxItem {
  id: number;
  owner: Seat;
  fx: Fx;
}

export function FxLayer({ items, pace, foggy }: { items: readonly FxItem[]; pace: number; foggy: boolean }): ReactElement | null {
  const now = items.at(-1);
  if (!now) return null;
  const { fx } = now;
  return (
    <svg viewBox={VIEW_BOX} aria-hidden="true" className="absolute inset-0 block size-full overflow-visible" data-fx={fx.t}>
      {(fx.t === 'gather' || fx.t === 'flight' || fx.t === 'land') && <InHand mine={fx.mine} left={fx.left} />}
      {items.map(({ id, fx: it }) => (
        <g key={id}>
          {it.t === 'placed' && <AnchorRipples />}
          {it.t === 'flight' && it === fx && <Flight cell={it.cell} mine={it.mine} ms={FLIGHT_MS * pace} />}
          {it.t === 'land' && <Landing cell={it.cell} hit={it.hit} foggy={foggy} />}
          {it.t === 'sunk' && <Crew at={it.at} len={it.len} dir={it.dir} />}
          {it.t === 'reply' && <Lantern />}
        </g>
      ))}
    </svg>
  );
}
