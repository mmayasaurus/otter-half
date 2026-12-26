// composeHero is the one source of truth for a figure: React renders its tree, the raster path serialises it.
import { hash32 } from '@/kits/rpg-engine';
import type { HeroLook, Id, MarkId } from '@/kits/rpg-engine';
import { isDark, mix } from '../color';
import { gearInfo, pickGear } from '../gear-index';
import { normalizeLook, stableStringify } from '../look';
import { GEAR_ART } from '../shapes/gear';
import { KIN_ART, WING_TIP } from '../shapes/kin';
import type { EarDef } from '../shapes/kin';
import { MARK_ART } from '../shapes/marks';
import { BELLY, BISCUIT_BITTEN, BISCUIT_WHOLE, CORD, FOOT, LINE_COIL, SCRIBBLE, TORSO } from '../shapes/shared';
import { EXPRESSIONS, LAYER_ORDER } from '../types';
import type { Expression, Facing, LayerSlot, Pose, PoseDef, SvgNode, Tint } from '../types';
import { gearStyle, gearVars, INK, isDarkGear, limb, sleeve } from './dress';
import { drawFace } from './faces';
import {
  BODY_ANCHOR, bodyPoint, elbow, GROUND, HEAD_ANCHOR, headPoint, POSE_TABLE, r1, SHOULDER_B, SHOULDER_F, TAIL_ROOT,
} from './poses';
import { g, moving, n, OUTLINE, paint, partNode, parts } from './tree';

export type Aura = MarkId | 'tether';
export type Prop = 'biscuit' | 'coil';
type Xy = readonly [number, number];

export interface RigInput {
  look: HeroLook; gearArt?: readonly Id[]; pose?: Pose; expression?: Expression; facing?: Facing;
  aura?: Aura; uid: string; animate: boolean; shadow?: boolean;
  /** Pair scenes nudge a hand to a meeting point, stow a tool or add a prop. */
  handF?: [number, number]; stow?: boolean; prop?: Prop;
  /** Leaves out arms, tail, feet and hand gear. */
  bust?: boolean;
}
export interface ComposeInput extends RigInput { crop?: 'figure' | 'portrait' }

/** Colour properties of one figure, as an inline style. */
export function lookStyle({ main, accent, trim }: HeroLook['palette']): string {
  return `--rpg-main:${main};--rpg-accent:${accent};--rpg-trim:${trim};--rpg-ink:${mix(main, INK, 0.62)};--rpg-shade:${mix(main, INK, 0.18)};--rpg-blush:rgb(232 143 134 / 0.55)`;
}
const MOTION: Record<Pose, string> = {
  idle: 'breathe', ready: 'bob', act: 'lunge', guard: 'settle', cheer: 'hop', frazzled: '', sit: 'breathe-slow', pull: 'tug', wave: 'breathe',
};
const SITTING: ReadonlySet<Pose> = new Set<Pose>(['frazzled', 'sit']);

const at = (p: Xy): string => `translate(${r1(p[0])} ${r1(p[1])})`;
const turn = (deg: number): string => (deg ? ` rotate(${deg})` : '');

export const MOTE_STARTS: readonly [number, number][] = [[0, -6.6], [-8.8, -0.4], [8.8, -0.4]];

function auraMotes(aura: Aura, animate: boolean): SvgNode[] {
  const mote = (inner: SvgNode[], i: number): SvgNode => (animate
    ? n('g', { class: 'rpga-anim-orbit', style: `animation-delay:${-i * 933}ms;transform:translate(${MOTE_STARTS[i]![0]}px,${MOTE_STARTS[i]![1]}px)` }, inner)
    : g(at(MOTE_STARTS[i]!), inner));
  if (aura === 'tether') {
    const bead = () => [n('circle', { 'cx': 0, 'cy': 0, 'r': 2, 'fill': '#F2B84B', 'stroke': '#7A4E12', 'stroke-width': 0.9 })];
    if (animate) {
      return [n('g', { class: 'rpga-anim-swing' }, [
        n('path', { 'd': 'M-9-1Q0 4.5 9-3', 'fill': 'none', 'stroke': '#F2B84B', 'stroke-width': 1.3 }), g(at([-9, -1]), bead()), g(at([9, -3]), bead())])];
    }
    return [n('path', { 'd': 'M-9-1Q0 4.5 9-3', 'fill': 'none', 'stroke': '#F2B84B', 'stroke-width': 1.3 }), g(at([-9, -1]), bead()), g(at([9, -3]), bead())];
  }
  const { shape, color } = MARK_ART[aura];
  return [0, 1, 2].map((i) => mote([n('path', {
    'd': shape, 'transform': 'scale(.24) translate(-12 -12)', 'fill': color, 'stroke': mix(color, INK, 0.5), 'stroke-width': 3 })], i));
}

