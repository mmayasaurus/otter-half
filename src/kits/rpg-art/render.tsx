// Shared by every component of the kit: SvgNode -> React, accessibility attributes, safe sizes and ids.
import { createElement, useId } from 'react';
import type { CSSProperties, ReactElement, ReactNode, SVGProps } from 'react';
import type { SvgNode } from './types';

const PROP: Record<string, string> = {
  'class': 'className', 'stroke-width': 'strokeWidth', 'stroke-linejoin': 'strokeLinejoin', 'stroke-linecap': 'strokeLinecap',
  'stroke-dasharray': 'strokeDasharray', 'paint-order': 'paintOrder', 'stop-color': 'stopColor', 'stop-opacity': 'stopOpacity', 'clip-path': 'clipPath',
};

export function parseStyle(css: string): CSSProperties {
  const out: Record<string, string> = {};
  for (const rule of css.split(';')) {
    const cut = rule.indexOf(':');
    if (cut < 0) continue;
    const name = rule.slice(0, cut).trim();
    out[name.startsWith('--') ? name : name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = rule.slice(cut + 1).trim();
  }
  return out as CSSProperties;
}

function props(attrs: SvgNode['attrs']): Record<string, unknown> {
  return Object.fromEntries(Object.entries(attrs).map(([k, v]) => [PROP[k] ?? k, k === 'style' ? parseStyle(String(v)) : v]));
}

export function toReact(node: SvgNode, key?: number): ReactElement {
  return createElement(node.tag, { ...props(node.attrs), key }, ...(node.children ?? []).map(toReact));
}
/** The children of a composed root, so a component can put its own attributes on the `<svg>`. */
export const inside = (root: SvgNode): ReactNode => (root.children ?? []).map(toReact);
export const rootProps = (root: SvgNode): SVGProps<SVGSVGElement> => props(root.attrs) as SVGProps<SVGSVGElement>;

/** With a title: an image with that name. Without: decoration, hidden from assistive technology. */
export function a11y(title?: string): SVGProps<SVGSVGElement> {
  return title ? { 'role': 'img', 'aria-label': title, 'focusable': 'false' } : { 'aria-hidden': true, 'focusable': 'false' };
}
export const px = (size: number | undefined, fallback: number): number =>
  (typeof size === 'number' && Number.isFinite(size) && size > 0 ? size : fallback);

/** A useId that is safe inside `url(#…)`. */
export const useUid = (): string => useId().replace(/[^A-Za-z0-9_-]/g, '');
