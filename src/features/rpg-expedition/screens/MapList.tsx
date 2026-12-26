// The same road as a plain list. Same buttons, same sheets; the view for screen readers, large text and small patience.
import type { JSX } from 'react';
import { Card, ListRow } from '@/core/ui';
import { readingOrder, rowNow } from '../logic/map';
import type { Road } from '../road';
import { KIND, say } from '../strings';
import type { Line } from '../strings';
import { Glyph, ShellIcon } from './bits';
import { stopView } from './MapNode';

export function MapList({ road, onOpen }: { road: Road; onOpen(id: string): void }): JSX.Element {
  const stops = readingOrder(road.exp.map, rowNow(road.exp)).map((n) => stopView(road, n));
  return (
    <div className="p-4 pb-20">
      <Card padded={false}>
        <ul>
          {stops.map((v) => {
            const facts: (Line | false)[] = [
              v.running ? 'node.running' : v.state === 'here' ? 'node.here' : v.state === 'done' ? 'node.done' : v.reachable && 'node.open',
              v.mine && 'node.mine', v.together && v.state !== 'done' && 'node.together', v.marks > 0 && 'node.mark',
            ];
            const kind = KIND[v.node.kind].name;
            return (
              <li key={v.node.id} data-node={v.node.id} data-state={v.state}>
                <ListRow
                  clamp={false} onClick={() => onOpen(v.node.id)} selected={v.reachable}
                  leading={v.seen ? <Glyph node={v.node} state={v.state} size={40} /> : <span className="exp-fog font-display text-xl font-semibold" aria-hidden="true">?</span>}
                  title={`${say('node.row', { n: v.node.row + 1 })}: ${v.name}`}
                  subtitle={[v.seen && kind !== v.name && `${kind}.`, ...facts.map((f) => f && say(f))].filter(Boolean).join(' ') || say(`lane.${v.node.lane}`)}
                  {...(v.mine ? { trailing: <ShellIcon size={22} /> } : {})}
                />
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