export interface Rig {
  defs: SvgNode[]; backdrop: SvgNode[]; slots: SvgNode[]; style: string; dark: boolean; look: HeroLook;
  /** The near paw once more, for a scene that shows it in front of a face or a beak. */
  paw: SvgNode[];
}

/** The slot groups of one figure in world units, facing right, plus what its wrapper needs. */
export function composeRig(i: RigInput): Rig {
  const look = normalizeLook(i.look);
  const kin = KIN_ART[look.kin] ?? KIN_ART.otter!;
  const pose: Pose = i.pose !== undefined && Object.hasOwn(POSE_TABLE, i.pose) ? i.pose : 'idle';
  const def: PoseDef = POSE_TABLE[pose];
  const expression = i.expression ? (EXPRESSIONS.includes(i.expression) ? i.expression : 'calm') : def.expression;
  // A newer content pack may name an aura this build cannot draw: then there is none, rather than a wrong one.
  const aura = i.aura === 'tether' || (i.aura && Object.hasOwn(MARK_ART, i.aura)) ? i.aura : undefined;
  const { animate, bust = false } = i;
  const worn = pickGear(i.gearArt ?? []);
  const dark = isDark(look.palette.main);
  const defs: SvgNode[] = [];
  const slots = new Map<LayerSlot, SvgNode[]>();
  const put = (slot: LayerSlot, ...nodes: SvgNode[]) => { if (nodes.length) slots.set(slot, [...(slots.get(slot) ?? []), ...nodes]); };

  const handF = i.handF ?? def.handF;
  const handB = def.handB;
  const bodyT = `${at(def.hip)}${turn(def.lean)}${def.squash[0] === 100 && def.squash[1] === 100 ? '' : ` scale(${def.squash[0] / 100} ${def.squash[1] / 100})`}`;
  const headT = `${at([def.head[0], def.head[1]])}${turn(def.head[2])}`;
  const kinHead = `scale(${kin.headScale[0]} ${kin.headScale[1]})`;
  const head = (nodes: SvgNode[]): SvgNode => g(headT, moving(animate && pose === 'frazzled', 'wobble', nodes));
  const gear = (id: Id, nodes: SvgNode[], transform?: string): SvgNode =>
    n('g', { ...(transform ? { transform } : {}), style: gearStyle(id, look.palette.trim) }, nodes);
  /** Tools stand out from the body, so a deep one needs its own rim unless the whole figure has one. */
  const tool = (id: Id, nodes: SvgNode[], transform: string): SvgNode => {
    const node = gear(id, nodes, transform);
    return !dark && isDarkGear(id, look.palette.trim) ? { ...node, attrs: { ...node.attrs, class: 'rpga-rim' } } : node;
  };
  const mark = kin.markings[look.markings ?? 'none'] ?? {};
  const pawTint: Tint = mark.paws ? 'accent' : 'main';
  const garb = worn.garb ? GEAR_ART[gearInfo(worn.garb)!.shape] : undefined;
  const mitts = garb?.on === 'paws' || garb?.on === 'near-paw';
  /** What a holding paw shows around a handle: fur, or the wool over it. */
  const gripFill = worn.garb && mitts ? gearVars(worn.garb, look.palette.trim)['--g1']! : paint(pawTint);

  // ---- body ------------------------------------------------------------------------------------
  if (!bust) {
    const tail = kin.tails[look.tail] ?? Object.values(kin.tails)[0]!;
    put('tail', g(bodyT, [g(`${at(TAIL_ROOT)}${turn(def.tail)}`,
      moving(animate, pose === 'act' ? 'whip' : 'sway', parts(tail)))]));
  }
  const shod = (at3: [number, number, number], back: boolean): SvgNode[] => [...foot(at3, back),
    ...(worn.garb && garb?.on === 'feet' ? [gear(worn.garb, parts(garb.worn!), `${at([at3[0], at3[1]])}${turn(at3[2])}`)] : [])];
  const foot = ([x, y, deg]: [number, number, number], back: boolean): SvgNode[] => {
    if (kin.foot === 'toes') {
      const hip = bodyPoint(def, [back ? -4 : 4, -5]);
      const leg = `M${hip[0]} ${hip[1]}L${x} ${r1(y - 0.6)}`;
      const toes = `M${x} ${r1(y - 0.8)}L${r1(x - 3)} ${r1(y + 0.9)}M${x} ${r1(y - 0.8)}L${r1(x + 4.4)} ${r1(y + 0.9)}M${x} ${r1(y - 0.8)}L${r1(x + 1)} ${r1(y + 1)}`;
      const d = SITTING.has(pose) ? `${leg}M${x} ${y}l2.6-2.6M${x} ${y}l3.6-.4M${x} ${y}l2.4 1.2` : leg + toes;
      return [n('path', { d, 'fill': 'none', 'stroke-width': 3 }), n('path', { d, 'fill': 'none', 'stroke': 'var(--rpg-trim)', 'stroke-width': 1.6 })];
    }
    const tint: Tint = mark.paws ? 'accent' : back ? 'shade' : 'main';
    return [g(`${at([x, y])}${turn(deg)}${kin.footScale === 1 ? '' : ` scale(${kin.footScale} 1)`}`,
      [partNode({ ...FOOT[0]!, f: tint }), partNode(FOOT[1]!)])];
  };
  const feet = bust ? [] : [...shod(def.feet[0], true), ...shod(def.feet[1], false)];
  const torso = g(bodyT, [
    partNode({ d: kin.torso ?? TORSO, f: 'main' }), partNode({ d: kin.belly ?? BELLY, f: 'accent', s: 0 }),
    ...parts(mark.body ?? []),
    partNode({ d: CORD, f: 'none', s: 'ink', w: 3 }), partNode({ d: CORD, f: 'none', s: 'trim', w: 1.8 }),
  ]);
  put('body', ...(SITTING.has(pose) ? [torso, ...feet] : [...feet, torso]));

  // ---- garb and charm --------------------------------------------------------------------------
  if (worn.garb && garb && !garb.on) {
    if (garb.hat) {
      put('hat-back', head([gear(worn.garb, parts(garb.back ?? []))]));
      put('hat-front', head([gear(worn.garb, parts(garb.parts))]));
    } else {
      if (garb.back) put('cape-back', gear(worn.garb, parts(garb.back), bodyT));
      put('garb', gear(worn.garb, parts(garb.parts), bodyT));
    }
  }
  if (worn.charm) {
    const shape = gearInfo(worn.charm)!.shape;
    const art = GEAR_ART[shape]!;
    const spot = BODY_ANCHOR[art.charmAt ?? 'chest'];
    const ring = shape === 'bell' && pose === 'cheer' ? [partNode({ d: 'M-5.4-1.4C-6.6 .2-6.6 1.8-5.6 3.2M5.4-1.4C6.6 .2 6.6 1.8 5.6 3.2', f: 'none', s: 'g1', w: 1 })] : [];
    put('garb', g(bodyT, [gear(worn.charm, [...parts(art.parts), ...ring], at(spot))]));
  }

  // ---- arms ------------------------------------------------------------------------------------
  const along = (e: Xy, hand: Xy): string => `${at(hand)}${turn(Math.round((Math.atan2(hand[1] - e[1], hand[0] - e[0]) * 180) / Math.PI))}`;
  const pawAt = (e: Xy, hand: Xy, fill: Tint, near: boolean): SvgNode[] => [
    kin.paw === 'wing' ? g(along(e, hand), [partNode({ d: WING_TIP, f: fill })])
      : n('circle', { cx: r1(hand[0]), cy: r1(hand[1]), r: 3, fill: paint(fill) }),
    ...(worn.garb && mitts && (near || garb!.on === 'paws') ? [gear(worn.garb, parts(garb!.worn!), along(e, hand))] : []),
  ];
  const arm = (shoulder: Xy, hand: Xy, bend: number, near: boolean): SvgNode[] => {
    const s = bodyPoint(def, shoulder);
    const e = elbow(s, hand, bend);
    const out = limb(`M${s[0]} ${s[1]}Q${r1(e[0])} ${r1(e[1])} ${r1(hand[0])} ${r1(hand[1])}`, near ? 'main' : 'shade');
    out.push(...pawAt(e, hand, near || mark.paws ? pawTint : 'shade', near));
    if (worn.garb && garb?.sleeves) {
      out.push(gear(worn.garb, sleeve(s, e, hand, near)));
    }
    return out;
  };
  const bendF = def.raised ? -3 : 3;
  if (!bust) {
    put('arm-back', ...arm(SHOULDER_B, handB, -3, false));
    const s = bodyPoint(def, SHOULDER_F);
    const swing = (cls: string, nodes: SvgNode[]): SvgNode[] =>
      (animate ? [g(at(s), moving(true, cls, [g(at([-s[0], -s[1]]), nodes)]))] : nodes);
    const front = arm(SHOULDER_F, handF, bendF, true);
    // A raised arm goes up behind the head, or it would hide the face.
    put(def.raised ? 'arm-back' : 'arm-front', ...(pose === 'wave' ? swing('wave', front) : pose === 'frazzled' ? swing('nibble', front) : front));

    // ---- what the paws hold --------------------------------------------------------------------
    if (worn.tool) {
      const art = GEAR_ART[gearInfo(worn.tool)!.shape]!;
      const where = i.stow && def.toolAt === 'hand' ? 'back' : def.toolAt;
      const nodes = parts(art.parts);
      if (art.glow) {
        const id = `rpga-${i.uid}-glow`;
        defs.push(n('radialGradient', { id }, [
          n('stop', { 'offset': 0, 'stop-color': '#FFD777', 'stop-opacity': 0.75 }), n('stop', { 'offset': 1, 'stop-color': '#FFD777', 'stop-opacity': 0 })]));
        nodes.unshift(n('circle', { cx: art.glow[0], cy: art.glow[1], r: art.glow[2], fill: `url(#${id})`, stroke: 'none' }));
      }
      if (where === 'hand') {
        const grip = n('ellipse', { cx: 0, cy: 0.6, rx: 1.9, ry: 1.4, fill: gripFill });
        put('tool-front', tool(worn.tool, [...nodes, grip], `${at(handF)}${turn(def.toolRot)}`));
      } else if (where === 'back') {
        put('tool-back', g(bodyT, [tool(worn.tool, nodes, `${at(BODY_ANCHOR.back)}${turn(pose === 'cheer' ? STOW_ROT_CHEER : STOW_ROT)}`)]));
      } else {
        const [x, y, deg] = art.ground ?? [GROUND[0], GROUND[1], 87];
        put('tool-front', tool(worn.tool, nodes, `${at([x, y])}${turn(deg)}`));
      }
    }
    const prop = i.prop ?? (pose === 'frazzled' ? 'biscuit' : undefined);
    if (prop) {
      const nodes = prop === 'coil' ? parts(LINE_COIL)
        : [...parts(BISCUIT_BITTEN), ...(animate ? moving(true, 'first-bite', parts(BISCUIT_WHOLE)) : [])];
      const held = [g(at(handF), nodes), n('ellipse', { cx: r1(handF[0]), cy: r1(handF[1] + 0.9), rx: 2.3, ry: 1.6, fill: gripFill })];
      put('tool-front', ...(pose === 'frazzled' ? swing('nibble', held) : held));
    }
  }

  // ---- head ------------------------------------------------------------------------------------
  put('head', head([g(kinHead, [...parts(kin.head), ...parts(mark.head ?? [])])]));
  put('face', head([g(kinHead, drawFace({
    expression, face: look.face, beak: kin.mouth === 'beak', darkFur: dark, animate,
    blinkMs: hash32(stableStringify(look)) % 3000, ...(kin.whiskers ? { whiskers: kin.whiskers } : {}),
  }))]));
  const ears: EarDef = kin.ears[look.ears] ?? Object.values(kin.ears)[0]!;
  const ear = (near: boolean): SvgNode[] => {
    const nodes = parts(near ? ears.near : ears.far);
    const tip = near ? ears.tip : ears.tipFar ?? ears.tip;
    if (mark.eartips && tip && nodes.length) nodes.push(partNode({ d: tip, f: 'trim', s: 0 }));
    return nodes.length ? [g(`${at(kin.earAt[near ? 0 : 1])}${turn((near ? ears.nearRot : ears.farRot) ?? 0)}`,
      moving(animate && pose === 'cheer', 'flick', nodes))] : [];
  };
  put('ears', head([...ear(false), ...ear(true)]));

  // ---- fx --------------------------------------------------------------------------------------
  const crown = headPoint(def, HEAD_ANCHOR.headTop);
  if (pose === 'frazzled') {
    put('fx', g(at([crown[0] + 13, crown[1] - 3]), moving(animate, 'spin',
      [n('path', { 'd': SCRIBBLE, 'fill': 'none', 'stroke': '#8D8577', 'stroke-width': 1.4 })])));
  }
  if (aura && !bust) put('fx', g(at([crown[0], crown[1] + 1]), auraMotes(aura, animate)));

  const backdrop: SvgNode[] = [];
  const cx = SITTING.has(pose) ? 35 : 32;
  if (i.shadow !== false && !bust) backdrop.push(n('ellipse', { cx, cy: 58.5, rx: SITTING.has(pose) ? 16 : 13, ry: 2.6, fill: 'rgb(var(--oh-shadow-rgb, 94 64 22) / 0.18)', stroke: 'none' }));
  if (aura && !bust) {
    const color = aura === 'tether' ? '#F2B84B' : MARK_ART[aura].color;
    const id = `rpga-${i.uid}-ring`;
    defs.push(n('radialGradient', { id }, [n('stop', { 'offset': 0.45, 'stop-color': color, 'stop-opacity': 0 }), n('stop', { 'offset': 1, 'stop-color': color, 'stop-opacity': 0.55 })]));
    backdrop.push(n('ellipse', { cx, cy: 58, rx: 17, ry: 4, 'fill': `url(#${id})`, 'stroke': color, 'stroke-width': 1.1 }));
  }

  const cls = animate ? MOTION[pose] : '';
  return {
    defs, backdrop, dark, look, style: lookStyle(look.palette),
    paw: pawAt(elbow(bodyPoint(def, SHOULDER_F), handF, bendF), handF, pawTint, true),
    slots: LAYER_ORDER.filter((s) => slots.has(s)).map((s) => n('g', cls && !(pose === 'cheer' && s === 'fx')
      ? { 'data-slot': s, 'class': `rpga-anim-${cls}` } : { 'data-slot': s }, slots.get(s)!)),
  };
}

