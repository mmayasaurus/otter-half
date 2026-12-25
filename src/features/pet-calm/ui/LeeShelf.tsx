// In the Lee: three quick tools and one plain line. Deliberately still: no bounce, no particles.
import { Card } from '@/core/ui';
import { LEE_COPY, LEE_TOOLS, SAFETY_LINE, type LeeTool } from '../content/lines';
import { withQuery } from '../logic/params';
import type { Query } from '../types';
import { LeeGlyph } from './LeeGlyph';
import { WaterLine } from './WaterLine';

const ICON: Record<LeeTool['id'], string> = { minute: '🌊', sweep: '🐚', tide: '🌙' };

function routeOf(id: LeeTool['id'], kept: Query): string {
  const query = { ...kept, lee: '1' };
  if (id === 'minute') return withQuery('/breath/go', { pattern: 'long-ebb', seconds: 60, ...query });
  return withQuery(id === 'sweep' ? '/sweep' : '/lee/tide', query);
}

export function LeeShelf({ kept, onOpen }: { kept: Query; onOpen: (route: string) => void }) {
  return (
    <Card as="section" tone="cove" padded={false} aria-labelledby="pcl-lee" className="pcl-fade" data-lee-shelf>
      <div className="flex flex-col gap-3 p-4">
        <div>
          <h2 id="pcl-lee" className="flex items-center gap-2 font-display text-xl leading-tight text-ink">
            <span className="text-tone"><LeeGlyph size={26} /></span>
            {LEE_COPY.title}
          </h2>
          <p className="mt-1 text-sm leading-snug text-ink-2">{LEE_COPY.sub}</p>
        </div>
        <ul className="flex flex-col gap-2.5">
          {LEE_TOOLS.map((tool) => (
            <li key={tool.id}>
              <button
                type="button"
                onClick={() => onOpen(routeOf(tool.id, kept))}
                className="flex min-h-16 w-full items-center gap-3 rounded-control bg-surface px-3.5 py-3 text-left shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cove"
              >
                <span className="text-2xl" aria-hidden="true">{ICON[tool.id]}</span>
                <span className="min-w-0">
                  <span className="block font-bold text-ink">{tool.title}</span>
                  <span className="block text-sm leading-snug text-ink-2">{tool.sub}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <SafetyLine />
      </div>
      <WaterLine flat height={16} />
    </Card>
  );
}

/** Always in full, never animated, never collapsible. */
export function SafetyLine() {
  return <p data-safety-line className="text-base leading-relaxed text-ink-2">{SAFETY_LINE}</p>;
}
