import type { JSX } from 'react';
import type { Id } from '@/kits/rpg-engine';
import { CAST } from './cast';
import type { Person } from './cast';
import { describeNpc } from './describe';
import { FOLK, ISLANDER, wearing } from './folk';
import { FRAY_VARS, FrayShapes } from './FrayMascot';
import { own, resolveNpc, resolveRegion, warnUnknown } from './ids';
import { CAST_COLORS, FOLK_TINTS, INK, ISLANDER_TINTS, PAPER, regionPalette } from './palette';
import type { PersonColors } from './palette';
import { Art, Parts, Rim, inkOf, safeSize, useLive, vars } from './rig';
import type { Part, Vars } from './rig';
import type { FrayMood, NpcExpression, NpcPortraitProps } from './types';

const FRAY_FACE: Record<NpcExpression, FrayMood> = { plain: 'bouncy', pleased: 'proud', huffy: 'tangled', moved: 'holding' };

interface Look { who: Person; colors: PersonColors; extra: Part[] }
const FACED = new Map<string, Look>();
/** Who an id is, what they wear, and in which colours. */
function lookOf(npcId: Id, regionId?: Id): Look | null {
  const key = `${npcId}|${regionId ?? ''}`;
  const known = FACED.get(key);
  if (known) return known;
  const ref = resolveNpc(npcId);
  if (ref.kind === 'fray') return null;
  let look: Look;
  if (ref.kind === 'cast') {
    const c = CAST_COLORS[ref.id];
    // Barnaby's awning takes the colour of wherever he has turned up.
    const awning = ref.id === 'barnaby-crank' && regionId && resolveRegion(regionId) ? regionPalette(regionId).c : c.prop;
    look = { who: CAST[ref.id]!, colors: { ...c, prop: awning }, extra: [] };
  } else {
    const who = ref.kind === 'folk' ? FOLK[ref.species]! : ISLANDER;
    const tint = ref.kind === 'folk' ? ref.n - 1 : ref.tint;
    const set = ref.kind === 'folk' ? FOLK_TINTS[ref.species]! : ISLANDER_TINTS;
    look = { who, colors: { body: set.bodies[tint]!, second: set.second, prop: set.props[tint]! }, extra: wearing(ref.n, who) };
  }
  FACED.set(key, look);
  return look;
}

function Face({ who, mood }: { who: Person; mood: NpcExpression }): JSX.Element {
  const { x1, x2, y, r = 2.2 } = who.eyes;
  const arc = (x: number): string => `M${x - r - 0.4} ${y + 1}Q${x} ${y - r - 1.2} ${x + r + 0.4} ${y + 1}`;
  const big = mood === 'moved' ? r * 1.27 : r;
  const line = mood === 'pleased' ? arc(x1) + arc(x2)
    : mood === 'huffy' ? `M${x1 - 3.5} ${y - 6}L${x1 + 3} ${y - 3.8}M${x2 + 3.5} ${y - 6}L${x2 - 3} ${y - 3.8}`
      : mood === 'moved' ? `M${x1 - 3.5} ${y - 4.5}L${x1 + 2} ${y - 6.8}M${x2 + 3.5} ${y - 4.5}L${x2 - 2} ${y - 6.8}` : '';
  return (
    <g key={mood} className="rw-face" data-face={mood}>
      {(mood === 'pleased' || mood === 'moved') && (
        <path d={`M${x1 - 6} ${y + 6}a3 2 0 1 0 6 0a3 2 0 1 0 -6 0ZM${x2} ${y + 6}a3 2 0 1 0 6 0a3 2 0 1 0 -6 0Z`} fill={inkOf(who.blush)} opacity="0.6" />
      )}
      {mood !== 'pleased' && <path className="rw-blink" d={`M${x1} ${y}h0M${x2} ${y}h0`} stroke={INK} strokeWidth={2 * big} strokeLinecap="round" />}
      {mood === 'moved' && <path d={`M${x1 + 0.9} ${y - 1}h0M${x2 + 0.9} ${y - 1}h0`} stroke={PAPER} strokeWidth="1.6" strokeLinecap="round" />}
      {line && <path d={line} fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />}
    </g>
  );
}

const PUFF = 'M5 13C2 13 1.500 9.500 4 9C4 6 8 5.500 9 8C12 7.500 13 12 10 13Z';

/** A bust's shapes without an svg root, for scenes that seat several people. Give the parent `bustVars`. */
export function BustShapes({ npcId, expression = 'plain', regionId }: { npcId: Id; expression?: NpcExpression; regionId?: Id }): JSX.Element {
  const look = lookOf(npcId, regionId);
  const mood = own(FRAY_FACE, expression) ? expression : 'plain';
  if (!look) return <FrayShapes mood={FRAY_FACE[mood]} />;
  const { who, extra } = look;
  const [nx, ny] = who.neck;
  const turn = mood === 'pleased' ? `rotate(3 ${nx} ${ny})` : mood === 'huffy' ? `rotate(-4 ${nx} ${ny})` : undefined;
  const held = mood === 'moved' ? 'translate(0 2)' : undefined;
  const prop = [...(who.prop ?? []), ...extra];
  // Spectacles and hats sit on the head and turn with it; the cast's own props stay where they are held.
  const onHead = extra.length > 0;
  return (
    <>
      <Rim parts={who.torso} />
      <g transform={turn}><Rim parts={onHead ? [...who.head, ...prop] : who.head} /></g>
      {!onHead && <g transform={held}><Rim parts={prop} /></g>}
      <Parts parts={who.torso} />
      <g transform={turn}>
        <Parts parts={who.head} />
        <Face who={who} mood={mood} />
        {onHead && <Parts parts={prop} />}
      </g>
      {!onHead && prop.length > 0 && <g transform={held}><Parts parts={prop} /></g>}
      {mood === 'huffy' && <path d={PUFF} fill={PAPER} stroke={INK} strokeWidth="1.500" strokeLinejoin="round" />}
    </>
  );
}

export function bustVars(npcId: Id, regionId?: Id): Vars {
  const look = lookOf(npcId, regionId);
  return look ? vars({ '--rw-body': look.colors.body, '--rw-detail': look.colors.second, '--rw-prop': look.colors.prop }) : FRAY_VARS;
}

export function NpcPortrait(p: NpcPortraitProps): JSX.Element {
  const size = safeSize(p.size, 64);
  if (resolveNpc(p.npcId).kind === 'islander') warnUnknown('npc', p.npcId);
  return (
    <Art p={p} label={describeNpc(p)} box={[64, 64]} size={[size, size]} live={useLive(p.still)} style={bustVars(p.npcId, p.regionId)}>
      <BustShapes npcId={p.npcId} expression={p.expression} regionId={p.regionId} />
    </Art>
  );
}