/** A stowed tool leans back over the far shoulder, business end up, where it can be seen. */
const STOW_ROT = -40;
/** Lower when the far arm is up, or the arm would lie right on top of it. */
const STOW_ROT_CHEER = -72;

/** Head-and-shoulders window per Kin, on the 64 box: [x, y, side]. */
export const PORTRAIT_BOX: Record<Id, [number, number, number]> = { otter: [13.4, 2.6, 38], hare: [11, -2, 44], heron: [12, 1.6, 42] };

/** A whole figure as an `<svg>` tree. The caller adds width, height and accessibility attributes. */
export function composeHero(i: ComposeInput): SvgNode {
  const portrait = i.crop === 'portrait';
  const rig = composeRig(portrait ? { ...i, bust: true, animate: false } : i);
  const [x, y, side] = portrait ? PORTRAIT_BOX[rig.look.kin] ?? PORTRAIT_BOX.otter! : [0, 0, 64];
  const mirrored = i.facing === 'left';
  const defs = rig.defs;
  let art: SvgNode[] = [...rig.backdrop, ...rig.slots];
  if (mirrored) art = [g(portrait ? `translate(${r1(2 * x + side)} 0) scale(-1 1)` : 'translate(64 0) scale(-1 1)', art)];
  return n('svg', {
    viewBox: `${x} ${y} ${side} ${side}`, ...OUTLINE, ...(portrait ? {} : { overflow: 'visible' }),
    ...(rig.dark ? { class: 'rpga-rim' } : {}), style: rig.style,
  }, [...(defs.length ? [n('defs', {}, defs)] : []), ...art]);
}

