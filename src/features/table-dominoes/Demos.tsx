// The five small pictures of the rules sheet, drawn with the real layout.
import type { ReactElement } from 'react';
import { DEMO_LABELS, DEMO_NOTES, type DemoId } from './content';
import { fit, halfSize, toPx, turnOf } from './layout';
import type { LineTile } from './rules';
import { TileBack, TileFace, TileUp } from './Tile';
import { idOf } from './tiles';

const line = (...halves: [number, number][]): LineTile[] => halves.map(([l, r]) => ({ id: idOf(Math.max(l, r), Math.min(l, r)), l, r }));
const LINES: Record<DemoId, { line: LineTile[]; start: number }> = {
  match: { line: line([2, 6], [6, 6], [6, 4], [4, 1]), start: 1 },
  draw: { line: line([5, 3], [3, 3], [3, 1], [1, 5]), start: 1 },
  end: { line: line([1, 4], [4, 4], [4, 0], [0, 2]), start: 1 },
  lead: { line: line([6, 6]), start: 0 },
  read: { line: line([5, 2], [2, 2], [2, 0], [0, 5]), start: 1 },
};
const W = 296;
const H = 84;

export function Demo({ id }: { id: DemoId }): ReactElement {
  const { line: tiles, start } = LINES[id];
  const f = fit(tiles, start, W, H, 24);
  const px = toPx(f, W, H);
  const w = f.u - 1.5;
  return (
    <div role="img" aria-label={DEMO_LABELS[id]} className="flex h-[200px] w-full max-w-[328px] flex-col items-center justify-center gap-4 rounded-card bg-surface-2 text-ink">
      <div className="relative" style={{ width: W, height: H }}>
        {f.tiles.map((p) => {
          const at = px(p);
          return <span key={p.id} className="absolute" style={{ left: at.x - w / 2, top: at.y - w, transform: `rotate(${turnOf(p) - 90}deg)` }}><TileFace a={p.a} b={p.b} w={w} /></span>;
        })}
        {id === 'match' && (['L', 'R'] as const).map((end) => {
          const slot = f.slots[end];
          const at = px(slot);
          const h = halfSize(slot);
          return <span key={end} className="absolute rounded-md border-2 border-dashed border-primary" style={{ width: 2 * h.w * f.u - 4, height: 2 * h.h * f.u - 4, left: at.x - h.w * f.u + 2, top: at.y - h.h * f.u + 2 }} />;
        })}
      </div>
      {id === 'draw' && <Note text={DEMO_NOTES.bones}><TileBack w={18} /><TileBack w={18} /></Note>}
      {id === 'end' && <Note text={DEMO_NOTES.still}><TileUp id={idOf(5, 3)} w={18} /><TileUp id={idOf(3, 1)} w={18} /></Note>}
      {id === 'lead' && <Note text={DEMO_NOTES.first} />}
      {id === 'read' && <span className="rounded-pill border border-line-strong bg-surface px-3 py-1 text-sm font-bold">{DEMO_NOTES.read}</span>}
    </div>
  );
}

function Note({ text, children }: { text: string; children?: React.ReactNode }): ReactElement {
  return <div className="flex items-center gap-2"><span className="flex gap-1.5">{children}</span><span className="text-sm font-semibold">{text}</span></div>;
}
