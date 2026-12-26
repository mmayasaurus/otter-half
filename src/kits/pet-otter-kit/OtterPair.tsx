// Both otters in one scene, in a 0 0 400 260 frame. The slots are placed from the otters themselves, so a Fluff
// and a Keystone can still hold paws. `OtterPairView` draws from plain data; `OtterPair` reads the session.
import { memo } from 'react';
import type { ReactNode } from 'react';
import { haptics, useReducedMotion } from '@/core/fx';
import { useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { bibPath } from './bib';
import { describePair } from './describe';
import { useLiveValues } from './Otter';
import { ART, darken } from './palette';
import { useOtterToDraw } from './profile';
import { PIVOT, pawCentre, rotate } from './rig/geometry';
import { rhythmFor, timing, usePauseOffscreen } from './rig/life';
import { LiveArt } from './rig/LiveArt';
import type { OtterArtProps } from './rig/OtterArt';
import { POSES } from './rig/poses';
import { SkyGlyph } from './rig/props';
import { STAGE_SHAPE } from './stages';
import type { OtterFace, OtterPairProps, OtterPose, OtterProfile, OtterStage, PairScene } from './types';

export const PAIR_W = 400;
export const PAIR_H = 260;
/** Scene units per rig unit: each otter is drawn 150 wide. */
export const PAIR_SCALE = 0.625;

type DrawnScene = Exclude<PairScene, 'loom'>;
interface SceneDef { poses: [OtterPose, OtterPose]; face: OtterFace; at: [number, number] }
const SCENES: Record<DrawnScene, SceneDef> = {
  float: { poses: ['float', 'float'], face: 'content', at: [132, 268] },
  'raft-up': { poses: ['hold-right', 'hold-left'], face: 'sleepy', at: [150, 250] },
  'kelp-solo': { poses: ['sleep-kelp', 'sleep-kelp'], face: 'sleepy', at: [200, 200] },
  'side-by-side': { poses: ['sit', 'sit'], face: 'content', at: [150, 250] },
  cheer: { poses: ['cheer', 'cheer'], face: 'delighted', at: [140, 260] },
  hug: { poses: ['hug', 'hug'], face: 'tender', at: [168, 232] },
};
const LOG_TOP = 186;
const CLASP = { left: 203, right: 197, y: 130 } as const;

/** Where the inner paw of a hold pose lies from the otter's centre, in scene units at stage scale 1. */
const REACH = (() => {
  const paw = rotate(pawCentre('R', 90), PIVOT.root, POSES['hold-right'].root?.r ?? 0);
  return { x: (paw[0] - 120) * PAIR_SCALE, y: (paw[1] - 150) * PAIR_SCALE };
})();

/** The centre of a slot for an otter of a given stage. Pure. */
export function slotCentre(scene: DrawnScene, side: 0 | 1, stage: OtterStage): [number, number] {
  const s = STAGE_SHAPE[stage].scale;
  const out = side === 0 ? -1 : 1;
  if (scene === 'raft-up') return [(side === 0 ? CLASP.left : CLASP.right) + out * REACH.x * s, CLASP.y - REACH.y * s];
  if (scene === 'hug') return [200 + out * 32 * s, 150];
  if (scene === 'side-by-side') return [SCENES[scene].at[side], LOG_TOP + 6 - 60 * PAIR_SCALE * s];
  return [SCENES[scene].at[side], 150];
}

/**
 * Where an otter lies while two hold paws (`hold-right` on the left, `hold-left` on the right): its centre, measured from
 * the point where the paws meet, as shares of the `size` both are drawn at. For scenes that move the two by themselves.
 */
export function holdPlace(side: 'left' | 'right', stage: OtterStage): { x: number; y: number } {
  const [x, y] = slotCentre('raft-up', side === 'left' ? 0 : 1, stage);
  const drawn = 240 * PAIR_SCALE;
  return { x: (x - PAIR_W / 2) / drawn, y: (y - CLASP.y) / drawn };
}

/** The scene that is drawn: the loom is built later and falls back to the log. */
export const drawnScene = (scene: PairScene): DrawnScene => (scene === 'loom' ? 'side-by-side' : Object.prototype.hasOwnProperty.call(SCENES, scene) ? scene : 'float');

function Bib({ seed, x, y, scale, fill, stroke }: { seed: string; x: number; y: number; scale: number; fill: string; stroke: string }): ReactNode {
  return <path data-bib="" transform={`translate(${x} ${y}) scale(${scale})`} d={bibPath(seed)} fill={fill} stroke={stroke} strokeWidth={1 / scale} strokeLinejoin="round" />;
}

/** A cork float ring with a flag: someone's place, kept. */
function FloatRing({ x, y, color, seed, motion, side, wake }: { x: number; y: number; color: string; seed?: string; motion: boolean; side: 0 | 1; wake: boolean }): ReactNode {
  const edge = darken(ART.corkShade, 0.45);
  const out = side === 0 ? -1 : 1;
  const r = rhythmFor(seed ?? 'ring');
  return (
    <g transform={`translate(${x} ${y})`}>
      {wake && (
        <g transform={`scale(${out} 1)`} fill="none" className="ok-wake" strokeWidth={2.2} strokeLinecap="round" opacity={0.75}>
          <path d="M42 6 q14 7 30 6 M40 -4 q20 3 40 -2 M36 14 q10 6 22 8" />
        </g>
      )}
      <g className={motion ? 'ok-a ok-a-bob' : undefined} style={motion ? { ...timing(1.9, r.phase), ['--ok-bob' as string]: '3px' } : undefined}>
        <ellipse cx={0} cy={5} rx={37} ry={17} fill={ART.water} opacity={0.35} />
        <path d="M-34 0 A34 15 0 1 0 34 0 A34 15 0 1 0 -34 0Z M-20 -1 A20 7.4 0 1 1 20 -1 A20 7.4 0 1 1 -20 -1Z" fillRule="evenodd" fill={ART.cork} stroke={edge} strokeWidth={2} />
        <path d="M-33.6 2.4 A34 15 0 0 0 33.6 2.4 L33 6 A34 15 0 0 1 -33 6Z" fill={ART.corkShade} stroke={edge} strokeWidth={1.4} strokeLinejoin="round" />
        <g strokeLinecap="round" fill="none">
          <path d="M-27 -7.5 L-17 -4 M27 -7.5 L17 -4 M-22 11 L-14 5 M22 11 L14 5" stroke={edge} strokeWidth={6.4} />
          <path d="M-27 -7.5 L-17 -4 M27 -7.5 L17 -4 M-22 11 L-14 5 M22 11 L14 5" stroke={ART.rope} strokeWidth={4.2} />
        </g>
        <g transform="translate(0 -11)">
          <path d="M0 0 V-50" stroke={edge} strokeWidth={4.4} strokeLinecap="round" />
          <path d="M0 0 V-50" stroke={ART.wood} strokeWidth={2.4} strokeLinecap="round" />
          <circle cx={0} cy={-51} r={3.2} fill={ART.lantern} stroke={edge} strokeWidth={1.2} />
          <g transform="translate(1.4 -47)">
            <g className={motion ? 'ok-a ok-a-flag' : undefined} style={motion ? timing(1.3, r.phase) : undefined}>
              <path d="M0 0 Q17 -4 36 1 L31 12 L36 24 Q17 20 0 24Z" fill={color} stroke={ART.ink} strokeWidth={1.6} strokeLinejoin="round" />
              {seed !== undefined && <Bib seed={seed} x={3.2} y={4} scale={0.64} fill={ART.cream} stroke={ART.ink} />}
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

function DriftLog(): ReactNode {
  const edge = darken(ART.woodShade, 0.4);
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx={200} cy={213} rx={152} ry={8} fill={ART.ink} opacity={0.16} />
      <path d="M322 190 q13 -17 24 -19 q3 7 -9 24Z" fill={ART.wood} stroke={edge} strokeWidth={2.2} />
      <path d={`M62 ${LOG_TOP + 2} Q200 ${LOG_TOP - 7} 336 ${LOG_TOP + 1} Q348 ${LOG_TOP + 14} 335 ${LOG_TOP + 26} Q200 ${LOG_TOP + 33} 62 ${LOG_TOP + 27}Z`} fill={ART.wood} stroke={edge} strokeWidth={2.2} />
      <ellipse cx={62} cy={LOG_TOP + 14.5} rx={8.5} ry={12.6} fill={ART.cork} stroke={edge} strokeWidth={2.2} />
      <path d={`M62 ${LOG_TOP + 8} q4 6 0 12 M96 ${LOG_TOP + 20} q40 4 74 2 M214 ${LOG_TOP + 23} q34 0 66 -3 M296 ${LOG_TOP + 9} q14 0 24 2 M112 ${LOG_TOP + 9} q-10 1 -18 1`} fill="none" stroke={ART.woodShade} strokeWidth={2.4} />
    </g>
  );
}

/** The line that holds a sleeper: from the kelp wrap down out of frame, with the partner's tag tied on. */
function Anchor({ partner, motion }: { partner?: PairMember; motion: boolean }): ReactNode {
  const edge = darken(ART.kelpStalk, 0.35);
  const d = 'M219 171 C240 178 262 190 256 214 C252 232 262 246 258 268';
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d={d} fill="none" stroke={edge} strokeWidth={8.4} />
      <path d={d} fill="none" stroke={ART.kelpBlade} strokeWidth={5.8} />
      <path d="M254 230 q-17 -2 -23 10 q15 3 24 -4Z M259 248 q15 -3 22 7 q-13 5 -22 -2Z" fill={ART.kelpBlade} stroke={edge} strokeWidth={1.5} />
      <path d="M249 193 q9 -8 15 0 q-1 10 -11 8 q-8 -3 -4 -8Z" fill={ART.rope} stroke={ART.ink} strokeWidth={1.6} />
      {partner && (
        <g transform="translate(258 197)">
          <g className={motion ? 'ok-a ok-a-tag' : undefined} style={motion ? timing(2.5, 0.5) : undefined}>
            <path d="M0 0 Q12 2 18 9" fill="none" stroke={ART.ink} strokeWidth={3.8} />
            <path d="M0 0 Q12 2 18 9" fill="none" stroke={ART.rope} strokeWidth={2} />
            <g transform="translate(17 5) rotate(8)">
              <path d="M9 0 H50 Q54 0 54 4 V28 Q54 32 50 32 H9 L0 23 V9Z" fill={partner.color} stroke={ART.ink} strokeWidth={1.8} />
              <circle cx={6.5} cy={16} r={2.6} fill={ART.cream} stroke={ART.ink} strokeWidth={1.2} />
              <Bib seed={partner.profile.look.bibSeed} x={14} y={4.6} scale={0.88} fill={ART.cream} stroke={ART.ink} />
            </g>
          </g>
        </g>
      )}
    </g>
  );
}

export interface PairMember { profile: OtterProfile; color: string; /** the profile is still a guess */ loading?: boolean }
export interface OtterPairViewProps extends Omit<OtterPairProps, 'order' | 'solo'> {
  left?: PairMember;
  right?: PairMember;
}

/** Deep equality for the plain data a scene is drawn from. */
export function alike(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => Object.prototype.hasOwnProperty.call(y, k) && alike(x[k], y[k]));
}

