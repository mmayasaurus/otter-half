import type { JSX } from 'react';
import { HeroFigure } from '@/kits/rpg-art';
import type { HeroLook, Id } from '@/kits/rpg-engine';
import { describeCamp } from './describe';
import { FRAY_VARS, FrayShapes } from './FrayMascot';
import { resolveRegion, uniqueIds, warnUnknown } from './ids';
import { BustShapes, bustVars } from './NpcPortrait';
import { AMBER, INK, NIGHT_SKY, PAPER, ROPE, WOOD, WOOD_DARK, mix, regionPalette } from './palette';
import { Backdrop, tonesOf } from './RegionBackdrop';
import { Art, useLive, vars } from './rig';
import type { CampSceneProps, KettleState, Seat } from './types';

/** Everything has one place, in every region, so the scene reads at once. */
export const CAMP = {
  fire: [180, 176], kettle: [180, 138], bed: { a: [96, 196], b: [264, 196] }, tie: [180, 204],
  visitors: [[40, 156], [320, 156], [131, 136]],
} as const;
const HERO = 72;
const FLAME = 'M0 0C-11 -4 -9 -15 -3 -20C-3 -16 0 -15 1 -18C3 -26 -1 -29 1 -34C10 -27 14 -8 0 0Z';
const FLAMES: Record<KettleState, readonly (readonly [number, number, number])[]> = {
  cold: [[180, 177, 0.62]],
  warming: [[174, 178, 0.75], [186, 178, 0.88]],
  whistling: [[169, 178, 0.75], [191, 178, 0.75], [180, 179, 1.05]],
};

function Mug({ x, y }: { x: number; y: number }): JSX.Element {
  return (
    <g transform={`translate(${x} ${y})`} data-mug="">
      <path className="rw-steam" d="M-2 -13C-6 -17 2 -20 -2 -25M4 -13C0 -17 8 -20 4 -25" fill="none" stroke={PAPER} strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      <path d="M7 -8C13 -9 13 -2 7 -2" fill="none" stroke={PAPER} strokeWidth="2.400" />
      <path d="M-6 -11H8V-3C8 0 6 1 4 1H-2C-4 1 -6 0 -6 -3Z" fill={PAPER} />
      <path d="M-6 -7H8" stroke={AMBER} strokeWidth="2.200" />
    </g>
  );
}

