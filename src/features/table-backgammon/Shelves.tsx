// What this game draws on the kit's board itself: the two shelves with the checkers that are home and the point numbers under
// the pieces; dots, rings and a splash over them. Colours come from the board the member chose.
import { motion } from 'motion/react';
import type { ReactElement } from 'react';
import { cellCenter, useBoardLook, type Tone } from '@/kits/table-board-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { POINTS, cellAt, dotSpot, topSpot } from './board';
import { OFF, type Both } from './moves';

const [TOP, BOTTOM] = [80, 1200];
const BLADE = 500;
/** The rope down the middle: its two edges and the lay of its strands. */
const ROPE_X = 650;
const ROPE_R = 17;
const ROPE = [
  `M${ROPE_X - ROPE_R} ${TOP}V${BOTTOM}M${ROPE_X + ROPE_R} ${TOP}V${BOTTOM}`,
  ...Array.from({ length: 35 }, (_, i) => `M${ROPE_X - ROPE_R} ${TOP + 30 + i * 32}q${ROPE_R} -4 ${2 * ROPE_R} -26`),
].join('');
/** Dark points are kelp blades with a rib, light ones sandbars with grains, so shade is not all that tells them apart. */
const [RIBS, GRAINS] = [true, false].map((kelp) => POINTS.cells.filter((c) => c.shape === 'triangle' && Boolean(c.alt) !== kelp).map((c) => {
  const up = c.y > POINTS.height / 2 ? -1 : 1;
  const base = c.y - (BLADE / 2) * up;
  if (kelp) return `M${c.x} ${base + 12 * up}V${base + 455 * up}`;
  return [[-14, 60], [12, 128], [-8, 200], [6, 268], [-2, 340]].map(([dx, dy]) => `M${c.x + dx!} ${base + dy! * up}h0`).join('');
}).join('')) as [string, string];

const TONES: readonly [Tone, Tone] = ['dark', 'light'];
const LEFT = 40;
/** The number at the end of a shelf stands to the right of this. */
const RIGHT = 1190;
const WIDEST = 130;

export interface ShelvesProps {
  me: Seat;
  total: number;
  /** Checkers home, by seat. */
  home: readonly [number, number];
  /** Print the point numbers, for learners. */
  numbers: boolean;
  /** The winner's shelf glints from end to end. */
  shine: Seat | null;
}

/** For the board's `underlay`: in board units, turned by hand. */
export function Shelves({ me, total, home, numbers, shine }: ShelvesProps): ReactElement {
  const flip = me === 1;
  const { theme, style } = useBoardLook();
  const step = Math.min(WIDEST, (RIGHT - LEFT) / total);
  const shelf = (seat: Seat): ReactElement => {
    const mine = seat === me;
    const y = cellCenter(POINTS, cellAt(seat, OFF), flip)[1];
    // with numbers printed along the points, the slots keep to the outer half of the strip
    const height = numbers ? 34 : 50;
    const top = (numbers ? y + (mine ? 16 : -16) : y) - height / 2;
    const ink = style[TONES[seat]];
    return (
      <g key={seat} data-bg-shelf={seat} data-home={home[seat]}>
        {Array.from({ length: total }, (_, i) => {
          const full = i < home[seat];
          const box = { x: LEFT + i * step + 4, y: top, width: step - 8, height, rx: 10 };
          return full ? (
            <g key={i}>
              <rect {...box} fill={ink.body} stroke={ink.edge} strokeWidth={5} />
              {/* like the checkers themselves: one side is ringed, the other dotted */}
              {TONES[seat] === 'dark'
                ? <rect x={box.x + 14} y={box.y + height / 2 - 3} width={box.width - 28} height={6} rx={3} fill={ink.edge} />
                : <circle cx={box.x + box.width / 2} cy={box.y + height / 2} r={6} fill={ink.edge} />}
            </g>
          ) : <rect key={i} {...box} fill={theme.line} opacity={0.16} />;
        })}
        {home[seat] > 0 && (
          <text x={1246} y={top + height / 2} fontSize={numbers ? 38 : 44} fontWeight={800} textAnchor="middle" dominantBaseline="central" fill={theme.line}>{home[seat]}</text>
        )}
        {shine === seat && (
          <motion.rect
            y={top - 4} width={150} height={height + 8} rx={20} fill={style.light.body} opacity={0.6}
            initial={{ x: -150 }} animate={{ x: POINTS.width }} transition={{ duration: 0.6, ease: 'easeInOut' }}
          />
        )}
      </g>
    );
  };
  return (
    <g>
      <g fill="none" strokeLinecap="round" transform={flip ? `matrix(1 0 0 -1 0 ${POINTS.height})` : undefined}>
        <path d={RIBS} stroke={theme.ground} strokeWidth={5} opacity={0.45} />
        <path d={GRAINS} stroke={theme.line} strokeWidth={8} opacity={0.4} />
        <path d={ROPE} stroke={theme.line} strokeWidth={5} opacity={0.4} />
      </g>
      {shelf(me)}
      {shelf(otherSeat(me))}
      {numbers && (
        <g fontSize={36} fontWeight={700} textAnchor="middle" fill={theme.line}>
          {Array.from({ length: 24 }, (_, i) => {
            const [x, y] = cellCenter(POINTS, cellAt(me, i + 1), flip);
            return <text key={i} x={x} y={y > POINTS.height / 2 ? 1231 : 74}>{i + 1}</text>;
          })}
        </g>
      )}
    </g>
  );
}

export interface OverlayProps {
  me: Seat;
  pts: Both;
  /** My points with a checker that can move, for learners. */
  dots: readonly number[];
  /** Points a line is talking about. */
  rings: readonly number[];
  /** Somebody has just come in from the bar here. */
  splash: { cell: number; height: number; key: number } | null;
}

/** For the board's `overlay`: over the pieces, ignores touches. */
export function Overlay({ me, pts, dots, rings, splash }: OverlayProps): ReactElement {
  const flip = me === 1;
  const { theme } = useBoardLook();
  const them = pts[otherSeat(me)];
  const height = (own: number): number => pts[me][own]! || (own > 0 && own < 25 ? them[25 - own]! : 0);
  return (
    <svg viewBox={`0 0 ${POINTS.width} ${POINTS.height}`} aria-hidden="true" className="absolute inset-0 block size-full overflow-visible">
      {dots.map((own) => {
        const [x, y] = dotSpot(cellAt(me, own), height(own), flip);
        return <circle key={own} cx={x} cy={y} r={14} fill={theme.mark} stroke={theme.ground} strokeWidth={5} data-bg-dot={own} />;
      })}
      {rings.map((own) => {
        const [x, y] = topSpot(cellAt(me, own), height(own), flip);
        return (
          <g key={own} fill="none" data-bg-ring={own}>
            <circle cx={x} cy={y} r={52} stroke={theme.ground} strokeWidth={14} />
            <circle cx={x} cy={y} r={52} stroke={theme.mark} strokeWidth={8} />
          </g>
        );
      })}
      {splash && <Splash key={splash.key} at={topSpot(splash.cell, splash.height, flip)} colour={theme.mark} />}
    </svg>
  );
}

const Splash = ({ at: [cx, cy], colour }: { at: [number, number]; colour: string }): ReactElement => (
  <g fill="none" stroke={colour}>
    {[0, 0.09].map((delay) => (
      <motion.circle
        key={delay} cx={cx} cy={cy} strokeWidth={7}
        initial={{ r: 34, opacity: 0.8 }} animate={{ r: 88, opacity: 0 }} transition={{ duration: 0.45, delay, ease: 'easeOut' }}
      />
    ))}
  </g>
);
