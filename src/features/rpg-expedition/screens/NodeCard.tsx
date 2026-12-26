// What is known about one stop, what may be done there, and the notes on it.
import { useState } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { Button, Sheet } from '@/core/ui';
import type { NodeButton } from '../logic/flow';
import { nodeOf } from '../logic/map';
import type { Road } from '../road';
import { KIND, say } from '../strings';
import type { Opening } from '../useOpening';
import { FoeRow, Glyph, RingsIcon } from './bits';
import { buttonText, captionText } from './Dock';
import { foesAt, stopView } from './MapNode';
import type { StopView } from './MapNode';
import { MarkDesk, MarksAt } from './Waymarks';

export interface NodeSheet { id: string; write: boolean }

function Action({ road, opening, b, v, onClose }: { road: Road; opening: Opening; b: NodeButton | null; v: StopView; onClose(): void }): JSX.Element {
  const nav = useNav();
  const { exp, online, runs } = road;
  const { node } = v;
  if (!b) {
    const stall = node.kind === 'trader' && exp.status === 'active' && v.state !== 'ahead'
      ? runs.find((r) => r.kind === 'trader' && r.status === 'done' && 'nodeId' in r.origin && r.origin.nodeId === node.id && r.origin.expeditionId === exp.id) : undefined;
    if (stall) return <Button block variant="secondary" onClick={() => { onClose(); nav.go(`/r/${stall.id}`); }}>{say('node.visit')}</Button>;
    const passed = exp.path.includes(node.id);
    return <p className="text-center text-ink-2">{say(passed ? 'node.passed' : v.seen ? 'node.past' : 'node.far')}</p>;
  }
  // a pick is sealed without a signal as well; everything else asks the server
  const off = !online && b.act === 'open' && road.ways.length === 1;
  const press = (): void => {
    if (b.act === null) return;
    onClose();
    if (b.act === 'enter') opening.enter();
    else if (b.act === 'vote' || (!online && road.ways.length > 1)) opening.vote(node.id);
    else opening.open(node.id);
  };
  const caption = off ? say('offline.button') : captionText(road, b.caption);
  return (
    <div className="flex flex-col gap-2">
      {b.button && (
        <Button
          block size="lg" disabled={off} loading={opening.busy === node.id || opening.entering} onClick={press}
          {...(b.act === null ? { 'aria-disabled': true, variant: 'secondary' as const } : {})}
        >{buttonText(road, b.button)}</Button>
      )}
      {caption && <p className="text-center text-sm leading-snug text-ink-2" data-testid="caption">{caption}</p>}
    </div>
  );
}

export function NodeCard({ road, opening, sheet, setSheet }: { road: Road; opening: Opening; sheet: NodeSheet | null; setSheet(s: NodeSheet | null): void }): JSX.Element {
  // the last one stays while the sheet slides away
  const [kept, keep] = useState(sheet);
  if (sheet && sheet !== kept) keep(sheet);
  const node = nodeOf(road.exp.map, (sheet ?? kept)?.id);
  const close = (): void => setSheet(null);
  if (!node) return <Sheet open={false} onClose={close} label={say('title.map')}>{null}</Sheet>;
  const v = stopView(road, node);
  const write = (sheet ?? kept)?.write ?? false;
  const mine = road.marks.some((m) => m.nodeId === node.id && m.from === road.me);
  const kind = KIND[node.kind];
  const title = write ? say(mine ? 'mark.edit' : 'mark.write', { title: v.name }, { maxLen: 60 }) : v.name;
  return (
    <Sheet open={sheet !== null} onClose={close} title={title} tone="adventure">
      {write ? <MarkDesk key={node.id} road={road} node={node} onDone={() => setSheet({ id: node.id, write: false })} /> : (
        <div className="flex flex-col gap-4 pb-2" data-testid="node-card" data-node={node.id}>
          <div className="flex items-center gap-3">
            {v.seen ? <Glyph node={node} state={v.state} size={60} /> : <span className="exp-fog flex-none font-display text-2xl font-semibold" style={{ width: 60, height: 60 }} aria-hidden="true">?</span>}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink-2">{`${say('node.row', { n: node.row + 1 })}${v.seen && kind.name !== v.name ? ` · ${kind.name}` : ''}`}</p>
              {v.seen && <p className="leading-snug">{kind.line}</p>}
              {v.together && <p className="mt-0.5 flex items-center gap-1 text-sm font-bold text-together"><RingsIcon size={18} />{say('node.together')}</p>}
              {v.then && <p className="text-sm text-ink-2">{say('node.then')}</p>}
            </div>
          </div>
          <FoeRow foes={foesAt(road, node)} />
          <MarksAt road={road} nodeId={node.id} shown={sheet !== null} onWrite={() => setSheet({ id: node.id, write: true })} />
          <Action road={road} opening={opening} b={road.buttonAt(node.id)} v={v} onClose={close} />
          {!mine && <Button block variant="ghost" onClick={() => setSheet({ id: node.id, write: true })}>{say('node.leave')}</Button>}
        </div>
      )}
    </Sheet>
  );
}
