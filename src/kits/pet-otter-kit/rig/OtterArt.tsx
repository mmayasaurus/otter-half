// The whole otter, memoised. Draws into a 0 0 240 240 frame (as a <g>, so scenes can place several). Static pose
// transforms are SVG attributes; idle loops are CSS classes on inner groups whose origin is the joint, so limbs
// cannot come apart in any browser. Live values (breath, loft) are written onto its groups by the wrapper and never
// re-render this component.
import { memo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { bibPath, fnv1a32 } from '../bib';
import { ART, darken, furColors, mix } from '../palette';
import { STAGE_SHAPE, stageIndex } from '../stages';
import type { OtterFace, OtterLook, OtterPose, OtterStage, SkyIcon, WearSlot } from '../types';
import { visibleWear } from '../wearables';
import './otter.css';
import { FACES } from './faces';
import {
  ARM_LENGTH, BELLY, BIB_BOX, BODY, FLIPPER_PATH, PAW_RADIUS, PIVOT, RING, TAIL_SLOT_Y, heldPlacement, limbRotation, poseHiddenSlots, tailPath,
} from './geometry';
import { Fur, Head, HeadShape, Tufts } from './Head';
import { rhythmFor, timing } from './life';
import { resolvePose } from './poses';
import { PropFront, PropOnBody, SkyGlyph } from './props';

export interface OtterArtProps {
  look: OtterLook;
  stage: OtterStage;
  pose?: OtterPose;
  face?: OtterFace;
  facing?: 'left' | 'right';
  keepBabyCoat?: boolean;
  /** idle loops on; false draws the pose's still */
  motion: boolean;
  /** a pacer owns the vertical motion */
  breathing?: boolean;
  /** seeds the idle rhythm: the member id */
  seed: string;
  /** on-screen width of the 240 unit frame, for the outline weight */
  px: number;
  sky?: SkyIcon;
  /** the slot whose item has just been put on */
  drop?: WearSlot | null;
  // ---- used by pair scenes
  armL?: number;
  armR?: number;
  headTurn?: number;
  noHeld?: boolean;
  /** 'body' leaves out the inner (right) arm, 'arm' draws only it */
  layer?: 'all' | 'body' | 'arm';
  /** added to the idle phase (in half cycles; seconds for `cheer`), so two otters can move in counter-phase */
  delay?: number;
  /** no bob, sway or hop of its own: a pair scene moves both otters together */
  calm?: boolean;
}

const SHAGGY_BODY = [[172, 9, -10], [150, 9, -8], [128, 8, -6], [8, 9, 10], [30, 9, 8], [52, 8, 6], [90, 7]] as const;
const LOFT_BODY = [[200, 7, -14], [-20, 7, 14]] as const;
const STONES = ['#8E9AA0', '#A8907A', '#7F9486', '#9A8FA6', '#B08E80', '#6F7F8E'] as const;

const place = (x: number, y: number, r = 0): string => `translate(${x} ${y}) rotate(${r})`;

export const outlineWidth = (px: number): number => Math.min(6, Math.max(2.1, 300 / Math.max(1, px)));

export const OtterArt = memo(function OtterArt(props: OtterArtProps) {
  const { look, stage, motion, seed, px, sky, drop = null, headTurn = 0, noHeld, layer = 'all', facing = 'right', keepBabyCoat = false } = props;
  const breathing = props.breathing === true;
  const { asked, def, face } = resolvePose(props.pose, props.face, stage, facing);
  const faceDef = FACES[face];
  const n = stageIndex(stage);
  const shape = STAGE_SHAPE[stage];
  const fur = furColors(look, stage, keepBabyCoat);
  const shaggy = keepBabyCoat || stage === 'fluff';
  const sw = outlineWidth(px);
  const wear = visibleWear(look.worn, poseHiddenSlots(def));
  const rhythm = rhythmFor(seed);
  const loops = motion;
  const idle = motion && !breathing;
  const lifts = { L: props.armL ?? def.armL, R: props.armR ?? def.armR };
  const armsHidden = def.hide?.includes('arms') === true;
  const flippersHidden = def.hide?.includes('flippers') === true;
  const rootR = def.root?.r ?? 0;
  const rootX = def.root?.x ?? 0;
  const rootY = def.root?.y ?? 0;
  const flip = facing === 'left' ? -1 : 1;
  const armScale = def.armScale ?? 1;
  const over = (side: 'L' | 'R'): boolean => def.armsOver === 'both' || def.armsOver === side || layer !== 'all';

  // ---- root idle ----------------------------------------------------------------------------------
  let rootClass: string | undefined;
  let rootStyle: CSSProperties | undefined;
  const phase = rhythm.phase + (props.delay ?? 0);
  if (idle && !props.calm) {
    if (def.idle === 'hop') {
      rootClass = 'ok-a ok-a-hop';
      rootStyle = { animationDuration: '1.5s', animationDelay: `${props.delay ?? 0}s` };
    } else if (def.idle === 'sway') {
      rootClass = 'ok-a ok-a-sway';
      rootStyle = timing(2.4, phase);
    } else if (def.idle !== 'still') {
      rootClass = 'ok-a ok-a-bob';
      rootStyle = { ...timing((def.idleSec ?? shape.bobSec) / 2, phase), ['--ok-bob' as string]: `${shape.bob}px` };
    }
  }

  const dropClass = (slot: WearSlot): string | undefined => (drop === slot ? 'ok-equip' : undefined);
  const item = (slot: WearSlot): ReactNode => {
    const w = wear[slot];
    return w ? <g className={dropClass(slot)}>{w.render({ pose: asked, stage })}</g> : null;
  };

  // ---- joints: each wraps a part in its pose transform and its idle group -----------------------------
  const at = {
    tail: (c: ReactNode) => <g transform={place(PIVOT.tail[0] + (def.tailAt?.[0] ?? 0), PIVOT.tail[1] + (def.tailAt?.[1] ?? 0), def.tail)}>{c}</g>,
    flip: (side: 'L' | 'R', c: ReactNode) => {
      const p = side === 'L' ? PIVOT.flipL : PIVOT.flipR;
      const wiggle = idle && side === 'R' && def.id === 'float';
      return (
        <g transform={place(p[0], p[1], limbRotation(side, def.flip))}>
          <g className={wiggle ? 'ok-a ok-a-wiggle' : undefined} style={wiggle ? timing(rhythm.wiggle, rhythm.phase) : undefined}>{c}</g>
        </g>
      );
    },
    body: (c: ReactNode) => (
      <g transform={place(120, 150)}>
        <g className="ok-loft">
          <g className={breathing ? 'ok-belly' : idle ? 'ok-a ok-a-chest' : undefined} style={idle ? timing(1.9, rhythm.phase) : undefined}>
            <g transform={`${faceDef.chestOut ? `scale(${1 + faceDef.chestOut}) ` : ''}translate(-120 -150)`}>{c}</g>
          </g>
        </g>
      </g>
    ),
    arm: (side: 'L' | 'R', c: ReactNode) => {
      const p = side === 'L' ? PIVOT.armL : PIVOT.armR;
      const swing = idle && side === 'R' && (def.idle === 'wave' || def.idle === 'rub') ? def.idle : null;
      return (
        <g transform={place(p[0], p[1], limbRotation(side, lifts[side]))}>
          <g className={breathing ? (side === 'L' ? 'ok-armout-l' : 'ok-armout-r') : swing ? `ok-a ok-a-${swing}` : undefined}
            style={swing === 'wave' ? timing(4.2, 0) : swing === 'rub' ? timing(0.42, 0) : undefined}>
            <g transform={armScale === 1 ? undefined : `scale(${armScale})`}>{c}</g>
          </g>
        </g>
      );
    },
    head: (c: ReactNode) => (
      <g transform={place(PIVOT.neck[0], PIVOT.neck[1])}>
        <g className={breathing ? 'ok-headrise' : undefined}>
          <g transform={`translate(${def.head?.x ?? 0} ${(def.head?.y ?? 0) - (faceDef.headLift ?? 0)}) rotate(${(def.head?.r ?? 0) + (faceDef.headTilt ?? 0) + headTurn}) scale(${shape.head}) translate(${-PIVOT.neck[0]} ${-PIVOT.neck[1]})`}>{c}</g>
        </g>
      </g>
    ),
  };

  // ---- parts ----------------------------------------------------------------------------------------
  const armShape = (
    <>
      <path d={`M-8.6 1 Q-8.4 -8 0 -8.4 Q8.4 -8 8.6 1 L7.4 ${ARM_LENGTH - 6} Q0 ${ARM_LENGTH + 4} -7.4 ${ARM_LENGTH - 6}Z`} />
      <circle cx={0} cy={ARM_LENGTH - 1} r={PAW_RADIUS - 0.6} />
    </>
  );
  const held = noHeld ? 'hidden' : heldPlacement(def).at;
  const arm = (side: 'L' | 'R'): ReactNode => at.arm(side, (
    <g>
      <Fur fill={fur.shade} outline={fur.outline} sw={sw}>{armShape}</Fur>
      {n >= 3 && !wear.paws ? (
        <g fill={fur.dark} opacity={0.75}>
          <ellipse cx={0} cy={ARM_LENGTH + 0.4} rx={3.6} ry={2.9} />
          <circle cx={-4.4} cy={ARM_LENGTH + 4.4} r={1.4} />
          <circle cx={0} cy={ARM_LENGTH + 6} r={1.5} />
          <circle cx={4.4} cy={ARM_LENGTH + 4.4} r={1.4} />
        </g>
      ) : (
        <path d={`M-3 ${ARM_LENGTH + 4} v4 M3 ${ARM_LENGTH + 4} v4`} stroke={fur.outline} strokeWidth={1.4} strokeLinecap="round" />
      )}
      {wear.paws && <g transform={`translate(0 ${ARM_LENGTH})`}>{item('paws')}</g>}
      {held === side && wear.held && (
        <g transform={`translate(0 ${ARM_LENGTH}) rotate(${-limbRotation(side, lifts[side]) - rootR})`}>{item('held')}</g>
      )}
    </g>
  ));
  const flipper = (side: 'L' | 'R'): ReactNode => at.flip(side, (
    <g>
      <Fur fill={fur.shade} outline={fur.outline} sw={sw}><path d={FLIPPER_PATH} /></Fur>
      <path d="M-3.4 25 L-2.8 17 M3.4 25 L2.8 17" stroke={fur.outline} strokeWidth={1.2} strokeLinecap="round" opacity={0.7} />
      {n >= 4 && side === 'L' && (
        <g strokeLinecap="round" fill="none">
          <path d="M-10 13.5 Q0 17.5 10 13.5" stroke={darken(ART.kelpStalk, 0.4)} strokeWidth={5.4} />
          <path d="M-10 13.5 Q0 17.5 10 13.5" stroke={ART.kelpBlade} strokeWidth={3.6} />
          <path d="M-7 13.2 l2.6 3 M-2 14.4 l2.4 3 M3 14.2 l2.2 2.6" stroke={ART.kelpStalk} strokeWidth={1.1} />
          <path d="M9 14 q6 1 7.6 6" stroke={ART.kelpBlade} strokeWidth={2.4} />
        </g>
      )}
    </g>
  ));

  const ringed = def.water !== 'none';
  const wetY = RING.cy - rootY;
  const half = BODY.rx * Math.sqrt(Math.max(0, 1 - ((wetY - BODY.cy) / BODY.ry) ** 2));
  const stone = look.keepstone && n >= 2 ? STONES[fnv1a32(look.keepstone) % STONES.length]! : null;

  const pose3 = `translate(${rootX} ${rootY}) rotate(${rootR}) translate(-120 -150)`;
  const wrap = (c: ReactNode): ReactNode => (
    <g className={breathing && ringed ? 'ok-rise' : undefined}>
      <g className={rootClass} style={rootStyle}>
        <g transform={pose3}>{c}</g>
      </g>
    </g>
  );

  const flipFrame = flip === -1 ? 'translate(240 0) scale(-1 1)' : undefined;
  const scaleFrame = `translate(120 150) scale(${shape.scale})`;

  if (layer === 'arm') {
    return <g transform={flipFrame}><g transform={scaleFrame}>{wrap(arm('R'))}</g></g>;
  }

  return (
    <g>
      <g transform={flipFrame}>
        <g transform={scaleFrame}>
          {!ringed && def.prop !== 'blanket' && <ellipse cx={0} cy={64} rx={46} ry={8} fill={ART.ink} opacity={0.16} />}
          {def.prop === 'blanket' && <PropFront kind="reed-bed" motion={false} />}
          {ringed && (
            <g transform="translate(0 6)"><g className={breathing ? 'ok-ripple' : undefined}>
              <ellipse cx={0} cy={0} rx={RING.rx} ry={RING.ry} fill={ART.water} opacity={0.28} />
              <path d={`M${-RING.rx} 0 A${RING.rx} ${RING.ry} 0 0 1 ${RING.rx} 0`} fill="none" stroke={ART.water} strokeWidth={2.4} opacity={0.75} strokeLinecap="round" />
            </g></g>
          )}
          {wrap(
            <>
              <g className="ok-rim" fill={ART.rim} stroke={ART.rim} strokeWidth={sw * 1.6 + 3.6} strokeLinejoin="round">
                {at.tail(<path d={tailPath(n >= 4)} />)}
                {!flippersHidden && at.flip('L', <path d={FLIPPER_PATH} />)}
                {!flippersHidden && at.flip('R', <path d={FLIPPER_PATH} />)}
                {at.body(<ellipse {...BODY} />)}
                {!armsHidden && at.arm('L', armShape)}
                {!armsHidden && layer === 'all' && at.arm('R', armShape)}
                {at.head(<HeadShape stage={stage} shaggy={shaggy} />)}
              </g>
              {wear.back && at.body(<g transform="translate(120 130)">{item('back')}</g>)}
              {at.tail(
                <g>
                  <Fur fill={fur.shade} outline={fur.outline} sw={sw}><path d={tailPath(n >= 4)} /></Fur>
                  {wear.tail && <g transform={`translate(0 ${TAIL_SLOT_Y})`}>{item('tail')}</g>}
                </g>,
              )}
              {!flippersHidden && flipper('L')}
              {!flippersHidden && flipper('R')}
              {at.body(
                <>
                  <g className="ok-tufts"><Fur fill={fur.base} outline={fur.outline} sw={sw}><Tufts on={BODY} spec={LOFT_BODY} /></Fur></g>
                  <Fur fill={fur.base} outline={fur.outline} sw={sw}>
                    <ellipse {...BODY} />
                    {shaggy && <Tufts on={BODY} spec={SHAGGY_BODY} />}
                  </Fur>
                  <ellipse {...BELLY} fill={fur.belly} />
                  <path d="M104 166 q4 5 8 0 M118 176 q4 5 8 0 M128 162 q4 5 8 0" fill="none" stroke={mix(fur.belly, fur.shade, 0.35)} strokeWidth={1.6} strokeLinecap="round" />
                  {look.coat === 'silvertip' && (
                    <g fill={ART.fleck} opacity={0.85}>
                      <ellipse cx={88} cy={122} rx={1.2} ry={2.8} transform="rotate(20 88 122)" />
                      <ellipse cx={85.4} cy={133} rx={1.2} ry={2.8} transform="rotate(10 85.4 133)" />
                      <ellipse cx={152} cy={122} rx={1.2} ry={2.8} transform="rotate(-20 152 122)" />
                      <ellipse cx={154.6} cy={133} rx={1.2} ry={2.8} transform="rotate(-10 154.6 133)" />
                    </g>
                  )}
                  <g className="ok-wet" fill="none" stroke={mix(fur.base, ART.glint, 0.6)} strokeWidth={2.4} strokeLinecap="round">
                    <path d="M85 134 Q83 148 86 160" />
                  </g>
                  <g transform={flip === -1 ? 'translate(240 0) scale(-1 1)' : undefined}>
                    <path data-bib="" transform={`translate(${BIB_BOX.x} ${BIB_BOX.y})`} d={bibPath(look.bibSeed)} fill={fur.muzzle} fillOpacity={0.92}
                      stroke={fur.shade} strokeOpacity={0.55} strokeWidth={0.9} />
                  </g>
                  {n >= 2 && (
                    <g>
                      {stone && <g><circle cx={93} cy={132} r={5} fill={stone} stroke={fur.outline} strokeWidth={1.3} /><circle cx={91.4} cy={130.2} r={1.3} fill={ART.glint} opacity={0.6} /></g>}
                      <path d="M87 127 Q88 139 99 141" fill="none" stroke={fur.outline} strokeWidth={2.2} strokeLinecap="round" />
                    </g>
                  )}
                  {wear.body && <g transform="translate(120 140)">{item('body')}</g>}
                  {ringed && (
                    <path d={`M${120 - half} ${wetY} Q120 ${wetY + 15} ${120 + half} ${wetY} A${BODY.rx} ${BODY.ry} 0 0 1 ${120 - half} ${wetY}Z`} fill={ART.water} opacity={0.45} />
                  )}
                </>,
              )}
              {wear.neck && <g transform="translate(120 100)">{item('neck')}</g>}
              {def.prop && <PropOnBody kind={def.prop} />}
              {!armsHidden && !over('L') && arm('L')}
              {!armsHidden && !over('R') && arm('R')}
              {at.head(
                <Head look={look} stage={stage} shaggy={shaggy} fur={fur} face={faceDef} pose={asked} sw={sw} detail={2} life={{ rhythm, loops }}
                  faceItem={wear.face} headItem={wear.head} drop={drop === 'head' || drop === 'face' ? drop : null} />,
              )}
              {!armsHidden && over('L') && arm('L')}
              {!armsHidden && over('R') && layer === 'all' && arm('R')}
              {held === 'belly' && wear.held && <g transform={place(120, 150, -rootR)}>{item('held')}</g>}
              {def.idle === 'rub' && <PropFront kind="puffs" motion={idle} color={fur.base} outline={fur.outline} />}
              {faceDef.zzz && idle && <PropFront kind="zzz" motion />}
            </>,
          )}
          {ringed && (
            <g transform="translate(0 6)"><g className={breathing ? 'ok-ripple' : undefined} fill="none" strokeLinecap="round">
              <path d={`M${-RING.rx} 0 A${RING.rx} ${RING.ry} 0 0 0 ${RING.rx} 0`} stroke={ART.water} strokeWidth={2.6} opacity={0.85} />
              <path d={`M${-RING.rx * 0.72} ${RING.ry * 0.72} A${RING.rx} ${RING.ry} 0 0 0 ${-4} ${RING.ry}`} stroke={ART.waterLine} strokeWidth={2} opacity={0.9} />
              <path d={`M${RING.rx * 0.42} ${RING.ry * 0.92} L${RING.rx * 0.6} ${RING.ry * 0.82}`} stroke={ART.waterLine} strokeWidth={2} opacity={0.9} />
            </g></g>
          )}
          {def.prop === 'splash' && <PropFront kind="splash" motion={idle} delay={props.delay} />}
        </g>
      </g>
      {sky && <g transform="translate(120 10)"><SkyGlyph icon={sky} /></g>}
    </g>
  );
});
