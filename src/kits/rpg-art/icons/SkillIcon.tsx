import type { JSX } from 'react';
import type { CallingId, Id } from '@/kits/rpg-engine';
import { CALLINGS } from '../ids';
import { px } from '../render';
import { SKILL_GLYPHS } from '../shapes/glyphs';
import { Icon } from './glyphs';

/** Roundel edge per Calling, so a Calling is never told by colour alone. */
type Edge = 'plain' | 'notched' | 'wavy' | 'scalloped' | 'rayed' | 'cogged';
export const EDGES: Record<CallingId, Edge> = {
  breakwater: 'plain', whipcord: 'notched', weatherhand: 'wavy', kelpwright: 'scalloped', lightkeeper: 'rayed', rigger: 'cogged',
};

/** Radius along the edge; `t` runs 0..1 round the circle. */
const RADIUS: Record<Edge, (t: number) => number> = {
  plain: () => 14,
  notched: (t) => (((t * 8) % 1) < 0.14 ? 12 : 14.2),
  wavy: (t) => 13.8 + 0.8 * Math.sin(t * Math.PI * 24),
  scalloped: (t) => 12.6 + 1.9 * Math.abs(Math.sin(t * Math.PI * 12)),
  rayed: (t) => 12.4 + 2.8 * Math.max(0, 1 - 5 * Math.abs(((t * 16) % 1) - 0.5)),
  cogged: (t) => (((t * 10) % 1) < 0.5 ? 14.6 : 12.8),
};
const cache = new Map<Edge, string>();
export function roundel(edge: Edge): string {
  let d = cache.get(edge);
  if (!d) {
    const steps = edge === 'plain' ? 48 : 160;
    d = Array.from({ length: steps }, (_, i) => {
      const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
      const r = RADIUS[edge](i / steps);
      return `${i ? 'L' : 'M'}${(16 + r * Math.cos(a)).toFixed(1)} ${(16 + r * Math.sin(a)).toFixed(1)}`;
    }).join('') + 'Z';
    cache.set(edge, d);
  }
  return d;
}

/** 'sk-loop-whipcord' -> glyph 'loop' in Whipcord's roundel. Unknown glyphs show the open paw. */
export function parseSkillIcon(id: Id): { glyph: Id; calling?: CallingId } {
  const rest = String(id).replace(/^sk-/, '');
  const calling = CALLINGS.find((c) => rest === c || rest.endsWith(`-${c}`));
  const glyph = calling ? rest.slice(0, -calling.length - 1) : rest;
  return { glyph: Object.hasOwn(SKILL_GLYPHS, glyph) ? glyph : 'basic', ...(calling ? { calling } : {}) };
}

/** `id` is `SkillDef.icon`, not the skill's id. */
export function SkillIcon(p: { id: Id; size?: number; dim?: boolean; title?: string }): JSX.Element {
  const { glyph, calling } = parseSkillIcon(p.id);
  const art = SKILL_GLYPHS[glyph]!;
  const color = calling ? `var(--rpga-calling-${calling})` : 'var(--oh-ink-2)';
  const edge = roundel(calling ? EDGES[calling] : 'plain');
  return (
    <Icon size={px(p.size, 40)} box={32} title={p.title} fill="none" opacity={p.dim ? 0.45 : undefined} data-glyph={glyph}>
      <path d={edge} fill={calling ? 'var(--oh-surface)' : 'var(--oh-surface-2)'} stroke={calling ? color : 'var(--oh-line-strong)'} strokeWidth={1.3} />
      {calling && <path d={edge} fill={color} fillOpacity={0.22} />}
      <g transform="translate(16 16) scale(.78) translate(-12 -12)">
        {art.s && <path d={art.s} stroke={color} strokeWidth={art.w ?? 2} />}
        {art.f && <path d={art.f} fill={color} />}
      </g>
    </Icon>
  );
}
