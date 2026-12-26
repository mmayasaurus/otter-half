import type { JSX } from 'react';
import { AMBER, PAPER } from './palette';
import type { RegionPalette } from './palette';
import { vars } from './rig';
import type { WeatherId } from './types';

const each = <T,>(items: readonly T[], draw: (item: T, i: number) => JSX.Element): JSX.Element[] => items.map(draw);
/** Loop phases spread evenly, so nothing pulses in step. */
const lag = (i: number, n: number, ms: number): ReturnType<typeof vars> => vars({ '--rw-d': `${-Math.round((i * ms) / n)}ms` });

const RAIN = [[24, 30], [58, 84], [88, 22], [118, 66], [146, 110], [176, 34], [204, 78], [232, 18], [258, 100], [288, 52], [318, 88], [342, 26]] as const;
const SNOW = [[30, 26, 2.6], [66, 74, 1.8], [104, 18, 2.2], [138, 92, 3], [170, 44, 1.8], [206, 14, 2.8], [238, 80, 2], [270, 36, 2.6], [306, 96, 1.8], [338, 52, 2.4]] as const;
const FLIES = [[38, 96], [84, 58], [126, 110], [160, 40], [210, 92], [248, 52], [296, 104], [332, 66]] as const;

/** At most a dozen flat shapes over the battle backdrop. */
export function Weather({ id, colors }: { id: WeatherId; colors: RegionPalette }): JSX.Element {
  const layer = (children: JSX.Element[]): JSX.Element => <g data-weather={id} strokeLinecap="round" fill="none">{children}</g>;
  if (id === 'fog') {
    return layer(each([['M-10 66H210', 24], ['M130 100H380', 30], ['M-20 132H170', 20]] as const, ([d, w], i) =>
      <path key={i} className="rw-wx-fog" style={lag(i, 3, 9000)} d={d} stroke={PAPER} strokeOpacity="0.22" strokeWidth={w} />));
  }
  if (id === 'drizzle') {
    return layer(each(RAIN, ([x, y], i) => <path key={i} className="rw-wx-rain" style={lag((i * 5) % 12, 12, 1100)} d={`M${x} ${y}l-4 13`} stroke={colors.b} strokeWidth="2.400" />));
  }
  if (id === 'gusts') {
    return layer(each(['M20 40H150C172 40 172 20 156 20C146 20 144 30 152 32', 'M150 74H290C312 74 312 54 296 54C286 54 284 64 292 66', 'M10 104H110C128 104 128 88 115 88', 'M214 118H330C348 118 348 102 335 102'], (d, i) =>
      <path key={i} className="rw-wx-gust" style={lag(i, 4, 2400)} d={d} stroke={PAPER} strokeOpacity="0.75" strokeWidth="3" />));
  }
  if (id === 'sunbreak') {
    return layer(each(['M0 0H34L150 240H64Z', 'M54 0H104L262 240H184Z', 'M126 0H156L352 240H300Z'], (d, i) =>
      <path key={i} className="rw-wx-sun" style={lag(i, 3, 6000)} d={d} fill={AMBER} fillOpacity="0.14" />));
  }
  if (id === 'flurry') return layer(each(SNOW, ([x, y, r], i) => <circle key={i} className="rw-wx-snow" style={lag((i * 3) % 10, 10, 5000)} cx={x} cy={y} r={r} fill={PAPER} />));
  return layer(each(FLIES, ([x, y], i) => <circle key={i} className="rw-wx-fly" style={vars({ '--rw-d': `${-i * 900}ms`, '--rw-t': `${4 + (i % 4)}s` })} cx={x} cy={y} r="2.600" fill={colors.c} />));
}
