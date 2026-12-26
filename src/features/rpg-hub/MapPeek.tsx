// The chart, folded to the island that matters until somebody opens it or a line lights (spec 3.2, 3.6).
import { useEffect, useRef, useState } from 'react';
import { haptics } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button } from '@/core/ui';
import type { Id } from '@/kits/rpg-engine';
import { MAIN_LINES, WorldMap, describeWorldMap } from '@/kits/rpg-art-world';
import type { WorldMapIsland, WorldMapLine, WorldMapStar } from '@/kits/rpg-art-world';
import { rpgSfx } from '@/kits/rpg-ui';
import { MAP_H, MAP_W, PEEK_H, peekOffset } from './derive';
import { S } from './strings';

export interface MapPeekProps {
  islands: WorldMapIsland[]; lines: WorldMapLine[]; stars: WorldMapStar[];
  focus: Id; lanterns: 1 | 2;
  /** The tied card is about to come: the chart opens by itself and shows its lines light. */
  lighting: boolean;
  /** Server ms the newest line was tied, when known. */
  litAt?: number;
  onIsland(regionId: Id): void;
  onLit(lineIndex: number): void;
}

export function MapPeek({ islands, lines, stars, focus, lanterns, lighting, litAt, onIsland, onLit }: MapPeekProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(MAP_W);
  const [whole, setWhole] = useState(false);
  const open = whole || lighting;

  useEffect(() => {
    const el = frame.current;
    if (!el) return undefined;
    const measure = (): void => setWidth(el.clientWidth || MAP_W);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!lighting) return;
    frame.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    rpgSfx.lineLit();
  }, [lighting]);

  const height = Math.round((MAP_H * width) / MAP_W);
  return (
    <div className="flex flex-col items-center gap-1">
      <div ref={frame} data-testid="hub-map" data-open={open || undefined} className="hub-map w-full overflow-hidden rounded-card shadow-card" style={{ height: open ? height : PEEK_H }}>
        <div style={{ height, transform: `translateY(${open ? 0 : -peekOffset(focus, width)}px)` }}>
          <WorldMap
            islands={islands} lines={lines} stars={stars} lanterns={lanterns} title={describeWorldMap({ islands, lines, stars })} onIsland={onIsland}
            {...(litAt !== undefined ? { litClock: { at: litAt, now: now() } } : {})}
            onLitDone={(from, to) => {
              const line = MAIN_LINES.find((l) => l.from === from && l.to === to);
              haptics.success();
              if (line) onLit(line.index);
            }}
          />
        </div>
      </div>
      <Button size="sm" variant="ghost" aria-expanded={open} disabled={lighting} onClick={() => setWhole(!whole)}>{open ? S['home.map.fold'] : S['home.map.open']}</Button>
    </div>
  );
}
