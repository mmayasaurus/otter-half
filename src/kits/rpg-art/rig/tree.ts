// The small drawing tree that both React and the SVG string come from.
import type { Part, SvgNode, Tint } from '../types';

export const n = (tag: string, attrs: SvgNode['attrs'], children?: SvgNode[]): SvgNode => (children ? { tag, attrs, children } : { tag, attrs });
export const g = (transform: string | undefined, children: SvgNode[]): SvgNode => n('g', transform ? { transform } : {}, children);
/** An animated wrapper; plain pass-through when nothing moves. CSS transforms replace attributes, so it never carries one. */
export const moving = (on: boolean, cls: string, children: SvgNode[], style?: string): SvgNode[] =>
  (on ? [n('g', style ? { class: `rpga-anim-${cls}`, style } : { class: `rpga-anim-${cls}` }, children)] : children);

const VARS: Record<string, string> = {
  main: 'var(--rpg-main)', accent: 'var(--rpg-accent)', trim: 'var(--rpg-trim)', shade: 'var(--rpg-shade)', ink: 'var(--rpg-ink)',
  blush: 'var(--rpg-blush)', g1: 'var(--g1)', g2: 'var(--g2)', g3: 'var(--g3)', none: 'none',
};
export const paint = (t: Tint): string => VARS[t] ?? t;

/** Attributes every drawing's root carries: the shared ink outline. */
export const OUTLINE = { 'stroke': 'var(--rpg-ink)', 'stroke-width': 1.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'paint-order': 'stroke' };

export function partNode(p: Part): SvgNode {
  const attrs: SvgNode['attrs'] = { d: p.d, fill: paint(p.f ?? 'none') };
  if (p.s === 0) attrs.stroke = 'none';
  else if (p.s !== undefined) attrs.stroke = paint(p.s);
  if (p.w !== undefined) attrs['stroke-width'] = p.w;
  if (p.o !== undefined) attrs.opacity = p.o;
  return n('path', attrs);
}
export const parts = (list: readonly Part[]): SvgNode[] => list.map(partNode);

const esc = (v: string | number) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export function toSvgString(node: SvgNode): string {
  const attrs = Object.entries(node.attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  const inside = (node.text === undefined ? '' : esc(node.text)) + (node.children ?? []).map(toSvgString).join('');
  return inside ? `<${node.tag}${attrs}>${inside}</${node.tag}>` : `<${node.tag}${attrs}/>`;
}
