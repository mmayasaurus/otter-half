// A slate tile and its back. Always drawn standing, `a` on top; whoever places it turns it.
import type { ReactElement } from 'react';
import { cx } from '@/core/ui';
import { PipFace } from '@/kits/table-dice-kit';
import { TILES, isFace } from './tiles';

/** Dark slate with shell pips by day; by night the slate is lighter than the table and gets an edge. */
const SLATE = 'border border-ink bg-ink text-surface dark:border-line-strong dark:bg-surface-2 dark:text-ink';
const SHEEN = 'linear-gradient(155deg, rgb(255 255 255 / 0.16), rgb(255 255 255 / 0) 42%)';

interface Look { w: number; className?: string }

export function TileFace({ a, b, w, className }: Look & { a: number; b: number }): ReactElement {
  const pips = Math.round(w * 0.86);
  return (
    <span aria-hidden="true" className={cx('relative flex flex-col items-center justify-around shadow-soft', SLATE, className)} style={{ width: w, height: 2 * w, borderRadius: w * 0.18, backgroundImage: SHEEN }}>
      <PipFace value={a} size={pips} decorative />
      <PipFace value={b} size={pips} decorative />
      <span className="absolute top-1/2 left-[12%] h-px w-[76%] bg-current opacity-45" />
    </span>
  );
}

/** Upright in a rack: the higher half on top. */
export function TileUp({ id, ...look }: Look & { id: number }): ReactElement {
  return isFace(id) ? <TileFace a={TILES[id]!.hi} b={TILES[id]!.lo} {...look} /> : <TileBack {...look} />;
}

export function TileBack({ w, className }: Look): ReactElement {
  return (
    <span aria-hidden="true" className={cx('flex items-center justify-center shadow-soft', SLATE, className)} style={{ width: w, height: 2 * w, borderRadius: w * 0.18, backgroundImage: SHEEN }}>
      <svg viewBox="0 0 20 20" width={w * 0.7} height={w * 0.7} fill="currentColor" opacity="0.4">
        <ellipse cx="10" cy="13" rx="4.6" ry="3.7" />
        <circle cx="3.8" cy="8.6" r="1.9" /><circle cx="7.8" cy="5.2" r="2" /><circle cx="12.2" cy="5.2" r="2" /><circle cx="16.2" cy="8.6" r="1.9" />
      </svg>
    </span>
  );
}