function Bedroll({ seat, blanket, trim, rolled }: { seat: Seat; blanket: string; trim: string; rolled: boolean }): JSX.Element {
  const [x, y] = CAMP.bed[seat];
  const lean = seat === 'a' ? 12 : -12;
  if (rolled) {
    return (
      <g transform={`translate(${x} ${y}) rotate(${lean / 2})`} data-bedroll="rolled">
        <rect x="-26" y="-14" width="52" height="24" rx="12" fill={mix(blanket, INK, 18)} />
        <path d="M-14 -14H14V10H-14Z" fill={blanket} />
        <path d="M20 4C14 4 13 -8 20 -8C25 -8 25 0 20 0" fill="none" stroke={mix(blanket, INK, 45)} strokeWidth="2.200" strokeLinecap="round" />
        <path d="M-2 -15V11M-2 -14C-14 -24 -14 -10 -2 -14C10 -24 10 -10 -2 -14" fill="none" stroke={trim} strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }
  const s = seat === 'a' ? 1 : -1;
  return (
    <g transform={`translate(${x} ${y}) rotate(${lean}) scale(${s} 1)`} data-bedroll="open">
      <path d="M-42 -4C-42 -10 -38 -12 -32 -12H34C41 -12 44 -8 44 0C44 8 41 11 34 11H-32C-39 11 -42 7 -42 0Z" fill={mix(blanket, INK, 30)} />
      <path d="M-39 -5C-39 -9 -36 -11 -32 -11H-22V8H-32C-37 8 -39 5 -39 1Z" fill={PAPER} opacity="0.92" />
      <path d="M-24 -12H32C38 -12 41 -8 41 -1C41 6 38 8 32 8H-24Z" fill={blanket} />
      <path d="M-20 -12V8M34 -11V7.500" stroke={trim} strokeWidth="4" />
    </g>
  );
}

function Kettle({ state }: { state: KettleState }): JSX.Element {
  const [x, y] = CAMP.kettle;
  const loud = state === 'whistling';
  return (
    <g transform={`translate(${x} ${y})`} data-kettle={state}>
      <path d="M0 -30L-38 44M0 -30L38 44M0 -30V-14" fill="none" stroke={WOOD_DARK} strokeWidth="3.600" strokeLinecap="round" />
      <path d="M-9 -4C-9 -17 9 -17 9 -4" fill="none" stroke={INK} strokeWidth="2.400" />
      <path d="M12 6C19 6 17 -3 24 -5L25 -1C21 1 22 12 12 13Z" fill={mix(INK, PAPER, 14)} />
      <path d="M-14 0C-14 -6 14 -6 14 0C18 8 14 16 8 16H-8C-14 16 -18 8 -14 0Z" fill={mix(INK, PAPER, 14)} />
      <path d="M-10 5C-10 9 -8 12 -6 13" fill="none" stroke={mix(INK, PAPER, 45)} strokeWidth="2" strokeLinecap="round" />
      <path className={loud ? 'rw-lid' : undefined} d="M-9 -4C-9 -9 9 -9 9 -4ZM-2.200 -9.500a2.200 2.200 0 1 0 4.400 0a2.200 2.200 0 1 0 -4.400 0Z" fill={mix(INK, PAPER, 34)} />
      {state === 'warming' && <path className="rw-steam" d="M26 -9C22 -14 31 -17 27 -23" fill="none" stroke={PAPER} strokeWidth="2.600" strokeLinecap="round" opacity="0.7" />}
      {state === 'warming' && <path className="rw-steam" style={vars({ '--rw-d': '-1300ms' })} d="M33 -12C29 -17 38 -20 34 -26" fill="none" stroke={PAPER} strokeWidth="2.600" strokeLinecap="round" opacity="0.7" />}
      {loud && <path className="rw-steam" d="M26 -5C34 -10 44 -8 50 -14C58 -14 58 -24 49 -24C46 -30 36 -28 36 -20C32 -19 28 -12 26 -5Z" fill={PAPER} opacity="0.75" />}
      {loud && <path className="rw-twinkle" style={vars({ '--rw-t': '1.2s' })} d="M58 -28L64 -32M61 -20H68M56 -34L59 -40" stroke={PAPER} strokeWidth="2.400" strokeLinecap="round" />}
    </g>
  );
}

function Hero({ look, seat }: { look: HeroLook; seat: Seat }): JSX.Element {
  const [x, y] = CAMP.bed[seat];
  return (
    <g transform={`translate(${x - HERO / 2} ${y + 2 - (HERO * 58) / 64})`} data-hero={seat}>
      <HeroFigure look={look} pose="sit" size={HERO} facing={seat === 'a' ? 'right' : 'left'} />
    </g>
  );
}

function Visitor({ npcId, at, regionId }: { npcId: Id; at: readonly [number, number]; regionId: Id }): JSX.Element {
  return (
    <g data-visitor={npcId}>
      <rect x={at[0] - 20} y={at[1] + 11} width="40" height="11" rx="5.500" fill={WOOD} />
      <path d={`M${at[0] - 14} ${at[1] + 16.5}h7M${at[0] - 1} ${at[1] + 15}h9`} stroke={WOOD_DARK} strokeWidth="1.800" strokeLinecap="round" />
      <g transform={`translate(${at[0] - 18} ${at[1] - 19}) scale(0.5625)`} style={bustVars(npcId, regionId)}><BustShapes npcId={npcId} regionId={regionId} /></g>
    </g>
  );
}

export function CampScene(p: CampSceneProps): JSX.Element {
  const live = useLive(p.still);
  const known = resolveRegion(p.regionId);
  if (!known) warnUnknown('region', p.regionId);
  const { c } = regionPalette(p.regionId);
  const kettle: KettleState = p.kettle === 'warming' || p.kettle === 'whistling' ? p.kettle : 'cold';
  const away: Seat | null = p.b && p.frayHolds ? (p.frayHoldsSeat === 'a' ? 'a' : 'b') : null;
  const visitors = uniqueIds(p.guests ?? []).slice(0, 3);
  const [fx, fy] = CAMP.fire;
  const [kx, ky] = CAMP.tie;
  const label = describeCamp({ ...p, kettle, hasB: p.b !== undefined });
  const blanketB = p.b ? p.b.palette.main : mix(c, PAPER, 35);
  const holder = away && CAMP.bed[away];
  return (
    <Art p={p} label={label} box={[360, 240]} live={live} clip>
      <g data-region={known ?? 'pebble-harbor'}><Backdrop regionId={known ?? 'pebble-harbor'} variant="camp" tones={tonesOf(p.regionId, true)} /></g>
      <circle cx={fx} cy={fy} r="70" fill={AMBER} opacity="0.14" />
      <circle cx={fx} cy={fy} r="40" fill={AMBER} opacity="0.18" />
      {visitors[2] && <Visitor npcId={visitors[2]} at={CAMP.visitors[2]} regionId={p.regionId} />}
      {visitors.slice(0, 2).map((g, i) => <Visitor key={g} npcId={g} at={CAMP.visitors[i]!} regionId={p.regionId} />)}
      <ellipse cx={fx} cy={fy + 5} rx="36" ry="7" fill={NIGHT_SKY} opacity="0.45" />
      <g data-fire={kettle}>
        {FLAMES[kettle].map(([x, y, k], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${k})`} data-flame="">
            <path className="rw-foot rw-flame" style={vars({ '--rw-d': `${-i * 370}ms` })} d={FLAME} fill={AMBER} />
            <path d="M0 0C-5 -2 -5 -8 -1 -12C0 -9 4 -9 3 -4C3 -1 1 0 0 0Z" fill={PAPER} opacity="0.85" />
          </g>
        ))}
        <path d={`M${fx - 22} ${fy + 7}L${fx + 20} ${fy - 3}`} stroke={WOOD_DARK} strokeWidth="8" strokeLinecap="round" />
        <path d={`M${fx + 22} ${fy + 7}L${fx - 20} ${fy - 3}`} stroke={WOOD} strokeWidth="8" strokeLinecap="round" />
      </g>
      <Kettle state={kettle} />
      <Bedroll seat="a" blanket={p.a.palette.main} trim={c} rolled={false} />
      <Bedroll seat="b" blanket={blanketB} trim={c} rolled={!p.b} />
      {p.b && (
        <g data-tie="" fill="none" stroke={ROPE} strokeLinecap="round" strokeLinejoin="round">
          {/* When Fray holds a place, that half of the tie runs to Fray's hands. */}
          <path d={`${away === 'a' ? 'M124 177Q146 206' : 'M134 203Q157 212'} ${kx - 8} ${ky + 1}${away === 'b' ? 'M236 177Q214 206' : 'M226 203Q203 212'} ${kx + 8} ${ky + 1}`} strokeWidth="3" />
          <path d={`M${kx - 9} ${ky}C${kx - 2} ${ky - 8} ${kx + 8} ${ky - 3} ${kx + 2} ${ky + 2}C${kx - 3} ${ky + 6} ${kx - 7} ${ky - 1} ${kx} ${ky - 3}C${kx + 6} ${ky - 5} ${kx + 6} ${ky + 3} ${kx + 9} ${ky + 1}`} strokeWidth="3.400" />
        </g>
      )}
      {away !== 'a' && <Hero look={p.a} seat="a" />}
      {p.b && away !== 'b' && <Hero look={p.b} seat="b" />}
      {holder && (
        <>
          <g data-fray="holding" transform={`translate(${holder[0] - 26} ${holder[1] - 47}) scale(0.8125)`} style={FRAY_VARS}>
            <FrayShapes mood="holding" side={away === 'a' ? 'right' : 'left'} />
          </g>
          <Mug x={holder[0] + (away === 'a' ? -34 : 34)} y={holder[1] + 14} />
        </>
      )}
      {!p.b && <g data-fray="bouncy" transform="translate(208 150) scale(0.8125)" style={FRAY_VARS}><FrayShapes mood="bouncy" /></g>}
      {p.me && <path data-me={p.me} d={`M${CAMP.bed[p.me][0] - 7} ${CAMP.bed[p.me][1] + 20}h14`} stroke={AMBER} strokeWidth="4" strokeLinecap="round" />}
    </Art>
  );
}
