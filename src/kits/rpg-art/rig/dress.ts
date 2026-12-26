// Gear colours, limbs and sleeves: shared by the figure and the item icons, with no hero parts in it.
import type { Id } from '@/kits/rpg-engine';
import { isDark, mix } from '../color';
import { GEAR_SHAPES, gearInfo, TINTS } from '../gear-index';
import type { SvgNode, Tint } from '../types';
import { elbow, r1 } from './poses';
import { n, paint } from './tree';

export const INK = '#1E1A22';
type Xy = readonly [number, number];

/** Gear colour properties for a tint; `trim` is the wearer's trim colour. */
export function gearVars(id: Id, trim: string): Record<string, string> {
  const info = gearInfo(id)!;
  const [a, b, c] = TINTS[GEAR_SHAPES[info.shape]![2]][info.tint]!;
  return a === 'trim' ? { '--g1': trim, '--g2': mix(trim, INK, 0.3), '--g3': c } : { '--g1': a, '--g2': b, '--g3': c };
}
export const gearStyle = (id: Id, trim: string): string => Object.entries(gearVars(id, trim)).map(([k, v]) => `${k}:${v}`).join(';');

/** Tarred, ink and other deep tints: these get a pale rim in Night Cove, where their outline disappears. */
export const isDarkGear = (id: Id, trim: string): boolean => isDark(gearVars(id, trim)['--g2']!);

export function limb(d: string, color: Tint, w = 5, cap = 'round'): SvgNode[] {
  return [
    n('path', { d, 'fill': 'none', 'stroke-width': w + 1.4, 'stroke-linecap': cap }),
    n('path', { d, 'fill': 'none', 'stroke': paint(color), 'stroke-width': w, 'stroke-linecap': cap }),
  ];
}
/** The part of an arm curve between two fractions of its length parameter. */
function subArm(s: Xy, e: Xy, h: Xy, t0: number, t1: number): string {
  const q = (t: number): [number, number] => [0, 1].map((k) => (1 - t) ** 2 * s[k]! + 2 * t * (1 - t) * e[k]! + t * t * h[k]!) as [number, number];
  const [a, m, b] = [q(t0), q((t0 + t1) / 2), q(t1)];
  const c = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2];
  return `M${r1(a[0])} ${r1(a[1])}Q${r1(c[0]!)} ${r1(c[1]!)} ${r1(b[0])} ${r1(b[1])}`;
}

/** A sleeve over the first part of an arm, with its cuff. The far one is a shade deeper. */
export function sleeve(s: Xy, e: Xy, hand: Xy, near: boolean): SvgNode[] {
  const cloth: Tint = near ? 'g1' : 'g2';
  return [
    n('circle', { cx: s[0], cy: s[1], r: 3.2, fill: paint(cloth) }),
    ...limb(subArm(s, e, hand, 0, 0.62), cloth, 5.8, 'butt'),
    n('circle', { cx: s[0], cy: s[1], r: 2.9, fill: paint(cloth), stroke: 'none' }),
    ...limb(subArm(s, e, hand, 0.56, 0.74), near ? 'g2' : 'g1', 6.4, 'butt'),
  ];
}
/** Two empty sleeves for the icon of a jumper or a jacket, body-local. */
export function armNodes(): SvgNode[] {
  const arm = (s: Xy, hand: Xy, bend: number, near: boolean) => sleeve(s, elbow(s, hand, bend), hand, near);
  return [...arm([-8, -18.6], [-15, -4], -2, false), ...arm([8.4, -18.6], [15.6, -4], 2, true)];
}
