import type { CSSProperties, JSX, ReactNode, SVGProps } from 'react';
import { hash32 } from '@/kits/rpg-engine';
import type { CallingId, Id, MarkId, NodeKind, Slot } from '@/kits/rpg-engine';
import { useReducedMotion } from '@/core/fx';
import { a11y, px, toReact } from '../render';
import { OUTLINE, parts } from '../rig/tree';
import { CRESTS, NODE_ART, SLOT_GLYPHS } from '../shapes/glyphs';
import { MARK_ART } from '../shapes/marks';
import { MATERIAL_ART, SACK, SACK_TAGS, SACK_TINTS } from '../shapes/materials';
import type { NodeState, Part } from '../types';
import '../rpg-art.css';

export function Icon({ size, box, title, children, ...rest }: { size: number; box: number; title: string | undefined; children: ReactNode } & SVGProps<SVGSVGElement>): JSX.Element {
  return (
    <svg {...a11y(title)} width={size} height={size} viewBox={`0 0 ${box} ${box}`} strokeLinecap="round" strokeLinejoin="round" {...rest}>
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/** Icon art with the same ink outline as the figures. `vars` sets --rpg-ink and the gear colours. */
export const Art = ({ list, vars, transform }: { list: Part[]; vars?: Record<string, string>; transform?: string }): JSX.Element => (
  <g stroke={OUTLINE.stroke} strokeWidth={1.4} paintOrder="stroke" transform={transform} style={{ '--rpg-ink': '#3A2E2A', ...vars } as CSSProperties}>
    {parts(list).map(toReact)}
  </g>
);

export function SlotGlyph(p: { slot: Slot; size?: number; title?: string }): JSX.Element {
  return (
    <Icon size={px(p.size, 40)} box={32} title={p.title} fill="none" stroke="var(--oh-ink-3)" strokeWidth={1.8}>
      <path d={SLOT_GLYPHS[p.slot] ?? SLOT_GLYPHS.memento} />
    </Icon>
  );
}

/** Shape first, colour second: each mark has its own silhouette. `hollow` = it can be applied, but is not there yet. */
export function MarkIcon(p: { mark: MarkId; size?: number; hollow?: boolean; title?: string }): JSX.Element {
  const id: MarkId = Object.hasOwn(MARK_ART, p.mark) ? p.mark : 'lit';
  const m = MARK_ART[id];
  const color = `var(--rpga-mark-${id})`;
  const onPale = id === 'lit' || id === 'warmed';
  return (
    <Icon size={px(p.size, 20)} box={24} title={p.title} fill="none" data-shape={id}>
      {m.rays && <path d={m.rays} stroke={color} strokeWidth={2.2} />}
      {p.hollow
        ? <path d={m.shape} stroke={color} strokeWidth={2} />
        : <path d={m.shape} fill={color} stroke="var(--rpga-mark-edge)" strokeWidth={1.2} paintOrder="stroke" />}
      <path d={m.detail} stroke={p.hollow ? color : onPale ? 'var(--rpga-mark-edge)' : 'var(--rpga-mark-line)'} strokeWidth={1.9} />
    </Icon>
  );
}

export function CallingCrest(p: { calling: CallingId; size?: number; title?: string }): JSX.Element {
  const id: CallingId = Object.hasOwn(CRESTS, p.calling) ? p.calling : 'breakwater';
  const c = CRESTS[id];
  const color = `var(--rpga-calling-${id})`;
  return (
    <Icon size={px(p.size, 40)} box={40} title={p.title} fill="none" stroke={color}>
      <path d={c.frame} fill="var(--oh-surface)" strokeWidth={2.4} />
      <path d={c.frame} fill={color} fillOpacity={0.18} stroke="none" />
      <path d={c.s} strokeWidth={2} />
      {c.f && <path d={c.f} fill={color} stroke="none" />}
    </Icon>
  );
}

/** Accepts an id with or without `mat-`. Anything not drawn yet is a tied sack: 5 cloths by 5 tags. */
export function MaterialIcon(p: { id: Id; size?: number; title?: string }): JSX.Element {
  const id = String(p.id).replace(/^mat-/, '');
  const art = Object.hasOwn(MATERIAL_ART, id) ? MATERIAL_ART[id] : undefined;
  const h = art ? 0 : hash32(id);
  return (
    <Icon size={px(p.size, 28)} box={28} title={p.title} data-art={art ? id : 'sack'}>
      {art ? <Art list={art} /> : (
        <>
          <Art list={SACK} vars={{ '--g1': SACK_TINTS[h % 5]! }} />
          <Art list={[{ d: SACK_TAGS[Math.floor(h / 5) % 5]!, f: '#FBF1DC' }]} transform="translate(18.6 17.6) rotate(8)" />
        </>
      )}
    </Icon>
  );
}

const PAW_PIP = 'M0 1.7C-1.4 1.7-2 1-2 .2S-1-1.1 0-1.1 2-.6 2 .2 1.4 1.7 0 1.7Z';
const PAW_TOES = 'M-1.9-1.5h.01M-.7-2.5h.01M.7-2.5h.01M1.9-1.5h.01';

/** A stop on the expedition map. The state shows in the ring and a badge, never in colour alone. */
export function NodeGlyph(p: { kind: NodeKind; state: NodeState; size?: number; title?: string }): JSX.Element {
  const reduced = useReducedMotion();
  const art = Object.hasOwn(NODE_ART, p.kind) ? NODE_ART[p.kind] : NODE_ART.untangle;
  const { state } = p;
  const ahead = state === 'ahead';
  const ink = ahead ? 'var(--oh-ink-3)' : 'var(--oh-ink)';
  const ring = ahead ? 'var(--oh-ink-3)' : 'var(--oh-ink-2)';
  const k = ahead ? 0.5 : 0.62;
  return (
    <Icon size={px(p.size, 44)} box={32} title={p.title} overflow="visible" fill="none" data-state={state}>
      <g className={state === 'next' && !reduced ? 'rpga-anim-node-bob' : undefined}>
        <circle cx={16} cy={15} r={13} fill={ahead ? 'var(--oh-surface)' : `${art.tone}-soft)`} stroke={ring}
          strokeWidth={state === 'next' ? 1.9 : 1.4} strokeDasharray={ahead ? '2.4 2.6' : undefined} />
        {state === 'here' && <circle cx={16} cy={15} r={10.9} stroke={ring} strokeWidth={1.1} />}
        <g transform={`translate(16 15) scale(${state === 'here' ? 0.54 : k}) translate(-16 -16)`} opacity={state === 'done' ? 0.85 : undefined}>
          {art.shapes && <path d={art.shapes} fill={ahead ? 'none' : `${art.tone})`} stroke={ink} strokeWidth={ahead ? 2.4 : 2} />}
          {art.cord && (ahead ? <path d={art.cord} stroke={ink} strokeWidth={2.6} /> : (
            <><path d={art.cord} stroke={ink} strokeWidth={6} /><path d={art.cord} stroke={`${art.tone})`} strokeWidth={3} /></>
          ))}
          {art.lines && <path d={art.lines} stroke={art.shapes && !ahead && p.kind === 'scene' ? `${art.tone}-ink)` : ink} strokeWidth={2.2} />}
        </g>
        {state === 'next' && (
          <g stroke="var(--oh-ink)" strokeWidth={1.1}>
            <path d="M25 9.4V-.6" /><path d="M25-.4 31.6 2.2 25 4.8Z" fill="var(--oh-accent)" />
          </g>
        )}
      </g>
      {state === 'here' && [11.6, 20.4].map((x, i) => (
        <g key={x} transform={`translate(${x} 30.6) scale(1.4)`}>
          <g className={reduced ? undefined : 'rpga-anim-pip'} style={reduced ? undefined : { animationDelay: `${i * 220}ms` }}>
            <path d={PAW_PIP} fill="var(--oh-ink)" stroke="none" /><path d={PAW_TOES} stroke="var(--oh-ink)" strokeWidth={1.1} />
          </g>
        </g>
      ))}
      {state === 'done' && (
        <g transform="translate(25.6 24.8)" stroke="var(--oh-ink)" strokeWidth={1.1}>
          <circle r={5} fill="var(--oh-surface)" />
          <path d="M0 0C-2-3.2-4.6-2-3.8 .2-3.2 1.6-1.2 1 0 0 2-3.2 4.6-2 3.8 .2 3.2 1.6 1.2 1 0 0ZM0 0-1.8 3M0 0 1.8 3" fill="var(--oh-good)" />
        </g>
      )}
    </Icon>
  );
}
