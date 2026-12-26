import { useEffect, useMemo, useState } from 'react';
import type { JSX } from 'react';
import type { Id } from '@/kits/rpg-engine';
import { describeWorldMap, islandName, knownIslands, knownLines } from './describe';
import { REGION_IDS, SAG_SLACK, SAG_SNUG, WORLD_LAYOUT, blobPath, clamp, lineCurve, r1 } from './geom';
import type { Spot } from './geom';
import { own } from './ids';
import { AMBER, INK, LINE_SLACK, NIGHT_SEA, NIGHT_SKY, PAPER, islandFill, luma, mix, regionPalette } from './palette';
import { Motif } from './RegionBackdrop';
import { Art, HIT_R, pressable, useAwake, useBeats, useLive, useMorph, vars } from './rig';
import { cut } from './text';
import type { IslandState, MotifId, RegionId, WorldMapIsland, WorldMapProps, WorldMapStar } from './types';

/** One line takes this long to light, start to finish. */
export const LIT_MS = 1600;
const LIT_FADE_MS = 300;
const FAR = mix(NIGHT_SEA, PAPER, 18);
const WAVE = mix(NIGHT_SEA, PAPER, 10);
const RIPPLES = [[30, 152], [104, 160], [232, 176], [22, 196], [204, 246], [320, 262], [26, 292], [158, 268], [262, 326], [40, 362], [150, 360], [238, 440]] as const;
const RIPPLE_PATH = RIPPLES.map(([x, y]) => `M${x} ${y}q9 -6 18 0`).join('');
/** Where the boat rides beside each island: clear of the lines and of every label. */
const BERTH: Record<RegionId, readonly [number, number]> = {
  'pebble-harbor': [-42, 2], 'greenhush': [2, -36], 'the-mutterings': [38, -2], 'tin-whistle-cliffs': [40, -4], 'ledger-shoals': [-40, 8],
  'emberglass-springs': [-38, 2], 'the-becalm': [-25, -29], 'winterline': [40, 12], 'belowdecks': [6, -34], 'the-first-mooring': [-42, 2],
};
const STATE_WORDS: Record<IslandState, string> = { far: 'far off', reachable: 'within reach', current: 'you are here', tied: 'tied' };
const SPARK = 'M0 -5L1.3 -1.300L5 0L1.300 1.300L0 5L-1.300 1.300L-5 0L-1.300 -1.300Z';

/** The most a star's name may take: two of them fit side by side between the slots. */
const STAR_ROOM = 112;
const keyOf = (l: { from: Id; to: Id }): string => `${l.from}>${l.to}`;
const spot = (id: Id): Spot => WORLD_LAYOUT[id as RegionId];

/** The emblem colour: the region's forms, or whichever other colour shows best when those are the fill. */
function emblemColor(id: Id): string {
  const { a, b, c } = regionPalette(id);
  const fill = luma(islandFill(id));
  const far = (x: string): number => Math.abs(luma(x) - fill);
  if (far(b) >= 40) return b;
  return far(a) >= far(c) ? a : c;
}

function Boat({ id, lanterns }: { id: RegionId; lanterns: 1 | 2 }): JSX.Element {
  const at = spot(id);
  const [dx, dy] = BERTH[id];
  const lights = lanterns === 2 ? [-6.5, 6.5] : [0];
  return (
    <g transform={`translate(${at.x + dx} ${at.y + dy})`} data-boat={lanterns}>
      <g className="rw-self rw-afloat">
        <path d={lights.map((x) => `M${x - 8} -4a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z`).join('')} fill={AMBER} opacity="0.22" />
        <path d={lights.map((x) => `M${x} 5V-3`).join('')} stroke={PAPER} strokeWidth="1.400" />
        <path d="M-13 3H13L9 10H-9Z" fill={PAPER} />
        <path d={lights.map((x) => `M${x} -4h0`).join('')} stroke={AMBER} strokeWidth="6" strokeLinecap="round" data-lantern="" />
      </g>
    </g>
  );
}

