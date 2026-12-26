// Two rigs in one drawing. Hero a stands left and faces right, hero b is mirrored on the right.
import type { HeroLook, Id } from '@/kits/rpg-engine';
import { KNOT, SPARKLE } from '../shapes/shared';
import type { Expression, PairScene, Pose, SvgNode } from '../types';
import { composeRig } from './compose';
import type { Prop, Rig } from './compose';
import { POSE_TABLE, r1 } from './poses';
import { g, moving, n, OUTLINE } from './tree';

export const PAIR_WIDTH: Record<PairScene, number> = { 'side-by-side': 112, 'high-paw': 112, 'pulling': 128, 'one-holds': 112 };
interface Side { x: number; pose: Pose; expression: Expression; handF?: [number, number]; prop?: Prop }
export const PAIR_SCENES: Record<PairScene, [Side, Side]> = {
  'side-by-side': [{ x: 0, pose: 'idle', expression: 'calm' }, { x: 48, pose: 'idle', expression: 'calm' }],
  // Each paw stops short of the middle by almost its own radius, so palm meets palm and both paws show.
  'high-paw': [{ x: 3, pose: 'cheer', expression: 'grin', handF: [50.3, 17] }, { x: 45, pose: 'cheer', expression: 'grin', handF: [50.3, 17] }],
  'pulling': [{ x: 0, pose: 'pull', expression: 'determined' }, { x: 64, pose: 'pull', expression: 'determined' }],
  'one-holds': [{ x: 0, pose: 'ready', expression: 'determined', prop: 'coil' }, { x: 50, pose: 'sit', expression: 'calm', prop: 'biscuit' }],
};
/** Where the two palms touch in 'high-paw', in scene units. */
export const PAW_MEET: readonly [number, number] = [56, 17];

export interface PairInput {
  a: HeroLook; b: HeroLook; scene: PairScene; gearA: Id[]; gearB: Id[]; expressions?: [Expression, Expression];
  tension: number; lit: boolean; animate: boolean; uid: string;
}

/** What a line of unknown tension looks like. */
export const TENSION = 60;
export const lineSag = (tension: number): number =>
  Math.round(((100 - Math.min(100, Math.max(0, Number.isNaN(tension) ? TENSION : tension))) * 6) / 100);

function pullLine(i: PairInput): { defs: SvgNode[]; back: SvgNode[]; line: SvgNode[] } {
  const [hx, hy] = POSE_TABLE.pull.handF;
  const bx = PAIR_WIDTH.pulling - hx;
  const sag = lineSag(i.tension);
  const d = `M${hx} ${hy}Q64 ${hy + sag} ${bx} ${hy}`;
  const y = (x: number) => { const t = (x - hx) / (bx - hx); return hy + 2 * t * (1 - t) * sag; };
  let ticks = '';
  for (let x = hx + 4; x < bx - 2; x += 4) if (Math.abs(x - 64) > 3) ticks += `M${x - 0.8} ${r1(y(x) + 0.9)}l1.6-1.8`;
  const [rope, dark] = i.lit ? ['#F2B84B', '#9A5F14'] : ['#C8A46A', '#7A5C32'];
  const id = `rpga-${i.uid}-line`;
  return {
    defs: i.lit ? [n('radialGradient', { id }, [n('stop', { 'offset': 0, 'stop-color': '#FFD777', 'stop-opacity': 0.8 }), n('stop', { 'offset': 1, 'stop-color': '#FFD777', 'stop-opacity': 0 })])] : [],
    back: i.lit ? [n('ellipse', { 'cx': 64, 'cy': r1(hy + sag / 2), 'rx': 30, 'ry': 12, 'fill': `url(#${id})`, 'stroke': 'none' })] : [],
    line: [
      n('path', { d, 'fill': 'none', 'stroke': dark, 'stroke-width': 3.4 }), n('path', { d, 'fill': 'none', 'stroke': rope, 'stroke-width': 2.2 }),
      n('path', { 'd': ticks, 'fill': 'none', 'stroke': dark, 'stroke-width': 0.7 }),
      g(`translate(64 ${r1(hy + sag / 2)})`, [
        n('path', { 'd': KNOT, 'fill': 'none', 'stroke': dark, 'stroke-width': 3 }), n('path', { 'd': KNOT, 'fill': 'none', 'stroke': rope, 'stroke-width': 1.7 })]),
    ],
  };
}

