import type { JSX } from 'react';
import { AMBER, PAPER } from './palette';
import type { RegionPalette } from './palette';
import { vars } from './rig';
import type { WeatherId } from './types';

const each = <T,>(items: readonly T[], draw: (item: T, i: number) => JSX.Element): JSX.Element[] => items.map(draw);
/** Loop phases spread evenly, so nothing pulses in step. */
const lag = (i: number, n: number, ms: number): ReturnType<typeof vars> => vars({ '--rw-d': `${-Math.round((i * ms) / n)}ms` });

// Drops and flakes fall in pairs, far apart: one path and one loop for two of them keeps a busy field light.
const RAIN = ['M24 30l-4 13M204 78l-4 13', 'M58 84l-4 13M232 18l-4 13', 'M88 22l-4 13M258 100l-4 13', 'M118 66l-4 13M288 52l-4 13', 'M146 110l-4 13M342 26l-4 13', 'M176 34l-4 13M318 88l-4 13'] as const;
const SNOW = [['M30 26h0M206 14h0', 5.4], ['M66 74h0M170 44h0', 3.6], ['M104 18h0M238 80h0', 4.4], ['M138 92h0M270 36h0', 5.8], ['M306 96h0M338 52h0', 4]] as const;
const FLIES = [[38, 96], [84, 58], [126, 110], [160, 40], [210, 92], [248, 52], [296, 104], [332, 66]] as const;

/** At most a dozen flat shapes over the battle backdrop. */
export function Weather({ id, colors }: { id: WeatherId; colors: RegionPalette }): JSX.Element {
  const layer = (children: JSX.Element[]): JSX.Element => <g data-weather={id} strokeLinecap="round" fill="none">{children}</g>;
  if (id === 'fog') {
    return layer(each([['M-10 66H210', 24], ['M130 100H380', 30], ['M-20 132H170', 20]] as const, ([d, w], i) =>
      <path key={i} className="rw-wx-fog" style={lag(i, 3, 9000)} d={d} stroke={PAPER} strokeOpacity="0.22" strokeWidth={w} />));
  }
  if (id === 'drizzle') {
    return layer(each(RAIN, (d, i) => <path key={i} className="rw-wx-rain" style={lag((i * 5) % 6, 6, 1100)} d={d} stroke={colors.b} strokeWidth="2.400" />));
  }
  if (id === 'gusts') {
    return layer(each(['M20 40H150C172 40 172 20 156 20C146 20 144 30 152 32', 'M150 74H290C312 74 312 54 296 54C286 54 284 64 292 66', 'M10 104H110C128 104 128 88 115 88', 'M214 118H330C348 118 348 102 335 102'], (d, i) =>
      <path key={i} className="rw-wx-gust" style={lag(i, 4, 2400)} d={d} stroke={PAPER} strokeOpacity="0.75" strokeWidth="3" />));
  }
  if (id === 'sunbreak') {
    return layer(each(['M0 0H34L150 240H64Z', 'M54 0H104L262 240H184Z', 'M126 0H156L352 240H300Z'], (d, i) =>
      <path key={i} className="rw-wx-sun" style={lag(i, 3, 6000)} d={d} fill={AMBER} fillOpacity="0.14" />));
  }
  if (id === 'flurry') return layer(each(SNOW, ([d, w], i) => <path key={i} className="rw-wx-snow" style={lag((i * 3) % 5, 5, 5000)} d={d} stroke={PAPER} strokeWidth={w} />));
  return layer(each(FLIES, ([x, y], i) => <circle key={i} className="rw-wx-fly" style={vars({ '--rw-d': `${-i * 900}ms`, '--rw-t': `${4 + (i % 4)}s` })} cx={x} cy={y} r="2.600" fill={colors.c} />));
}
