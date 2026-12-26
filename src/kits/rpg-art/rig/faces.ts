import { BEAK_LOWER, BEAK_UPPER } from '../shapes/kin';
import type { Expression, SvgNode, Tint } from '../types';
import { r1 } from './poses';
import { moving, n, paint, partNode } from './tree';

type EyeKind = 'dot' | 'arc-up' | 'wide' | 'lid' | 'spark';
type MouthKind = 'smile' | 'grin' | 'o' | 'set' | 'drift' | 'wobble';
interface FaceDef { eyes: EyeKind; brows?: [number, number, number]; mouth: MouthKind; blush?: boolean; extra?: 'drop' | 'bubble' | 'glint' }

export const FACES: Record<Expression, FaceDef> = {
  calm: { eyes: 'dot', mouth: 'smile' },
  grin: { eyes: 'arc-up', mouth: 'grin', blush: true },
  oops: { eyes: 'wide', brows: [12, -12, 4.2], mouth: 'o', extra: 'drop' },
  determined: { eyes: 'dot', brows: [-18, 18, 2.8], mouth: 'set' },
  sleepy: { eyes: 'lid', mouth: 'drift', extra: 'bubble' },
  touched: { eyes: 'spark', brows: [10, -10, 3.6], mouth: 'wobble', blush: true, extra: 'glint' },
};

const DARK = '#2A2228' as const;
const line = (d: string, s: Tint = DARK, w = 1.1): SvgNode => partNode({ d, f: 'none', s, w });
const dot = (cx: number, cy: number, r: number, fill: string, more: SvgNode['attrs'] = {}): SvgNode => n('circle', { cx, cy, r, fill, stroke: 'none', ...more });

function eye(kind: EyeKind, r: number, soft: boolean, ring: boolean): SvgNode[] {
  const out: SvgNode[] = [];
  const rim = (k: number) => { if (ring) out.push(dot(0, 0, k + 0.8, paint('accent'))); };
  if (kind === 'arc-up') {
    if (ring) out.push(line(`M${-r - 0.6} .7C-1-1.6 1-1.6 ${r + 0.6} .7`, 'accent', 2.6));
    out.push(line(`M${-r - 0.6} .7C-1-1.6 1-1.6 ${r + 0.6} .7`, DARK, 1.3));
    return out;
  }
  if (kind === 'lid') {
    const slit = `M${-r - 0.5} -.2C-1 1.7 1 1.7 ${r + 0.5} -.2`;
    if (ring) out.push(line(slit, 'accent', 2.8));
    out.push(line(slit, DARK, 1.4), line(`M${-r} -1.9C-.7-2.5 .7-2.5 ${r} -1.9`, ring ? 'accent' : 'ink', 0.7));
    return out;
  }
  if (kind === 'wide') {
    const k = r + 0.4;
    out.push(dot(0, 0, k + 0.7, '#FFFDF6', { 'stroke': DARK, 'stroke-width': 0.6 }), dot(0, 0, k - 0.3, DARK), dot(-0.5, -0.7, 0.6, '#FFFFFF'));
  } else {
    rim(r);
    const k = kind === 'spark' ? r + 0.3 : r;
    out.push(n('ellipse', { cx: 0, cy: 0, rx: k * 0.94, ry: k * 1.1, fill: DARK, stroke: 'none' }), dot(-0.4, -0.6, kind === 'spark' ? 0.7 : 0.5, '#FFFFFF'));
    if (kind === 'spark') out.push(dot(0.6, 0.6, 0.4, '#FFFFFF'), line(`M${-r} 2.3C-.6 2.8 .6 2.8 ${r} 2.3`, 'ink', 0.7));
  }
  if (soft) {
    // A lid over the top of the eye, bowed with it so it reads as gentle rather than tired.
    const k = kind === 'wide' ? r + 0.9 : r + 0.3;
    const low = kind === 'wide' ? -1.2 : -0.6;
    out.push(n('path', { d: `M${-k} ${low}C-1 ${r1(low - 1.3)} 1 ${r1(low - 1.3)} ${k} ${low}L${k} -3H${-k}Z`, fill: 'var(--rpg-main)', stroke: 'none' }),
      line(`M${-k} ${low}C-1 ${r1(low - 1.3)} 1 ${r1(low - 1.3)} ${k} ${low}`, DARK, 0.9));
  }
  return out;
}

const MOUTHS: Record<MouthKind, SvgNode[]> = {
  smile: [line('M-1.9-.3C-1.2 1.2 1.2 1.2 1.9-.3')],
  grin: [n('path', { 'd': 'M-2.3-.7C-1 .1 1 .1 2.3-.7 2.2 1.8 1.2 2.6 0 2.6S-2.2 1.8-2.3-.7Z', 'fill': '#6E2F35', 'stroke': DARK, 'stroke-width': 0.8 }),
    n('path', { d: 'M-1.2 1.7C-.6 1 .8 1 1.3 1.6 .8 2.4-.6 2.5-1.2 1.7Z', fill: '#E88F86', stroke: 'none' })],
  o: [n('ellipse', { cx: 0, cy: 0.6, rx: 1.2, ry: 1.5, fill: '#6E2F35', stroke: DARK, 'stroke-width': 0.8 })],
  set: [line('M-1.4 .4H1L1.8 1.1')],
  drift: [line('M-2 .3C-1.2-.6-.6-.4 0 .3S1.3 1 2 .1')],
  wobble: [line('M-1.9-.2C-1.4 .9-.8 .8-.3 .4S.6 .8 1 .6 1.7 .3 1.9-.3')],
};
/** The same six feelings on the gape line of a closed beak; the open ones are handled by turning the lower half. */
const GAPE: Partial<Record<MouthKind, string>> = {
  smile: 'M5.2 1.8C6.4 3.6 11 3.6 15.4 3.1', set: 'M6.4 4.2C8 3.3 11.6 3.3 15.2 3.3',
  drift: 'M5.8 3.2C7.6 2.5 9 4.2 11 3.4S13.6 3 15 3.1', wobble: 'M5.2 2C6 3.6 7.4 2.8 8.4 3.5S11 3 15.2 3.2',
};

