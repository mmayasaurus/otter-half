// My tiles, standing. Those that fit stand proud with a line under them; a proposed one leaves its place open.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { cx } from '@/core/ui';
import { TEXT } from './content';
import { rackShape, type RackShape } from './layout';
import { TileBack, TileUp } from './Tile';
import { isFace, tileWords } from './tiles';

const DEAL_MS = 800;

export type Fits = '' | 'L' | 'R' | 'LR';
export interface RackTile {
  id: number;
  fits: Fits;
  picked: boolean;
  /** Its place is open: it lies on the chain as my proposal. */
  away: boolean;
  /** Just drawn. */
  fresh: boolean;
  hinted: boolean;
}

/** Centre and size of place i in a rack of n tiles. */
export function rackSpot(i: number, n: number, W: number, shape: RackShape = rackShape(n, W)): { x: number; y: number } {
  const row = Math.floor(i / shape.cols);
  const inRow = row < shape.rows - 1 ? shape.cols : n - shape.cols * (shape.rows - 1);
  const pitch = shape.rows > 1 ? shape.box.h + (shape.height - shape.rows * shape.box.h) / (shape.rows - 1) : shape.box.h;
  return { x: W / 2 + (i - row * shape.cols - (inRow - 1) / 2) * shape.box.w, y: row * pitch + shape.box.h / 2 };
}

export function Rack({ tiles, W, live, lead, deal, still, pace, shrug, faceDown, focus, onTile }: {
  tiles: readonly RackTile[]; W: number;
  /** My go: what fits stands proud, the rest steps back. */
  live: boolean;
  /** I open the round: any tile will do. */
  lead: boolean;
  /** These tiles have just been dealt. */
  deal: boolean;
  still: boolean; pace: number; shrug: boolean;
  /** Nothing may be read yet. */
  faceDown: boolean;
  /** The tile to focus, when a draw brought it. */
  focus: number | null;
  onTile(id: number): void;
}): ReactElement {
  const shape = rackShape(tiles.length, W);
  const box = useRef<HTMLDivElement>(null);
  const [dealt, setDealt] = useState(!deal); // the deal's delays are for the deal alone
  useEffect(() => {
    if (dealt) return;
    const timer = setTimeout(() => setDealt(true), DEAL_MS * pace);
    return () => clearTimeout(timer);
  }, [dealt, pace]);
  useEffect(() => {
    if (focus === null) return;
    const now = document.activeElement;
    if (now && now !== document.body && !now.closest('[data-dominoes]')) return; // somebody is busy elsewhere
    box.current?.querySelector<HTMLElement>(`[data-tile="${focus}"]`)?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <motion.div
      ref={box} role="group" aria-label={TEXT.rack} className="relative shrink-0" style={{ width: W, height: shape.height }}
      animate={shrug && !still ? { x: [0, -4, 4, 0] } : { x: 0 }} transition={{ duration: 0.2 * pace }}
    >
      {tiles.map((t, i) => {
        const at = rackSpot(i, tiles.length, W, shape);
        const proud = live && (t.fits !== '' || t.picked) && !t.away;
        const known = isFace(t.id) && !faceDown;
        const name = known ? TEXT.cap(tileWords(t.id)) : 'A tile, face down';
        const about = !live || !known ? name : `${name}, ${lead ? TEXT.fitsAny : TEXT.fits[t.fits]}`;
        const spot = { x: at.x - shape.box.w / 2, y: at.y - shape.box.h / 2 };
        return (
          <motion.button
            key={known ? t.id : `down-${i}`} type="button" data-tile={known ? t.id : undefined} data-fits={live && !t.away ? t.fits : undefined} disabled={!known}
            aria-label={t.away ? TEXT.putBack(tileWords(t.id)) : about} aria-pressed={live && !t.away ? t.picked : undefined}
            onClick={() => onTile(t.id)}
            className="absolute top-0 left-0 flex touch-manipulation items-end justify-center rounded-control outline-offset-[-2px] select-none"
            style={{ width: shape.box.w, height: shape.box.h }}
            initial={still ? { ...spot, opacity: 0 } : !dealt ? { x: W / 2 - shape.box.w / 2, y: -90, opacity: 0, rotateY: 180 } : t.fresh ? { x: W - 60, y: -shape.height - 40, opacity: 0.4, rotateY: 180 } : { ...spot, opacity: 0 }}
            animate={{ ...spot, opacity: 1, rotateY: 0 }}
            transition={still ? { duration: 0 } : { duration: (dealt ? 0.24 : 0.42) * pace, delay: dealt ? 0 : i * 0.045 * pace, ease: [0.22, 1, 0.36, 1] }}
          >
            {t.away ? (
              <span className="rounded-lg border-2 border-dashed border-line-strong/60" style={{ width: shape.tile.w, height: shape.tile.h }} />
            ) : (
              <>
                <span
                  className={cx('block rounded-lg', !still && 'transition-[transform,opacity] duration-200', live && !proud && !t.fresh && 'opacity-60', (t.picked || t.fresh) && 'ring-3 ring-shell', t.hinted && 'ring-3 ring-pearl')}
                  style={{ transform: proud ? `translateY(-${t.picked ? shape.lift + 2 : shape.lift}px)` : t.fresh ? 'translateY(-3px)' : undefined }}
                >
                  {known ? <TileUp id={t.id} w={shape.tile.w} /> : <TileBack w={shape.tile.w} />}
                </span>
                {proud && <span aria-hidden="true" className="absolute bottom-0 h-1 rounded-pill bg-primary" style={{ width: shape.tile.w - 6 }} />}
              </>
            )}
          </motion.button>
        );
      })}
    </motion.div>
  );
}