const NOBODY: string[] = [];
const centreOf = (scene: DrawnScene, side: 0 | 1, m: PairMember | undefined): [number, number] => slotCentre(scene, side, m?.profile.stage ?? 'raftmate');
const slotsOf = (scene: DrawnScene, left?: PairMember, right?: PairMember): (PairMember | undefined)[] => (scene === 'kelp-solo' ? [left] : [left, right]);
const isAway = (m: PairMember | undefined, away: readonly string[]): boolean => m !== undefined && away.includes(m.profile.memberId);

/** Where someone's float ring lies: close by when the other otter is still in a scene that touches. */
function ringCentre(scene: DrawnScene, side: 0 | 1, slots: (PairMember | undefined)[], away: readonly string[]): [number, number] {
  const out = side === 0 ? -1 : 1;
  const bothOut = !slots[1 - side] || isAway(slots[1 - side], away);
  if (scene === 'raft-up' && !bothOut) return [200 + out * 31, 139];
  if (scene === 'hug' && !bothOut) return [200 + out * 27, 156];
  if (scene === 'kelp-solo') return [200, 158];
  if (scene === 'side-by-side') return [SCENES[scene].at[side], LOG_TOP + 2];
  return [SCENES[scene].at[side], 160];
}

interface PairArtProps { scene: DrawnScene; left?: PairMember; right?: PairMember; poses: OtterPairProps['poses']; faces: OtterPairProps['faces']; away: readonly string[]; motion: boolean; breathing: boolean; px: number }

