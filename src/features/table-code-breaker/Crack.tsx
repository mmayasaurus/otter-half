// What cracking looks like: the plank, the stack of guesses, the tray, the keys and the round card.
// Shared by the match and the Tide's daily code, so nothing here knows about sessions.
import { useEffect, useRef, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { Delete } from 'lucide-react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { IconButton, OtterAvatar, cx } from '@/core/ui';
import type { OtterLook } from '@/core/sdk';
import { SYMBOLS, TEXT, capital, marksLine } from './content';
import { spell } from './rules';
import type { Code, Row } from './rules';
import { Limpet, SeaThing } from './symbols';
import { nextSlot } from './tray';
import type { Tray } from './tray';

export const RISE_MS = 160;
export const MARK_MS = 140;
const LIFT_MS = 160;
const LIFT_HOLD_MS = 300;
const DEAL_MS = 80;
const s = (ms: number): number => ms / 1000;

/** The marks of a new row in sound, one after the other. Returns how long the row takes to be told. */
export function playMarks(row: Row, slots: number, pace: number): number {
  const at = (i: number): number => s((RISE_MS + i * MARK_MS) * pace);
  if (row.e + row.n === 0) sfx.play('splash', { volume: 0.5, delay: at(0) });
  for (let i = 0; i < row.e; i++) sfx.play('match', { volume: 0.7, pitch: 1 + i * 0.08, delay: at(i) });
  for (let i = 0; i < row.n; i++) sfx.play('pop', { pitch: 0.8, delay: at(row.e + i) });
  if (row.e === slots) haptics.medium();
  else haptics.light();
  return (RISE_MS + Math.max(1, row.e + row.n) * MARK_MS) * pace;
}
export const liftMs = (slots: number, slow: boolean, pace: number): number => (slow ? 600 : (slots - 1) * LIFT_MS + LIFT_HOLD_MS + 240) * pace;

// ---- marks ---------------------------------------------------------------------------------------------------------

/** Snug discs, then adrift rings, then dots. Sorted, and never in line with the four things. */
export function Marks({ row, slots, fresh = false, pace = 1, size = 13 }: { row: Row; slots: number; fresh?: boolean; pace?: number; size?: number }): ReactElement {
  const still = useReducedMotion() || pace === 0;
  return (
    <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
      {Array.from({ length: slots }, (_, i) => {
        const kind = i < row.e ? 'snug' : i < row.e + row.n ? 'adrift' : 'none';
        const shape = kind === 'snug' ? 'border-2 border-ink bg-ink' : kind === 'adrift' ? 'border-[2.5px] border-ink' : 'scale-[.3] bg-line-strong';
        return (
          <motion.span
            key={i} className="flex" style={{ width: size, height: size }} initial={fresh && !still ? { scale: 0, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 620, damping: 18, delay: s((RISE_MS + i * MARK_MS) * pace) }}
          >
            <span className={cx('size-full rounded-pill', shape)} />
          </motion.span>
        );
      })}
    </span>
  );
}

export const rowLabel = (i: number, row: Row): string => `Guess ${i + 1}: ${spell(row.c)}. ${capital(marksLine(row.e, row.n))}.`;

// ---- the stack ------------------------------------------------------------------------------------------------------

export function Stack({ rows, slots, label, fresh = -1, pace = 1, onCopy, children }: {
  rows: readonly Row[]; slots: number; label: string;
  /** Index of the row that has just been made; its marks pop in one by one. */
  fresh?: number; pace?: number;
  onCopy?: ((code: Code) => void) | undefined; children?: ReactNode;
}): ReactElement {
  const still = useReducedMotion() || pace === 0;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight; // pinned to the newest row
  }, [rows.length]);
  const style = { '--row': `clamp(27px, ${100 / Math.max(rows.length, 6)}cqh, 44px)` } as CSSProperties;
  return (
    <div className="min-h-0 w-full flex-1" style={{ containerType: 'size' }}>
      <div ref={box} className="scrollbar-none flex h-full flex-col overflow-y-auto" style={style} data-stack={rows.length}>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2">{children}</div>
        <ol aria-label={label} className="shrink-0">
          {rows.map((row, i) => {
            const body = (
              <>
                <span className="nums w-4 shrink-0 text-right text-xs font-bold text-ink-3" aria-hidden="true">{i + 1}</span>
                <span className="flex gap-1">{row.c.map((sym, k) => <SeaThing key={k} sym={sym} size="calc(var(--row) - 4px)" />)}</span>
                <span className="h-3/5 w-px shrink-0 bg-line" aria-hidden="true" />
                <Marks row={row} slots={slots} fresh={i === fresh} pace={pace} />
                <motion.span
                  className="nums min-w-7 shrink-0 text-sm leading-none font-bold text-ink-2" aria-hidden="true" initial={i === fresh && !still ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }} transition={{ delay: s((RISE_MS + (row.e + row.n) * MARK_MS) * pace), duration: 0.15 }}
                >
                  {row.e}·{row.n}
                </motion.span>
              </>
            );
            const look = 'flex h-(--row) w-full items-center justify-center gap-3';
            return (
              <motion.li
                key={i} data-row={i + 1} data-e={row.e} data-n={row.n} initial={i === fresh && !still ? { y: 40, opacity: 0.6 } : false} animate={{ y: 0, opacity: 1 }}
                transition={{ duration: s(RISE_MS * pace), ease: 'easeOut' }}
              >
                {onCopy
                  ? <button type="button" className={cx(look, 'rounded-control active:bg-surface-2')} aria-label={`${rowLabel(i, row)} Copy guess ${i + 1} to the tray`} onClick={() => onCopy(row.c)}>{body}</button>
                  : <div className={look} role="img" aria-label={rowLabel(i, row)}>{body}</div>}
              </motion.li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export function Legend(): ReactElement {
  return (
    <p className="flex flex-wrap justify-center gap-x-4 gap-y-0.5 text-xs text-ink-2" data-legend>
      <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-pill bg-ink" aria-hidden="true" />{TEXT.legendSnug}</span>
      <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-pill border-2 border-ink" aria-hidden="true" />{TEXT.legendAdrift}</span>
    </p>
  );
}

// ---- the plank -------------------------------------------------------------------------------------------------------

/** Limpets on driftwood. `code` is what lies under them, once somebody may know it. */
export function Plank({ code = null, slots, size, open = false, slow = false, tremble = 0, beat = 0, pace = 1, drop = false, bare = false, wide = false }: {
  code?: Code | null; slots: number; size: number; open?: boolean;
  /** Lift all together: a code that held. */
  slow?: boolean;
  /** How many limpets shiver (a count, never a place), and which guess it is about. */
  tremble?: number; beat?: number;
  pace?: number;
  /** The limpets fall into place one by one. */
  drop?: boolean;
  /** Without the wood; `wide` matches the gaps of the tray. */
  bare?: boolean; wide?: boolean;
}): ReactElement {
  const still = useReducedMotion() || pace === 0;
  return (
    <span className={cx('inline-flex items-center', wide ? 'gap-2' : 'gap-1', !bare && 'rounded-control border border-line bg-shell-soft p-2')} data-plank={open ? 'open' : 'closed'}>
      {Array.from({ length: slots }, (_, i) => {
        const wait = slow ? 0 : i * LIFT_MS + (i === slots - 1 ? LIFT_HOLD_MS : 0);
        return (
          <span key={i} className="relative" style={{ width: size, height: size }}>
            {open && code && (
              <motion.span className="absolute inset-0" initial={still ? false : { scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 13, delay: s(wait * pace) }}>
                <SeaThing sym={code[i]!} size={size} />
              </motion.span>
            )}
            <motion.span
              className="absolute inset-0" initial={drop && !still ? { y: -34, opacity: 0, rotate: -14 } : false}
              animate={open ? { y: still ? 0 : -size * 0.9, opacity: 0 } : { y: 0, opacity: 1, rotate: 0 }}
              transition={open ? { duration: still ? 0 : s((slow ? 500 : 200) * pace), delay: still ? 0 : s(wait * pace), ease: 'easeOut' } : { type: 'spring', stiffness: 460, damping: 15, delay: drop ? s(i * 90 * pace) : 0 }}
            >
              <motion.span
                key={i < tremble ? beat : 0} className="block" initial={false} animate={i < tremble && !still ? { x: [0, -2, 2, -1.5, 0], rotate: [0, -5, 5, -3, 0] } : { x: 0, rotate: 0 }}
                transition={{ duration: 0.2 }}
              >
                <Limpet size={size} />
              </motion.span>
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

// ---- tray and keys ----------------------------------------------------------------------------------------------------

export function TrayRow({ tray, size, disabled = false, busy = false, leftHanded = false, onTap, onBack }: {
  tray: Tray; size: number; disabled?: boolean; busy?: boolean; leftHanded?: boolean; onTap(slot: number): void; onBack(): void;
}): ReactElement {
  const still = useReducedMotion();
  const next = nextSlot(tray);
  const empty = tray.slots.every((x) => x === null);
  return (
    <div className={cx('flex shrink-0 items-center justify-center gap-2', leftHanded && 'flex-row-reverse', busy && !still && 'animate-pulse')} data-tray={tray.slots.map((x) => x ?? '-').join('')}>
      <span className="w-11" aria-hidden="true" />
      <div role="group" aria-label="Your four" className="flex gap-2">
        {tray.slots.map((sym, i) => (
          <button
            key={i} type="button" disabled={disabled} onClick={() => onTap(i)} style={{ width: size, height: size }}
            aria-label={sym === null ? `Spot ${i + 1}, empty${i === next ? ', next' : ''}.` : `Spot ${i + 1}, ${SYMBOLS[sym]!.name}. Tap to clear.`}
            className={cx('relative flex items-center justify-center rounded-[14px]', sym === null && (i === next && !disabled ? 'border-2 border-dashed border-tone bg-tone-soft' : 'border-2 border-dashed border-line-strong bg-surface-2'))}
          >
            {sym !== null && (
              <motion.span key={sym} initial={still ? false : { y: 26, scale: 0.7 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 700, damping: 22 }}>
                <SeaThing sym={sym} size={size} quiet />
              </motion.span>
            )}
          </button>
        ))}
      </div>
      <IconButton label="Clear last" icon={Delete} onClick={onBack} disabled={disabled || empty} />
    </div>
  );
}

export function Palette({ symbols, used, disabled = false, onPick }: {
  symbols: number;
  /** Things already in the tray, when twins are not allowed. */
  used?: readonly (number | null)[] | undefined; disabled?: boolean; onPick(sym: number): void;
}): ReactElement {
  return (
    <div role="group" aria-label="Sea things" className="flex shrink-0 justify-center gap-1 min-[350px]:gap-2" data-palette>
      {SYMBOLS.slice(0, symbols).map((thing, sym) => {
        const off = disabled || (used?.includes(sym) ?? false);
        return (
          <button
            key={thing.name} type="button" aria-label={capital(thing.name)} disabled={off} onClick={() => onPick(sym)}
            className="size-12 shrink-0 rounded-[14px] transition-transform ease-squish active:scale-90 disabled:opacity-45"
          >
            <SeaThing sym={sym} size={48} quiet />
          </button>
        );
      })}
    </div>
  );
}

// ---- both lanes side by side ------------------------------------------------------------------------------------------

export interface Lane {
  name: string;
  otter?: OtterLook | null | undefined;
  /** What they were cracking. */
  code: Code;
  rows: readonly Row[];
  held: boolean;
  /** With a Head Start fewer guesses count than were made. */
  counted?: number;
  left: readonly number[];
}

export function RoundCard({ title, lanes, note, deal = false, flow = false, children }: {
  title: string; lanes: readonly [Lane, Lane]; note?: string | null;
  /** The rows are dealt in step, so the shorter lane visibly ends first. */
  deal?: boolean;
  /** As tall as it needs to be, on a page that scrolls. */
  flow?: boolean; children?: ReactNode;
}): ReactElement {
  const reduced = useReducedMotion();
  const moving = deal && !reduced;
  const longest = Math.max(lanes[0].rows.length, lanes[1].rows.length);
  useEffect(() => {
    if (!moving) return;
    for (let i = 0; i < longest; i++) sfx.play('tick', { volume: 0.3, delay: s(200 + i * DEAL_MS) });
  }, [moving, longest]);
  return (
    <section className={cx('flex w-full flex-col gap-2', !flow && 'min-h-0 flex-1')} aria-label={title} data-round-card>
      <h2 className="shrink-0 text-center text-xl leading-7">{title}</h2>
      <div className={cx(!flow && 'scrollbar-none min-h-0 flex-1 overflow-y-auto')}>
        <div className="mx-auto grid w-full max-w-[24rem] grid-cols-2 gap-2">
          {lanes.map((lane, k) => (
            <div key={k} className="flex min-w-0 flex-col items-center gap-1.5 rounded-control border border-line bg-surface px-1 pt-2 pb-2.5" data-lane={k === 0 ? 'mine' : 'theirs'}>
              <p className="flex max-w-full items-center gap-1.5 text-sm font-bold">
                {lane.otter && <OtterAvatar look={lane.otter} size={24} animated={false} />}
                <span className="truncate">{lane.name}</span>
              </p>
              <span className="flex gap-0.5 rounded-xl bg-surface-2 p-1" role="img" aria-label={`The code: ${spell(lane.code)}`}>
                {lane.code.map((sym, i) => <SeaThing key={i} sym={sym} size={26} />)}
              </span>
              <ol className="w-full" aria-label={`${lane.name}, every guess`}>
                {lane.rows.map((row, i) => (
                  <motion.li
                    key={i} className="flex h-6 items-center justify-center gap-1.5" data-row={i + 1} data-e={row.e} data-n={row.n} initial={moving ? { opacity: 0, y: -8 } : false} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.12, delay: s(200 + i * DEAL_MS) }}
                  >
                    <span className="flex gap-0.5" role="img" aria-label={`${rowLabel(i, row)} ${lane.left[i]} left.`}>{row.c.map((sym, j) => <SeaThing key={j} sym={sym} size={20} />)}</span>
                    <span className="nums w-6 text-center text-xs font-bold text-ink-2" aria-hidden="true">{row.e}·{row.n}</span>
                    <span className="nums w-7 text-right text-xs text-ink-3" aria-hidden="true">{lane.left[i]}</span>
                  </motion.li>
                ))}
              </ol>
              <motion.p
                className={cx('mt-auto font-display leading-8', lane.held ? 'text-base' : 'text-2xl')} data-count initial={moving ? { scale: 0.5, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 14, delay: s(240 + lane.rows.length * DEAL_MS) }}
              >
                {lane.held ? TEXT.notCracked : lane.rows.length}
                {!lane.held && lane.counted !== undefined && lane.counted !== lane.rows.length && <span className="ml-1.5 font-body text-xs text-ink-2">{TEXT.countsAs(lane.counted)}</span>}
              </motion.p>
            </div>
          ))}
        </div>
        <p className="mt-2 px-1 text-center text-xs text-pretty text-ink-3">{TEXT.left}</p>
        {note && <p className="mt-1 px-1 text-center text-sm text-pretty text-ink-2" data-sharpest>{note}</p>}
      </div>
      {children}
    </section>
  );
}