/** The loose end behind a hauler's paws, and the paws closed over the line. World units of one figure. */
function gripTail(animate: boolean): SvgNode {
  const { handF: [fx, fy], handB: [bx, by] } = POSE_TABLE.pull;
  const d = `M${fx} ${fy}L${bx} ${by}C${bx - 3} ${by + 3} ${bx + 2.4} ${by + 6} ${bx - 1} ${by + 10}`;
  const nub = (x: number, y: number) => n('ellipse', { cx: x, cy: y, rx: 2.3, ry: 2, fill: 'var(--rpg-main)' });
  return g(undefined, moving(animate, 'tug', [
    n('path', { d, 'fill': 'none', 'stroke': '#7A5C32', 'stroke-width': 3.2 }), n('path', { d, 'fill': 'none', 'stroke': '#C8A46A', 'stroke-width': 2 }),
    nub(bx, by), nub(fx, fy)]));
}

/** Line joins for the drawing's own shapes; the ink outline belongs to each hero, whose colours it uses. */
const ROUND = { 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };

export function composePair(i: PairInput): SvgNode {
  const [sa, sb] = PAIR_SCENES[i.scene];
  const rig = (side: Side, look: HeroLook, gearArt: Id[], k: 0 | 1): Rig => composeRig({
    look, gearArt, pose: side.pose, expression: i.expressions?.[k] ?? side.expression, uid: `${i.uid}-${k ? 'b' : 'a'}`,
    animate: i.animate, stow: i.scene !== 'side-by-side', ...(side.handF ? { handF: side.handF } : {}), ...(side.prop ? { prop: side.prop } : {}),
  });
  const [a, b] = [rig(sa, i.a, i.gearA, 0), rig(sb, i.b, i.gearB, 1)];
  const wrap = (r: Rig, k: 0 | 1, nodes: SvgNode[]): SvgNode => n('g', {
    ...OUTLINE,
    'transform': k ? `translate(${sb.x + 64} 0) scale(-1 1)` : `translate(${sa.x} 0)`,
    'style': r.style + (k && i.animate ? ';--rpga-delay:-450ms' : ''), ...(r.dark ? { class: 'rpga-rim' } : {}), 'data-hero': k ? 'b' : 'a',
  }, nodes);
  const pull = i.scene === 'pulling' ? pullLine(i) : undefined;
  const defs = [...a.defs, ...b.defs, ...(pull?.defs ?? [])];
  const children: SvgNode[] = [
    ...(defs.length ? [n('defs', {}, defs)] : []),
    ...(pull?.back ?? []),
    wrap(a, 0, [...a.backdrop, ...a.slots]), wrap(b, 1, [...b.backdrop, ...b.slots]),
  ];
  if (pull) children.push(...pull.line, wrap(a, 0, [gripTail(i.animate)]), wrap(b, 1, [gripTail(i.animate)]));
  if (i.scene === 'high-paw') {
    // Over the faces: a long beak would hide the very thing the picture is about.
    for (const [r, k] of [[a, 0], [b, 1]] as const) children.push(wrap(r, k, moving(i.animate, 'hop', r.paw)));
    children.push(g(`translate(${PAW_MEET[0]} ${PAW_MEET[1] - 7})`, moving(i.animate, 'twinkle', [
      n('path', { 'd': SPARKLE, 'transform': 'scale(1.25)', 'fill': '#FFE08A', 'stroke': '#8A5A12', 'stroke-width': 0.9 }),
      n('path', { 'd': 'M-8-2-6.6-1.4M8-2 6.6-1.4M-5.4-6.4-4.4-5.2M5.4-6.4 4.4-5.2', 'fill': 'none', 'stroke': '#E2B13C', 'stroke-width': 1.2 })])));
  }
  return n('svg', { viewBox: `0 0 ${PAIR_WIDTH[i.scene]} 64`, ...ROUND, overflow: 'visible' }, children);
}