/** Everything drawn but the overlays. A pacer re-renders the scene every frame with new arrays of the same data,
    so this compares by value: a breath then only moves the groups it lifts. */
const PairArt = memo(function PairArt({ scene, left, right, poses, faces, away, motion, breathing, px }: PairArtProps): ReactNode {
  const def = SCENES[scene];
  const together = scene === 'raft-up' || scene === 'hug';
  const slots = slotsOf(scene, left, right);
  const present = slots.map((m) => m !== undefined && !isAway(m, away));

  const art = (side: 0 | 1, m: PairMember, layer: OtterArtProps['layer'] = 'all'): ReactNode => {
    const [x, y] = centreOf(scene, side, m);
    const r = rhythmFor(m.profile.memberId);
    const pose = poses?.[side] ?? def.poses[side];
    return (
      <g transform={`translate(${x} ${y}) scale(${PAIR_SCALE}) translate(-120 -150)`}>
        <LiveArt key={m.profile.memberId} settled={m.loading !== true} look={m.profile.look} stage={m.profile.stage} keepBabyCoat={m.profile.keepBabyCoat === true} pose={pose}
          face={faces?.[side] ?? def.face} facing={side === 0 || scene === 'kelp-solo' ? 'right' : 'left'} motion={motion} breathing={breathing} seed={m.profile.memberId} px={px}
          layer={layer} calm={together} delay={scene === 'cheer' ? side * 0.12 : scene === 'float' ? side - r.phase : 0}
          headTurn={scene === 'side-by-side' ? 4 : scene === 'raft-up' ? 3 : 0}
          noHeld={scene === 'hug'} armL={scene === 'hug' ? -40 : undefined} armR={scene === 'hug' ? 95 : undefined} />
      </g>
    );
  };

  const drift = (side: 0 | 1, node: ReactNode): ReactNode => (
    scene === 'float' && motion && !breathing
      ? <g className="ok-a ok-a-drift" style={timing(4.5, side)}>{node}</g>
      : node
  );
  const claspY = CLASP.y;
  const paws = scene === 'raft-up' && present[0] && present[1] && !poses;

  const body = (
    <>
      {([0, 1] as const).map((side) => {
        if (side >= slots.length || present[side]) return null;
        const m = slots[side];
        const [x, y] = ringCentre(scene, side, slots, away);
        return <FloatRing key={side} x={x} y={y} side={side} color={m ? m.color : ART.cream} seed={m?.profile.look.bibSeed} motion={motion && !breathing} wake={m !== undefined} />;
      })}
      {([0, 1] as const).map((side) => {
        const m = slots[side];
        if (!m || !present[side]) return null;
        return <g key={side}>{drift(side, art(side, m, scene === 'hug' ? 'body' : 'all'))}</g>;
      })}
      {scene === 'hug' && ([0, 1] as const).map((side) => (slots[side] && present[side] ? <g key={side}>{art(side, slots[side]!, 'arm')}</g> : null))}
      {paws && (
        <g transform={`translate(200 ${claspY})`} fill="none" stroke={ART.waterLine} strokeWidth={2.4}>
          {motion && <ellipse className="ok-clasp" rx={26} ry={12} />}
          <path d="M-3.4 -9.4 Q0 -12.4 3.4 -9.4" stroke={ART.lantern} strokeLinecap="round" />
          <path d="M-9.6 -13.6 l-2.6 -3.6 M0 -16.4 v-4.4 M9.6 -13.6 l2.6 -3.6" stroke={ART.lantern} strokeLinecap="round" />
        </g>
      )}
    </>
  );

  return (
    <>
      {scene === 'side-by-side' && <DriftLog />}
      {together ? (
        <g transform="translate(200 158)">
          <g className={breathing ? 'ok-raft-live' : motion ? 'ok-a ok-a-raft' : undefined} style={!breathing && motion ? timing(2.5) : undefined}>
            <g transform="translate(-200 -158)">{body}</g>
          </g>
        </g>
      ) : body}
      {scene === 'kelp-solo' && present[0] && <Anchor partner={right} motion={motion} />}
    </>
  );
}, alike);

