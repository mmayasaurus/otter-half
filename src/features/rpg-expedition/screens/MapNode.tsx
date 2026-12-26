// One stop on the chart: a real button, named in full.
import { useRef } from 'react';
import type { CSSProperties, JSX } from 'react';
import type { MapNode as StopNode } from '@/kits/rpg-engine';
import { isTogether } from '@/kits/rpg-save';
import { followUpOf } from '../logic/flow';
import { foesOf } from '../logic/adapt';
import { pointOf, visible } from '../logic/map';
import { foeLine, isClose, nameOf } from '../logic/names';
import { isUnread } from '../logic/waymarks';
import type { Road } from '../road';
import { KIND, say } from '../strings';
import type { Line } from '../strings';
import { FlagIcon, Glyph, KnotIcon, PawIcon, RingsIcon, ShellIcon } from './bits';

export interface StopView {
  node: StopNode; seen: boolean; name: string;
  state: 'done' | 'here' | 'next' | 'ahead';
  running: boolean; reachable: boolean; mine: boolean; together: boolean; then: boolean; marks: number; unread: boolean;
  /** "Row 3, left lane. Untangling: Kink and Stray Thread. You can go here." */
  label: string;
}
/** Everything that may be said about a stop from here. The chart, the list and the sheets all read this. */
export function stopView(road: Road, node: StopNode): StopView {
  const { exp, index, ch, marks, reach, ways, me } = road;
  const seen = visible(node, exp, road.upTo);
  const close = isClose(node, exp);
  const passed = exp.path.includes(node.id);
  const running = exp.openNodeId === node.id;
  const reachable = !exp.openNodeId && ways.some((w) => w.id === node.id);
  const here = marks.filter((m) => m.nodeId === node.id);
  const mine = reachable && ways.length > 1 && reach.myVote === node.id && !exp.paid.includes(node.id);
  const together = seen && isTogether(node);
  const then = seen && followUpOf(node, ch ?? undefined) !== null;
  const name = seen ? nameOf(index, ch, node, close) : say('node.fog');
  const kind = KIND[node.kind].name;
  const what = !seen ? `${name}.` : name === kind ? `${kind}.` : `${kind}: ${name}.`;
  const facts: Line[] = [
    ...(running ? ['node.running'] : exp.at === node.id ? ['node.here'] : passed ? ['node.done'] : reachable ? ['node.open'] : []) as Line[],
    ...(mine ? ['node.mine' as const] : []), ...(together && !passed ? ['node.together' as const] : []),
    ...(then && !passed ? ['node.then' as const] : []), ...(here.length ? ['node.mark' as const] : []),
  ];
  return {
    node, seen, name, running, reachable, mine, together, then, marks: here.length, unread: here.some((m) => isUnread(m, me)),
    state: running || (exp.at === node.id && exp.status === 'active') ? 'here' : passed ? 'done' : reachable ? 'next' : 'ahead',
    label: [`${say('node.row', { n: node.row + 1 })}, ${say(`lane.${node.lane}`)}.`, what, ...facts.map((f) => say(f))].join(' '),
  };
}
export const foesAt = (road: Road, node: StopNode): ReturnType<typeof foesOf> =>
  (isClose(node, road.exp) && visible(node, road.exp, road.upTo) ? foesOf(road.index, node.defId, node.kind) : []);
export const shortFoes = (road: Road, node: StopNode): string => foeLine(foesAt(road, node));

export function MapNode({ v, onOpen, late, peeked, pairHere }: { v: StopView; onOpen(id: string): void; late: number; peeked: boolean; pairHere: boolean }): JSX.Element {
  const { node } = v;
  const { x, up } = pointOf(node);
  // a disc that was fogged when first drawn turns over when it can be read
  const fogged = useRef(!v.seen);
  const flips = fogged.current && v.seen;
  const passed = v.state === 'done';
  // a name straight above the pair is drawn over them, so that it stays readable
  const named = v.reachable || v.running;
  return (
    <button
      type="button" className="exp-node" style={{ left: `${x}%`, bottom: up, ...(named && !pairHere ? { zIndex: 2 } : {}) }} aria-label={v.label} data-node={node.id} data-state={v.state}
      onClick={() => onOpen(node.id)}
    >
      <span className="exp-disc" />
      <span className={`relative ${flips ? 'exp-flip' : ''}`} style={{ '--exp-late': `${late * 80}ms` } as CSSProperties}>
        {v.seen ? <Glyph node={node} state={v.state} size={46} /> : <span className="exp-fog font-display text-xl font-semibold" aria-hidden="true">?</span>}
      </span>
      {v.mine && <span className="exp-mine" aria-hidden="true"><ShellIcon size={24} /></span>}
      <span className="exp-extras" aria-hidden="true">
        {v.together && !passed && <span className="text-together"><RingsIcon size={16} /></span>}
        {v.marks > 0 && <span className={v.unread ? 'bg-accent text-accent-ink' : 'text-ink-2'} style={v.unread ? { background: 'var(--oh-accent)' } : undefined}><FlagIcon size={15} /></span>}
        {v.then && !passed && <span className="text-ink-2"><KnotIcon size={16} /></span>}
        {peeked && <span className="text-primary" data-testid="peek"><PawIcon size={14} /></span>}
      </span>
      {named && (
        <span aria-hidden="true" className="exp-name rounded-control bg-surface px-1.5 py-0.5 text-center text-xs leading-tight font-bold text-ink shadow-card">
          <span className="line-clamp-2 wrap-anywhere">{v.name}</span>
        </span>
      )}
    </button>
  );
}
