// A doodle at card size. It loads its strokes only while it is near the view; before that, and while they load,
// it shows the picture kept on this phone, or blank paper with a pencil (spec 4.10).
import { useEffect, useMemo, useRef, type ReactElement } from 'react';
import { Pencil } from 'lucide-react';
import { now } from '@/core/sdk';
import { PAPER, PAPER_H, PAPER_W } from './inks';
import { useInk } from './inkStore';
import { createPainter, fitCanvas, type Painter } from './paint';
import { signature, visible } from './strokes';
import { saveThumb, useThumb } from './thumbs';

/** Sharp enough for the Home widget too, which only ever sees the kept picture. */
const MIN_BACKING = 320;

export function DoodleCard({ id, width, near }: { id: string; width: number; near: boolean }): ReactElement {
  const thumb = useThumb(id);
  return (
    <span className="relative block w-full overflow-hidden" style={{ background: PAPER, aspectRatio: `${PAPER_W} / ${PAPER_H}` }}>
      {thumb ? (
        <img src={thumb} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
      ) : (
        !near && <PencilGlyph />
      )}
      {near && <InkCanvas id={id} width={width} hasThumb={thumb !== null} />}
    </span>
  );
}

function PencilGlyph(): ReactElement {
  return (
    <span className="absolute inset-0 grid place-items-center text-shell opacity-50">
      <Pencil aria-hidden="true" className="h-1/5 w-1/5" />
    </span>
  );
}

function InkCanvas({ id, width, hasThumb }: { id: string; width: number; hasThumb: boolean }): ReactElement {
  const { rows, loading } = useInk(id);
  const strokes = useMemo(() => visible(rows), [rows]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter | null>(null);
  // A collection that is not downloaded yet reads as empty: keep the picture until there is ink, or no hope of it.
  const ready = !loading && (strokes.length > 0 || rows.length > 0 || !hasThumb);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !ready) return;
    painter.current ??= createPainter(el);
    if (fitCanvas(el, width, MIN_BACKING)) painter.current.reset();
    const did = painter.current.sync(strokes);
    if (did === 'none' || strokes.length === 0) return;
    const timer = setTimeout(() => void saveThumb(id, signature(rows), el, now()), 700);
    return () => clearTimeout(timer);
  }, [id, rows, strokes, width, ready]);

  return (
    <>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" style={{ background: ready ? PAPER : undefined }} data-ink={strokes.length} />
      {!hasThumb && strokes.length === 0 && <PencilGlyph />}
    </>
  );
}