export interface FaceInput { expression: Expression; face: string; beak: boolean; darkFur: boolean; whiskers?: string; animate: boolean; blinkMs: number }

/** Eyes, brows, nose, mouth and extras, head-local. */
export function drawFace(i: FaceInput): SvgNode[] {
  const def = FACES[i.expression] ?? FACES.calm;
  const [bright, wry, soft] = [i.face.endsWith('-bright'), i.face.endsWith('-wry'), i.face.endsWith('-soft')];
  const r = bright ? 1.8 : 1.5;
  const out: SvgNode[] = [];
  if (def.blush) out.push(n('ellipse', { cx: i.beak ? 0.4 : -2.6, cy: i.beak ? 4 : 2.8, rx: 2.3, ry: 1.5, fill: 'var(--rpg-blush)', stroke: 'none' }));

  const blinks = i.animate && def.eyes !== 'arc-up' && def.eyes !== 'lid';
  const at = (x: number, y: number, k: number) => n('g', { transform: `translate(${x} ${y})${k === 1 ? '' : ` scale(${k})`}` },
    moving(blinks, 'blink', eye(def.eyes, r, soft, i.darkFur), `animation-delay:${i.blinkMs}ms`));
  const far: [number, number] = i.beak ? [7, -3.4] : [8, -2.5];
  out.push(at(1.5, -2, 1), at(far[0], far[1], 0.85));

  const brow = (x: number, y: number, deg: number) => n('g', { transform: `translate(${x} ${y}) rotate(${deg})` }, [line('M-1.6 0H1.6', i.darkFur ? 'accent' : 'ink', 1)]);
  const [near, farRot, dy] = def.brows ?? [0, 0, 3];
  // Inner ends point at the nose: the near brow tips its right end, the far brow its left.
  if (def.brows) out.push(brow(1.3, -2 - dy, -near));
  if (def.brows || wry) out.push(brow(far[0] - (wry ? 0.8 : 0), far[1] - dy + 0.3 - (wry ? 0.9 : 0), wry ? -farRot - 6 : -farRot));

  if (i.beak) {
    const open = def.mouth === 'grin' ? 12 : def.mouth === 'o' ? 14 : 0;
    const beakInk = { 'stroke-width': 1.2 };
    out.push(n('g', open ? { transform: `rotate(${open} 7.4 2.8)` } : {}, [n('path', { d: BEAK_LOWER, fill: 'var(--rpg-trim)', ...beakInk })]));
    out.push(n('path', { d: BEAK_UPPER, fill: 'var(--rpg-trim)', ...beakInk }), partNode({ d: 'M9.6 .6C10.4 .7 11 .9 11.6 1.2', f: 'none', s: 'ink', w: 0.8 }));
    const gape = GAPE[def.mouth];
    if (gape) out.push(line(gape, 'ink', 0.9));
  } else {
    if (i.whiskers) out.push(line(i.whiskers, 'ink', 0.7));
    out.push(n('path', { d: 'M8.4 1C8.5-.1 9.5-.5 10.4-.4S12 .1 12 1C11.9 2.2 10.9 2.8 10.2 2.8S8.4 2.1 8.4 1Z', fill: DARK, stroke: 'none' }), dot(9.8, 0.4, 0.4, '#FFFFFF', { opacity: 0.7 }));
    out.push(n('g', { transform: `translate(${wry ? 8.4 : 7.6} 4.9)` }, MOUTHS[def.mouth]));
  }

  if (def.extra === 'drop') out.push(n('path', { 'd': 'M-4.6-6.8C-5.8-5-6.2-4.2-6.2-3.5A1.6 1.6 0 0 0-3-3.5C-3-4.2-3.4-5-4.6-6.8Z', 'fill': '#9ED3E6', 'stroke-width': 0.9 }));
  if (def.extra === 'bubble') out.push(n('circle', { 'cx': 14, 'cy': -5, 'r': 1.9, 'fill': 'none', 'stroke': '#8FC7D8', 'stroke-width': 0.9 }), n('circle', { 'cx': 11.6, 'cy': -1.8, 'r': 0.9, 'fill': 'none', 'stroke': '#8FC7D8', 'stroke-width': 0.8 }));
  if (def.extra === 'glint') out.push(n('path', { d: 'M.4 1.2C-.3 2.2-.5 2.6-.5 3A.9 .9 0 0 0 1.3 3C1.3 2.6 1.1 2.2 .4 1.2Z', fill: '#BFE4F0', stroke: 'none' }));
  return out;
}
