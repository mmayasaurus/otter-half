// The line of tiles, its two open ends, and my proposal lying at one of them (spec 3.4).
import { useEffect, useRef, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { OtterAvatar, cx, otterLookFrom } from '@/core/ui';
import { TEXT } from './content';
import { MARKER, UNITS, layout, markerAt, toPx, turnOf, type Fitted, type Placed } from './layout';
import { ends, withTile, type DominoState, type End } from './rules';
import { TileFace } from './Tile';
import { TILES, numberWord, tileWords } from './tiles';

/** Tiles are drawn at this width and scaled, so that moving and resizing are transforms only. */
const BASE = UNITS[0];
const NAPPER = otterLookFrom('dominoes napper');
const LONG = 20;
const SLIDE = 0.25;

/** Where a new tile comes from, in px of the chain area: centre, width, and whether it stands. */
export interface Origin { x: number; y: number; w: number }

export function chainLabel(s: Pick<DominoState, 'line'>): string {
  const e = ends(s);
  if (!e) return TEXT.lineEmpty;
  return TEXT.line(s.line.length, numberWord(e[0]), numberWord(e[1]), s.line.map((t) => (t.l === t.r ? tileWords(t.id) : `${numberWord(t.l)}-${numberWord(t.r)}`)).join(', '));
}

export function Chain({ s, f, W, H, ghost, wanted, chosen, live, hintEnd, grey, ripple, opening, still, pace, originOf, onEnd, onGhost, onEmpty }: {
  s: Pick<DominoState, 'line' | 'start' | 'last'>; f: Fitted | null; W: number; H: number;
  ghost: { tile: number; end: End } | null;
  /** Ends that take the picked tile: they pulse. */
  wanted: '' | 'L' | 'R' | 'LR';
  chosen: boolean;
  live: boolean; hintEnd: End | null;
  /** The line is jammed. */
  grey: boolean;
  /** Light runs along the chain from the last tile. */
  ripple: boolean;
  /** The opening double has just been put down by itself. */
  opening: boolean;
  still: boolean; pace: number;
  originOf(tile: number): Origin | null;
  onEnd(end: End): void; onGhost(): void; onEmpty(): void;
}): ReactElement {
  /** Tiles that lay here when this chain was first drawn do not fly in. */
  const known = useRef<Set<number> | null>(null);
  useEffect(() => {
    known.current = new Set([...s.line.map((t) => t.id), ...(ghost ? [ghost.tile] : [])]);
  });
  const scroller = useRef<HTMLDivElement>(null);
  const last = s.last ? (s.last.end === 'L' ? 0 : s.line.length - 1) : -1;
  const newest = f?.tiles[last];
  const newestY = f && newest ? toPx(f, W, H)(newest).y : 0;
  useEffect(() => {
    if (f?.scrolls && scroller.current) scroller.current.scrollTop = newestY - H / 2;
  }, [f?.scrolls, newestY, H]);

  const px = f ? toPx(f, W, H) : null;
  const u = f?.u ?? BASE;
  const box = (p: { x: number; y: number }): { x: number; y: number } => ({ x: p.x - BASE / 2, y: p.y - BASE });

  // my proposal, exactly where it would lie; on an empty table that is the middle
  let ghostAt: { p: Placed; at: { x: number; y: number } } | null = null;
  if (ghost && !s.line.some((t) => t.id === ghost.tile)) {
    const after = withTile(s, ghost.tile, ghost.end);
    const p = f ? layout(after.line, after.start, f.C).tiles.find((t) => t.id === ghost.tile)! : layout(after.line, 0, 4).tiles[0]!;
    ghostAt = { p, at: px ? px(p) : { x: W / 2, y: H / 2 } };
  }

  const drawn = [
    ...(f && px ? f.tiles.map((p, i) => ({ p, at: px(p), index: i, lying: true })) : []),
    ...(ghostAt ? [{ ...ghostAt, index: -1, lying: false }] : []),
  ];
  const tall = f?.scrolls ? f.height : H;
  const e = ends(s);
  const marker = (end: End): ReactElement | null => {
    if (!f || !px || !e || ghost?.end === end) return null;
    const slot = px(f.slots[end]);
    const at = markerAt(slot, W, tall);
    const n = end === 'L' ? e[0] : e[1];
    const calls = wanted.includes(end);
    const size = Math.max(22, Math.min(28, u + 2));
    // the tap box is moved inside a low table; the chip stays on the slot, off its neighbours
    const chip = markerAt(slot, W, tall, size);
    return (
      <button
        key={end} type="button" data-end={end} aria-label={`${TEXT.end(end, n)}${calls ? TEXT.endFits : ''}`} onClick={() => onEnd(end)}
        className="absolute flex touch-manipulation items-center justify-center rounded-pill"
        style={{ width: MARKER, height: MARKER, left: at.x - MARKER / 2, top: at.y - MARKER / 2 }}
      >
        <span className="relative flex items-center justify-center" style={{ transform: `translate(${chip.x - at.x}px, ${chip.y - at.y}px)` }}>
          {calls && <span aria-hidden="true" className={cx('absolute rounded-lg border-2 border-dashed border-primary bg-primary-soft', !still && 'animate-pulse')} style={{ inset: -5 }} />}
          <span
            className={cx(
              'nums relative flex items-center justify-center rounded-pill border-2 text-base leading-none font-extrabold transition-colors',
              grey ? 'border-line-strong bg-surface-2 text-ink-2' : calls ? 'border-primary bg-primary text-primary-ink' : 'border-primary bg-surface text-ink',
              hintEnd === end && 'ring-3 ring-pearl',
            )}
            style={{ width: size, height: size }}
          >
            {n}
          </span>
        </span>
      </button>
    );
  };

  return (
    <div ref={scroller} className={cx('relative w-full', f?.scrolls ? 'overflow-x-hidden overflow-y-auto overscroll-contain' : '')} style={{ width: W, height: H }} onClick={(ev) => ev.target === ev.currentTarget && onEmpty()} data-chain={s.line.length} data-unit={u}>
      <motion.div
        role="img" aria-label={chainLabel(s)} className="pointer-events-none absolute inset-x-0 top-0" style={{ height: tall }}
        animate={grey && !still ? { y: [0, 2, 0] } : { y: 0 }} transition={{ duration: 0.25 }}
      >
        {!s.line.length && !ghostAt && (
          <span className={cx('absolute rounded-lg border-2 border-dashed', live ? 'border-primary bg-primary-soft' : 'border-line-strong')} style={{ width: 2 * BASE, height: BASE, left: W / 2 - BASE, top: H / 2 - BASE / 2 }} />
        )}
        {drawn.map(({ p, at, index, lying }) => {
          const turn = turnOf(p) - 90;
          const from = known.current && !known.current.has(p.id) ? originOf(p.id) : null;
          const target = { ...box(at), rotate: turn, scale: u / BASE, opacity: lying ? 1 : 0.55 };
          const upright = p.a === TILES[p.id]!.hi ? 0 : 180;
          const facing = [upright - 360, upright, upright + 360].reduce((best, r) => (Math.abs(r - turn) < Math.abs(best - turn) ? r : best));
          const start = opening
            ? { ...target, y: target.y - 24, opacity: 0 }
            : !from ? (still && known.current ? { ...target, opacity: 0 } : false)
              : still ? { ...target, opacity: 0 } : { ...box(from), rotate: facing, scale: from.w / BASE, opacity: 1 };
          const isNew = from !== null;
          return (
            <motion.div
              key={p.id} data-line={lying ? index : undefined} data-id={p.id} data-ghost={lying ? undefined : ''}
              className={cx('absolute top-0 left-0', isNew && 'z-10')} style={{ width: BASE, height: 2 * BASE }}
              initial={start} animate={target}
              transition={still ? { duration: 0, opacity: { duration: 0.2 } } : opening ? { duration: 0.34, delay: 0.5 * pace, ease: 'easeIn' } : { duration: isNew ? 0.32 * pace : SLIDE, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className={cx('absolute inset-[0.75px] rounded-[5px]', !lying && 'outline-2 outline-offset-1 outline-primary outline-dashed', lying && index === last && 'ring-2 ring-accent')}>
                <TileFace a={p.a} b={p.b} w={BASE - 1.5} />
              </span>
              {ripple && !still && (
                <motion.span
                  className="absolute inset-0 rounded-md bg-shell-soft" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.85, 0] }}
                  transition={{ duration: 0.24 * pace, delay: (Math.abs(index - last) / Math.max(1, s.line.length)) * 0.4 * pace }}
                />
              )}
            </motion.div>
          );
        })}
        {f && px && s.line.length >= LONG && (
          <span aria-hidden="true" className="absolute" data-napper style={{ left: px(f.tiles[s.start]!).x - 11, top: px(f.tiles[s.start]!).y - 17 }}><OtterAvatar look={NAPPER} size={22} mood="sleepy" /></span>
        )}
      </motion.div>
      {(['L', 'R'] as const).map(marker)}
      {ghost && ghostAt && (
        <button
          type="button" data-proposed={ghost.end} aria-label={TEXT.proposedAria(tileWords(ghost.tile))} onClick={onGhost} className="absolute touch-manipulation rounded-control"
          style={(() => {
            const m = markerAt(ghostAt.at, W, tall);
            return { width: MARKER, height: MARKER, left: m.x - MARKER / 2, top: m.y - MARKER / 2 };
          })()}
        />
      )}
      {chosen && <span className="sr-only" aria-live="polite">{wanted === 'LR' ? 'It fits both ends. Choose one.' : ''}</span>}
    </div>
  );
}