function Island({ i, lanterns, pulse, onIsland }: {
  i: WorldMapIsland & { given: Id }; lanterns: 1 | 2; /** Delay in ms of the one pulse while a line to it lights. */ pulse?: number; onIsland?(id: Id): void;
}): JSX.Element {
  const id = i.regionId as RegionId;
  const { x, y, r } = spot(id);
  const far = i.state === 'far';
  // Winterline's pennant flies the other way, clear of the next island's name.
  const side = id === 'winterline' ? -1 : 1;
  const blob = useMemo(() => blobPath(id, x, y, r), [id, x, y, r]);
  const label = `${islandName(i)}, ${own(STATE_WORDS, i.state) ?? STATE_WORDS.far}${i.state === 'tied' && i.flag ? ', flag up' : ''}`;
  // A name may be as wide as the way to the nearer edge of the map allows.
  const room = 2 * Math.min(x, 360 - x) - 4;
  return (
    <g data-island={id} data-state={i.state} {...(onIsland ? pressable(label, () => onIsland(i.given)) : {})}>
      {onIsland && <circle cx={x} cy={y} r={Math.max(r, HIT_R)} fill="transparent" data-hit="" />}
      <g key={pulse === undefined ? 'rest' : 'pulse'} className={pulse === undefined ? undefined : 'rw-self rw-lit-pulse'} style={pulse === undefined ? undefined : vars({ '--rw-at': `${pulse}ms` })}>
        {i.state === 'reachable' && <circle cx={x} cy={y} r={r + 5.5} fill="none" stroke={PAPER} strokeWidth="1.500" strokeDasharray="3 4.500" strokeLinecap="round" />}
        <path d={blob} fill={far ? FAR : islandFill(id)} fillOpacity={i.state === 'reachable' ? 0.7 : undefined} stroke={WAVE} strokeWidth="9" strokeLinejoin="round" paintOrder="stroke" />
        {!far && <Motif id={regionPalette(id).motif as MotifId} x={x} y={y - (i.state === 'tied' ? 6 : 0)} scale={0.95} color={emblemColor(id)} />}
        {i.state === 'tied' && i.flag && <path d={`M${x + 9 * side} ${y - 10}V${y - 31}`} stroke={PAPER} strokeWidth="2" strokeLinecap="round" />}
        {i.state === 'tied' && i.flag && <path d={`M${x + 9.5 * side} ${y - 31}L${x + 25 * side} ${y - 26}L${x + 9.5 * side} ${y - 21}Z`} fill={regionPalette(id).c} data-flag="" />}
        {i.state === 'tied' && <circle cx={x} cy={y + 9} r="5.500" fill={AMBER} stroke={NIGHT_SEA} strokeWidth="2" data-knot="" />}
      </g>
      {!far && (
        <text x={x} y={y + r + 14} fontSize="11" textAnchor="middle" fill={PAPER} stroke={NIGHT_SEA} strokeWidth="5" strokeLinejoin="round" paintOrder="stroke" style={{ fontWeight: i.state === 'current' ? 800 : 500 }}>
          {cut(islandName(i), 22, room, 11)}
        </text>
      )}
      {i.state === 'current' && <Boat id={id} lanterns={lanterns} />}
      {onIsland && <circle className="rw-ring" cx={x} cy={y} r={r + 7} fill="none" stroke={INK} strokeWidth="5" />}
      {onIsland && <circle className="rw-ring" cx={x} cy={y} r={r + 7} fill="none" stroke={PAPER} strokeWidth="2" />}
    </g>
  );
}

const Dotted = ({ d, dim }: { d: string; dim?: boolean }): JSX.Element => (
  <path data-morph="" d={d} fill="none" stroke={LINE_SLACK} strokeWidth="2" strokeLinecap="round" strokeDasharray="1 6" opacity={dim ? 0.5 : undefined} />
);

function TiedLine({ d }: { d: string }): JSX.Element {
  return (
    <>
      <path className="rw-glow" d={d} fill="none" stroke={AMBER} strokeWidth="9" strokeLinecap="round" opacity="0.25" />
      <path d={d} fill="none" stroke={AMBER} strokeWidth="3" strokeLinecap="round" />
    </>
  );
}

/** Pulls straight, then the light runs along it, then the glow comes up. */
function LightingLine({ slack, snug, lead, live, onDone }: { slack: string; snug: string; lead: number; live: boolean; onDone(): void }): JSX.Element {
  const [pulled, setPulled] = useState(!live || lead >= 200);
  useEffect(() => setPulled(true), []);
  const ref = useMorph(pulled ? snug : slack, live ? 200 : 0);
  useBeats(true, [live ? LIT_MS - lead : LIT_FADE_MS], onDone);
  const at = (ms: number): ReturnType<typeof vars> => vars({ '--rw-at': `${ms - lead}ms` });
  if (!live) return <g className="rw-fade-slow"><TiedLine d={snug} /></g>;
  return (
    <>
      <g ref={ref}><Dotted d={slack} /></g>
      <g className="rw-lit-glow" style={at(1100)}><path d={snug} fill="none" stroke={AMBER} strokeWidth="9" strokeLinecap="round" opacity="0.25" /></g>
      <path className="rw-lit-line" style={at(200)} d={snug} pathLength="1" strokeDasharray="1 2" fill="none" stroke={AMBER} strokeWidth="3" />
      <path className="rw-lit-bead" style={at(200)} d={snug} pathLength="1" strokeDasharray="0.001 2" fill="none" stroke={PAPER} strokeWidth="7" strokeLinecap="round" />
    </>
  );
}

