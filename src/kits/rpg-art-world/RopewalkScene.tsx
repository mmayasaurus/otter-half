import type { JSX } from 'react';
import type { Id } from '@/kits/rpg-engine';
import { STATION_LABELS, describeRopewalk, npcLabel, stationLevel } from './describe';
import { STATION_IDS, uniqueIds } from './ids';
import { BustShapes, bustVars } from './NpcPortrait';
import { AMBER, INK, NIGHT_SKY, PAPER, ROPE, ROPE_SHADE, WOOD, WOOD_DARK, mix } from './palette';
import { Art, HIT_R, pressable, useLive } from './rig';
import { BRICK, GLASS, PERCHES, SAND, SEA, STATIONS, WALL } from './stations';
import type { RopewalkSceneProps, StationArtId } from './types';

const PIP = (x: number, y: number): string => `M${x - 2.6} ${y}a2.600 2.600 0 1 0 5.200 0a2.600 2.600 0 1 0 -5.200 0Z`;
const pips = (from: number, to: number): string => Array.from({ length: Math.max(0, to - from) }, (_, i) => PIP(71 + (from + i) * 8.5, 10.5)).join('');

function Bay({ id, level, lit, onStation }: { id: StationArtId; level: number; lit: boolean; onStation?(id: string): void }): JSX.Element {
  const { bay: [x, y, w, h], levels } = STATIONS[id];
  // Level 4 and 5 show everything that is drawn so far; the pips tell the rest.
  const things = levels.slice(0, level).flat();
  const label = `${STATION_LABELS[id]}, level ${level}`;
  return (
    <g transform={`translate(${x} ${y})`} data-station={id} data-level={level} {...(onStation ? pressable(label, () => onStation(id)) : {})}>
      <rect width={w} height={h} fill={id === 'glasshouse' ? mix(GLASS, PAPER, 30) : WALL} />
      <rect y={h - 7} width={w} height="7" fill={id === 'glasshouse' ? ROPE_SHADE : WOOD} />
      {things.map((t, i) => (
        <path key={i} d={t.d} className={t.m} fill={t.w ? 'none' : t.c} stroke={t.w ? t.c : undefined} strokeWidth={t.w} strokeLinecap="round" strokeLinejoin="round" opacity={t.o} />
      ))}
      <text x="6" y="14" fontSize="10" fill={INK}>{STATION_LABELS[id]}</text>
      <path d={pips(0, level)} fill={INK} data-pips={level} />
      {level < 5 && <path d={pips(level, 5)} fill="none" stroke={INK} strokeOpacity="0.55" />}
      {lit && <rect className="rw-pulse" data-highlight="" x="2" y="2" width={w - 4} height={h - 4} rx="5" fill="none" stroke={AMBER} strokeWidth="4" />}
      {onStation && <path className="rw-ring" d={`M4 4H${w - 4}V${h - 4}H4Z`} fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="round" />}
      {onStation && <path className="rw-ring" d={`M4 4H${w - 4}V${h - 4}H4Z`} fill="none" stroke={PAPER} strokeWidth="2.400" strokeLinejoin="round" />}
    </g>
  );
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
function Visitor({ npcId, at: [x, y], onGuest }: { npcId: Id; at: readonly [number, number]; onGuest?(id: Id): void }): JSX.Element {
  return (
    <g data-visitor={npcId} {...(onGuest ? pressable(cap(npcLabel(npcId)), () => onGuest(npcId)) : {})}>
      {onGuest && <circle cx={x} cy={y} r={HIT_R} fill="transparent" data-hit="" />}
      {onGuest && <circle className="rw-ring" cx={x} cy={y} r="19" fill={PAPER} stroke={INK} strokeWidth="2" />}
      <g transform={`translate(${x - 14} ${y - 14}) scale(0.4375)`} style={bustVars(npcId, 'pebble-harbor')}><BustShapes npcId={npcId} regionId="pebble-harbor" /></g>
    </g>
  );
}

/** Two of ours, and one for everyone who moved in. */
function Mugs({ count }: { count: number }): JSX.Element {
  const xs = Array.from({ length: count }, (_, i) => 242 + i * 8);
  return (
    <g data-mugs={count}>
      <path d={xs.map((x) => `M${x} 207h5v6c0 1-.5 1.500-1.500 1.500h-2c-1 0-1.500-.5-1.500-1.500Z`).join('')} fill={PAPER} />
      <path d={xs.map((x) => `M${x + 5} 208.500c2.400 0 2.400 3.500 0 3.500`).join('')} fill="none" stroke={PAPER} strokeWidth="1.200" />
      <path d={xs.map((x) => `M${x} 210.500h5`).join('')} stroke={AMBER} strokeWidth="1.600" />
    </g>
  );
}

const PEBBLES = [[20, 284, 9], [52, 291, 6], [84, 283, 7], [121, 290, 9], [158, 283, 6], [190, 291, 8], [226, 284, 7], [262, 291, 6], [294, 284, 9], [330, 290, 7]] as const;

export function RopewalkScene(p: RopewalkSceneProps): JSX.Element {
  const visitors = uniqueIds(p.guests).slice(0, PERCHES.length);
  return (
    <Art p={p} label={describeRopewalk(p)} box={[360, 300]} live={useLive(p.still)} clip role={p.onStation || p.onGuest ? 'group' : 'img'}>
      <rect width="360" height="300" fill={SAND} />
      <path d="M0 214C60 206 300 206 360 214V272H0Z" fill={SEA} />
      <path d="M296 22c-3 -6 4 -10 9 -7c3 -8 16 -8 18 0c7 -3 14 3 11 7Z" fill={PAPER} opacity="0.7" />
      <path d="M0 270H360V300H0Z" fill={mix(SAND, INK, 16)} />
      <path d={PEBBLES.map(([x, y, r]) => `M${x - r} ${y}a${r} ${r * 0.62} 0 1 0 ${2 * r} 0a${r} ${r * 0.62} 0 1 0 ${-2 * r} 0Z`).join('')} fill={mix(SAND, PAPER, 30)} />
      <path d="M236 80V56L348 76V80Z" fill={GLASS} />
      <path d="M236 57L348 77M264 62V80M292 67V80M320 72V80" fill="none" stroke={PAPER} strokeWidth="3" strokeLinecap="round" />
      <path d="M4 81L28 42H214L240 81Z" fill={BRICK} />
      <path d="M21 55H222M13 68H231" stroke={mix(BRICK, INK, 20)} strokeWidth="2" />
      <path d="M-4 16L124 30" stroke={ROPE_SHADE} strokeWidth="4.600" />
      <path d="M-4 16L124 30" stroke={ROPE} strokeWidth="2.600" />
      <path d="M96 74L126 26L156 74Z" fill={mix(BRICK, INK, 26)} />
      <path d="M102 74L126 36L150 74Z" fill={WALL} />
      <g transform="translate(126 58)">
        <g className="rw-self rw-wheel">
          <path d="M-13 0a13 13 0 1 0 26 0a13 13 0 1 0 -26 0Z" fill="none" stroke={WOOD_DARK} strokeWidth="3.200" />
          <path d="M-13 0H13M0 -13V13M-9 -9L9 9M-9 9L9 -9" stroke={WOOD} strokeWidth="2" />
        </g>
        <path d="M-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z" fill={ROPE} />
      </g>
      {STATION_IDS.map((id) => <Bay key={id} id={id} level={stationLevel(p.stations, id)} lit={p.highlight === id} onStation={p.onStation} />)}
      <path d="M8 170H352M12 80H348M12 78V270M124 80V270M236 80V270M348 80V270M8 270H352" fill="none" stroke={WOOD_DARK} strokeWidth="5" strokeLinecap="round" pointerEvents="none" />
      <Mugs count={2 + visitors.length} />
      {visitors.map((g, i) => <Visitor key={g} npcId={g} at={PERCHES[i]!} onGuest={p.onGuest} />)}
      <rect width="360" height="300" fill={NIGHT_SKY} style={{ opacity: 'var(--rw-dusk)' }} pointerEvents="none" />
    </Art>
  );
}
