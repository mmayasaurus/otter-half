// The chart itself: ropes, stops, and the two of us somewhere on it.
import { useEffect, useMemo, useRef } from 'react';
import type { CSSProperties, JSX } from 'react';
import { sfx } from '@/core/fx';
import { FrayMascot } from '@/kits/rpg-art-world';
import { chartHeight, markerNode, nodeOf, pointOf, readingOrder, rowNow, rowsOf, trailhead } from '../logic/map';
import type { Point } from '../logic/map';
import { useGearArt } from '../road';
import type { Road } from '../road';
import { Pair } from './bits';
import { MapNode, stopView } from './MapNode';
import { Ropes } from './Ropes';

/** Where the pair is drawn right now. An open stop counts once its fork has been watched. */
export function markerAt(road: Road): { node: string | null; point: Point } {
  const { exp } = road;
  const node = exp.openNodeId && !road.revealing ? exp.openNodeId : markerNode(exp, Boolean(road.regrouped));
  const at = nodeOf(exp.map, node);
  return { node, point: at ? pointOf(at) : trailhead(exp.map) };
}

function Marker({ road }: { road: Road }): JSX.Element {
  const { node, point } = markerAt(road);
  const gearA = useGearArt(road.seats.a, road.index);
  const gearB = useGearArt(road.seats.b, road.index);
  const first = useRef(node);
  const moved = first.current !== node;
  useEffect(() => {
    if (first.current === node) return;
    first.current = node;
    [0, 200, 400].forEach((ms) => sfx.play('tap', { delay: ms / 1000, volume: 0.6 }));
  }, [node]);
  // Fray slides along on the side of whoever is elsewhere
  const frayHolds = road.paired && !road.party.partnerHere && Boolean(road.run);
  const side = road.partner === road.seats.a ? 'left' : 'right';
  const style = { transform: `translate(calc(${point.x} * 1cqw - 50%), ${-(point.up + (node ? 6 : -22))}px)` } as CSSProperties;
  return (
    <div className="exp-marker" style={style} data-testid="marker" data-at={node ?? 'trailhead'} aria-hidden="true">
      <div key={node ?? 'start'} className={moved ? 'exp-hop' : undefined}>
        <div className="exp-peer relative">
          <Pair crew={road} gearA={gearA} gearB={gearB} size={54} />
          {frayHolds && <span className={`exp-late absolute bottom-0 ${side === 'left' ? '-left-5' : '-right-5'}`}><FrayMascot mood="holding" size={26} side={side} decorative still /></span>}
        </div>
      </div>
    </div>
  );
}

export function Chart({ road, onOpen, unroll, peek }: { road: Road; onOpen(id: string): void; unroll: boolean; peek: string | null }): JSX.Element {
  const { exp } = road;
  const rows = rowsOf(exp.map);
  const nodes = useMemo(() => readingOrder(exp.map, rowNow(exp)), [exp]);
  const seenBefore = useRef(road.upTo);
  useEffect(() => { seenBefore.current = road.upTo; }, [road.upTo]);
  const { node: at } = markerAt(road);
  const camp = road.regrouped ? nodeOf(exp.map, markerNode(exp, true))?.row ?? -1 : undefined;
  return (
    <div className="flex min-h-full flex-col justify-end">
      <div className={`exp-chart ${unroll ? 'exp-unroll' : ''}`} style={{ height: chartHeight(rows) }}>
        <Ropes exp={exp} {...(camp === undefined ? {} : { crumbsFrom: camp })} />
        {nodes.map((n) => <MapNode key={n.id} v={stopView(road, n)} onOpen={onOpen} late={Math.max(0, n.row - seenBefore.current - 1)} peeked={peek === n.id} pairHere={n.id === at} />)}
        <Marker road={road} />
      </div>
    </div>
  );
}