function Star({ s, i }: { s: WorldMapStar; i: number }): JSX.Element {
  const x = clamp(s.x, 8, 352);
  const y = clamp(s.y, 8, 96);
  const edge = x < 52 ? 'start' : x > 308 ? 'end' : 'middle';
  return (
    <g data-star="">
      <path className="rw-twinkle" d={SPARK} transform={`translate(${x} ${y})`} fill={PAPER} style={vars({ '--rw-t': `${5 + ((i * 3) % 5)}s`, '--rw-d': `${-i * 700}ms` })} />
      <text x={edge === 'start' ? 6 : edge === 'end' ? 354 : x} y={y + 13.5} fontSize="9" textAnchor={edge} fill={PAPER} opacity="0.85">{cut(s.name, 18, STAR_ROOM, 9)}</text>
    </g>
  );
}

export function WorldMap(p: WorldMapProps): JSX.Element {
  const live = useLive(p.still);
  const islands = knownIslands(p.islands);
  const state = new Map(islands.map((i) => [i.regionId, i.state]));
  const lines = knownLines(p.lines, islands);

  // Lines light one after another, in order. A line that has finished stays lit while the caller catches up.
  const [done, setDone] = useState<readonly string[]>([]);
  const waiting = lines.filter((l) => l.justLit).map(keyOf);
  const kept = done.filter((k) => waiting.includes(k));
  if (kept.length !== done.length) setDone(kept);
  // Nothing lights while the page is hidden: each partner gets to see it, once. If that made us late, the shared clock is no use.
  const awake = useAwake();
  const [late, setLate] = useState(false);
  const pending = waiting.find((k) => !kept.includes(k));
  if (late !== (pending !== undefined && (late || !awake))) setLate(!late);
  const active = (awake && pending) || '';
  const [run, setRun] = useState({ key: '', lead: 0 });
  if (run.key !== active) {
    const passed = p.litClock ? p.litClock.now - p.litClock.at : 0;
    // Only the first of a run follows the shared clock; each next one starts when the one before it ends.
    setRun({ key: active, lead: !late && run.key === '' && passed > 0 && passed < LIT_MS ? passed : 0 });
  }
  const finish = (l: (typeof lines)[number]): void => {
    setDone((k) => [...k, keyOf(l)]);
    p.onLitDone?.(...l.given);
  };

  const whole = lines.length > 0 && lines.every((l) => l.tied) && waiting.length === kept.length && state.get(REGION_IDS[9]!) === 'tied';
  const chain = whole ? lines.map((l, i) => {
    const d = lineCurve({ ...spot(l.from), r: 0 }, { ...spot(l.to), r: 0 }, SAG_SNUG);
    return i ? d.replace(/^M/, 'L') : d;
  }).join('') : '';
  const lit = lines.find((l) => keyOf(l) === active);

  return (
    <Art p={p} label={describeWorldMap(p)} box={[360, 460]} live={live} clip role={p.onIsland ? 'group' : 'img'}>
      <rect width="360" height="460" fill={NIGHT_SKY} />
      <path d="M0 110C40 106 80 114 120 110S200 106 240 110S320 114 360 110V460H0Z" fill={NIGHT_SEA} />
      <path d="M0 110C40 106 80 114 120 110S200 106 240 110S320 114 360 110" fill="none" stroke={WAVE} strokeWidth="3" />
      <path d={RIPPLE_PATH} fill="none" stroke={WAVE} strokeWidth="2" strokeLinecap="round" />
      {p.stars.map((s, i) => <Star key={`${i}${s.name}`} s={s} i={i} />)}
      {lines.map((l) => {
        const k = keyOf(l);
        const slack = lineCurve(spot(l.from), spot(l.to), SAG_SLACK);
        const snug = lineCurve(spot(l.from), spot(l.to), SAG_SNUG);
        const now = k === active ? 'lighting' : l.justLit ? (kept.includes(k) ? 'tied' : 'slack') : l.tied ? 'tied' : 'slack';
        return (
          <g key={k} data-line={k} data-now={now}>
            {now === 'lighting' ? <LightingLine slack={slack} snug={snug} lead={r1(run.key === active ? run.lead : 0)} live={live} onDone={() => finish(l)} />
              : now === 'tied' ? <TiedLine d={snug} />
                : <Dotted d={slack} dim={state.get(l.from) === 'far' && state.get(l.to) === 'far'} />}
          </g>
        );
      })}
      {whole && <path className="rw-chain" data-bead="" d={chain} pathLength="1" strokeDasharray="0.001 2" fill="none" stroke={PAPER} strokeWidth="8" strokeLinecap="round" />}
      {islands.map((i) => (
        <Island
          key={i.regionId} i={i} lanterns={p.lanterns === 2 ? 2 : 1} onIsland={p.onIsland}
          pulse={live && lit && (lit.from === i.regionId || lit.to === i.regionId) ? 1100 - run.lead : undefined}
        />
      ))}
    </Art>
  );
}