/** The scene from plain data: used by OtterPair and by the gallery, which has no session. */
export function OtterPairView({ scene: asked, size = 320, animate = true, breath, poses, faces, away = NOBODY, sky, onTap, label, children, left, right }: OtterPairViewProps): ReactNode {
  const reduced = useReducedMotion();
  const motion = animate && !reduced;
  const root = usePauseOffscreen<SVGSVGElement>(true);
  useLiveValues(root, breath, undefined, reduced || !animate);
  const scene = drawnScene(asked);
  const breathing = breath !== undefined;
  const px = (size * 240 * PAIR_SCALE) / PAIR_W;
  const slots = slotsOf(scene, left, right);
  const present = slots.map((m) => m !== undefined && !isAway(m, away));

  return (
    <span className="ok-pair" style={{ maxWidth: size }}>
      <svg ref={root} className="ok-svg ok-pair__art" viewBox={`0 0 ${PAIR_W} ${PAIR_H}`} width={size} height={size * 0.65} role="img"
        aria-label={label ?? describePair(asked, left?.profile, right?.profile, away)} focusable="false">
        <PairArt scene={scene} left={left} right={right} poses={poses} faces={faces} away={away} motion={motion} breathing={breathing} px={px} />
        {children !== undefined && children !== null && <g transform="translate(200 150)">{children}</g>}
        {slots.map((m, i) => {
          const icon = m && present[i] ? sky?.[m.profile.memberId] : undefined;
          if (!m || !icon) return null;
          const [x, y] = centreOf(scene, i as 0 | 1, m);
          return <g key={i} transform={`translate(${x} ${Math.max(16, y - 90 * STAGE_SHAPE[m.profile.stage].scale)}) scale(0.95)`}><SkyGlyph icon={icon} /></g>;
        })}
      </svg>
      {onTap && slots.map((m, i) => {
        if (!m) return null;
        const [x] = present[i] ? centreOf(scene, i as 0 | 1, m) : ringCentre(scene, i as 0 | 1, slots, away);
        const half = scene === 'hug' ? 36 : 48;
        return (
          <button key={m.profile.memberId} type="button" className="ok-pair__tap" aria-label={m.profile.name}
            style={{ left: `${((x - half) / PAIR_W) * 100}%`, width: `${((half * 2) / PAIR_W) * 100}%`, top: '24%', height: '58%' }}
            onClick={() => { haptics.light(); onTap(m.profile.memberId); }} />
        );
      })}
    </span>
  );
}

/** Both partners' otters. Same picture on both phones unless `order` is 'me-first'. */
export function OtterPair({ order = 'raft', solo, ...props }: OtterPairProps): ReactNode {
  const { space, me, partner } = useSession();
  const members = space?.members ?? (me ? [me] : []);
  let [a, b] = order === 'me-first' ? [me ?? members[0], partner ?? undefined] : [members[0], members[1]];
  if (props.scene === 'kelp-solo') {
    const sleeper = solo ?? me?.id;
    if (b && b.id === sleeper) [a, b] = [b, a];
  }
  const pa = useOtterToDraw(a?.id);
  const pb = useOtterToDraw(b?.id);
  const slot = (m: Member | undefined, p: typeof pa): PairMember | undefined => (m && p.profile ? { profile: p.profile, color: m.color, loading: p.loading } : undefined);
  return <OtterPairView {...props} left={slot(a, pa)} right={slot(b, pb)} />;
}