/** A round head-and-shoulders picture. `disc` and `ring` are CSS colours. */
export function composePortrait(i: { look: HeroLook; gearArt?: readonly Id[]; expression?: Expression; uid: string; disc: string; ring?: string }): SvgNode {
  const worn = pickGear(i.gearArt ?? []);
  const kept = [worn.garb, worn.charm && GEAR_ART[gearInfo(worn.charm)!.shape]!.charmAt === 'neck' ? worn.charm : undefined].filter((id) => id !== undefined);
  const root = composeHero({ look: i.look, gearArt: kept, uid: i.uid, animate: false, crop: 'portrait', ...(i.expression ? { expression: i.expression } : {}) });
  const [x, y, side] = String(root.attrs.viewBox).split(' ').map(Number) as [number, number, number];
  const r = side / 2;
  const circle = { cx: r1(x + r), cy: r1(y + r) };
  const w = side / 22;
  const clip = `rpga-${i.uid}-clip`;
  return { ...root, children: [
    n('defs', {}, [n('clipPath', { id: clip }, [n('circle', { ...circle, r: r1(r - w / 2) })])]),
    n('circle', { ...circle, r: r1(r - w / 2), fill: i.disc, stroke: 'none' }),
    n('g', { 'clip-path': `url(#${clip})` }, root.children),
    n('circle', { ...circle, 'r': r1(r - w / 2), 'fill': 'none', 'stroke': i.ring ?? 'var(--rpg-ink)', 'stroke-width': r1(i.ring ? w : w * 0.6) }),
  ] };
}
