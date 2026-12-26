// The chest: thirteen drawers, the bonus meter and the total. Tapping an open drawer chooses it; nothing is scored here.
import { useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { cx } from '@/core/ui';
import { otherSeat } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { ALOUD, METER, TABLE, boxName } from './content';
import { Bunting, Limpet, PatternMark, SeatMark } from './marks';
import { BONUS, BONUS_AT, BOXES, bonus, points, upper } from './points';
import type { Box, Card } from './points';
import { cardOf, totalOf } from './rules';
import type { YachtState } from './rules';
import { pace } from './story';
import { useCountTo } from './useCountTo';

const COUNT_MS = 200;
const TOTAL = 'total';
type Spot = Box | typeof TOTAL;
/** Row and column of everything that can be tapped; the bonus fills the gap in row two. */
const SPOTS: readonly { spot: Spot; row: number; col: number }[] = [
  ...BOXES.map((b) => (b < 4 ? { spot: b, row: 0, col: b } : b < 6 ? { spot: b, row: 1, col: b - 4 } : { spot: b, row: 2 + Math.floor((b - 6) / 4), col: (b - 6) % 4 })),
  { spot: TOTAL, row: 3, col: 3 },
];

export interface DrawersProps {
  /** What is on the table right now, half-played commits included. */
  frame: YachtState;
  me: Seat;
  /** The partner's name; numbers of theirs are read out with it. */
  name: string;
  /** Settled dice of mine to preview, or null. */
  dice: readonly number[] | null;
  chosen: Box | null;
  /** Drawers that ask for attention: five alike, or a hint. */
  glow: Box | null;
  /** Drawers that just became worth a lot, and which roll that was. */
  wiggle: { id: string; boxes: readonly Box[] };
  /** The drawer that was filled last, on this phone and in this visit. */
  shut: { seat: Seat; box: Box; bonus: boolean } | null;
  /** 0: no counting and no motion. */
  pace: number;
  onPick(b: Box): void;
  onTotal(): void;
}

export function Drawers(p: DrawersProps): ReactElement {
  const { frame, me } = p;
  const them = otherSeat(me);
  const mine = cardOf(frame, me);
  const theirs = cardOf(frame, them);
  const grid = useRef<HTMLDivElement>(null);
  const [stop, setStop] = useState<Spot>(0);

  const keys = (e: KeyboardEvent): void => {
    const from = SPOTS.find((s) => s.spot === stop)!;
    const order = SPOTS.indexOf(from);
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    let next = step === undefined ? undefined : SPOTS[order + step];
    const down = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (down !== undefined) {
      for (let row = from.row + down; row >= 0 && row <= 3 && !next; row += down) next = SPOTS.find((s) => s.row === row && s.col === from.col);
    }
    if (step === undefined && down === undefined) return;
    e.preventDefault();
    if (!next) return;
    setStop(next.spot);
    grid.current?.querySelector<HTMLElement>(`[data-spot="${next.spot}"]`)?.focus();
  };
  const spot = (at: Spot): { 'data-spot': Spot; tabIndex: number; onFocus(): void } => ({ 'data-spot': at, tabIndex: stop === at ? 0 : -1, onFocus: () => setStop(at) });

  const drawer = (b: Box): ReactElement => {
    const index = p.wiggle.boxes.indexOf(b);
    return (
      <Drawer
        key={b} box={b} mine={mine[b] ?? null} theirs={theirs[b] ?? null} them={them} name={p.name}
        offer={p.dice && mine[b] === null ? points(p.dice, b) : null} chosen={p.chosen === b} glow={p.glow === b}
        wiggle={index < 0 ? null : { id: p.wiggle.id, wait: index * 90 }}
        shut={p.shut?.box === b ? p.shut.seat : null} pace={p.pace} spot={spot(b)} onPick={() => p.onPick(b)}
      />
    );
  };
  return (
    <div
      ref={grid} role="group" aria-label={TABLE.drawers} onKeyDown={keys}
      className="ty-chest -mx-1.5 grid max-h-[276px] min-h-fit flex-[1000_1_0] grid-cols-4 grid-rows-[repeat(4,minmax(50px,1fr))] gap-1 rounded-control p-1" data-chest
    >
      {BOXES.slice(0, 6).map(drawer)}
      <BonusDrawer card={mine} dropped={p.shut?.bonus === true && p.shut.seat === me} />
      {BOXES.slice(6).map(drawer)}
      <TotalDrawer mine={totalOf(frame, me)} theirs={totalOf(frame, them)} them={them} pace={p.pace} spot={spot(TOTAL)} onOpen={p.onTotal} />
    </div>
  );
}

const FRONT = 'relative flex min-w-0 flex-col justify-between rounded-[9px] px-1.5 pt-1 pb-px text-left';

interface DrawerProps {
  box: Box; mine: number | null; theirs: number | null; them: Seat; name: string;
  offer: number | null; chosen: boolean; glow: boolean; wiggle: { id: string; wait: number } | null; shut: Seat | null; pace: number;
  spot: { 'data-spot': Spot; tabIndex: number; onFocus(): void };
  onPick(): void;
}

function Drawer({ box, mine, theirs, them, name, offer, chosen, glow, wiggle, shut, pace: ms, spot, onPick }: DrawerProps): ReactElement {
  const filled = mine !== null;
  const mineShut = filled && shut !== null && shut !== them;
  const label = filled ? ALOUD.filled(box, mine, name, theirs) : offer === null ? ALOUD.open(box, name, theirs) : ALOUD.preview(box, offer, name, theirs);
  return (
    <button
      type="button" {...spot} onClick={onPick} aria-label={label} aria-pressed={filled ? undefined : chosen}
      data-box={box} {...(filled ? { 'data-score': mine } : {})} {...(offer === null ? {} : { 'data-preview': offer })} {...(theirs === null ? {} : { 'data-partner': theirs })}
      className={cx(FRONT, filled ? 'ty-drawer ty-in' : 'ty-drawer', chosen && 'ty-chosen', !chosen && glow && 'ty-glow', mineShut && 'ty-shut')}
      style={{ '--ty-ms': `${Math.round(350 * ms)}ms` } as CSSProperties}
    >
      <span
        key={wiggle ? wiggle.id : 'rest'} style={wiggle ? { '--ty-wait': `${wiggle.wait}ms` } as CSSProperties : undefined}
        className={cx('flex w-full items-start justify-between gap-0.5', wiggle && 'ty-wiggle')}
      >
        <span className={cx('text-[12px] leading-[12px] font-bold', filled ? 'text-ink-2' : 'text-ink')}>{boxName(box)}</span>
        <PatternMark box={box} className={filled ? 'text-ink-3' : 'text-ink-2'} />
      </span>
      <span className="flex h-[21px] w-full items-end justify-between">
        {filled ? (
          <span className="flex items-end gap-1">
            <span className="nums font-display text-[19px] leading-[21px] font-bold text-ink">{mine}</span>
            {mine === 0 && <Limpet yawn={mineShut} />}
          </span>
        ) : offer === null ? (
          <span className="ty-knob mb-1 ml-0.5 size-2.5 rounded-pill" />
        ) : (
          <Offer value={offer} chosen={chosen} ms={COUNT_MS * ms} />
        )}
        {theirs !== null && (
          <span className={cx('nums flex items-center gap-0.5 text-[12px] leading-[16px] font-semibold text-ink-2', shut === them && 'ty-enter')}>
            <SeatMark seat={them} />{theirs}
          </span>
        )}
      </span>
    </button>
  );
}

function Offer({ value, chosen, ms }: { value: number; chosen: boolean; ms: number }): ReactElement {
  const shown = useCountTo(value, ms);
  return (
    <span className={cx('nums font-display text-[19px] leading-[21px]', chosen ? 'font-bold text-accent' : value > 0 ? 'font-semibold text-ink-2 italic' : 'text-ink-3 italic opacity-80')}>
      {shown}
    </span>
  );
}

export function BonusDrawer({ card, dropped }: { card: Card; dropped?: boolean }): ReactElement {
  const sum = upper(card);
  const { word, state } = pace(card);
  const earned = bonus(card) > 0;
  return (
    <div className={cx(FRONT, 'ty-plain col-span-2 overflow-hidden')} role="img" aria-label={METER.aloud(sum, word)} data-bonus={state} data-upper={sum}>
      {earned && <Bunting drop={dropped} />}
      <span className={cx('flex items-baseline justify-between text-[12px] leading-[14px]', earned && 'pt-2')}>
        <span className="font-bold text-ink-2">{METER.name}</span>
        <span className="nums font-semibold text-ink-2"><span className="font-display text-[14px] font-bold text-ink">{sum}</span> / {BONUS_AT}</span>
      </span>
      <span className={cx('block overflow-hidden rounded-pill bg-line', earned ? 'h-1' : 'h-1.5')}>
        <span className={cx('block h-full rounded-pill transition-[width] duration-300', earned ? 'bg-good' : state === 'out' ? 'bg-ink-3' : 'bg-shell')} style={{ width: `${Math.min(100, (sum / BONUS_AT) * 100)}%` }} />
      </span>
      <span className="flex items-baseline justify-between text-[12px] leading-[14px]">
        <span className={cx('font-semibold', state === 'out' ? 'text-ink-3' : state === 'short' ? 'text-warn' : 'text-good')}>{word}</span>
        <span className={cx('nums font-display text-[14px] font-bold', earned ? 'text-good' : state === 'out' ? 'text-ink-3' : 'text-ink-2')}>+{BONUS}</span>
      </span>
    </div>
  );
}

function TotalDrawer({ mine, theirs, them, pace: ms, spot, onOpen }: { mine: number; theirs: number; them: Seat; pace: number; spot: DrawerProps['spot']; onOpen(): void }): ReactElement {
  const shown = useCountTo(mine, COUNT_MS * 1.5 * ms);
  return (
    <button type="button" {...spot} onClick={onOpen} aria-label={ALOUD.total(mine)} aria-haspopup="dialog" className={cx(FRONT, 'ty-plain')} data-total={mine}>
      <span className="flex w-full items-center justify-between text-[12px] leading-[13px] font-bold text-ink-2">{TABLE.total}<ChevronRight size={14} aria-hidden="true" /></span>
      <span className="flex h-[23px] w-full items-end justify-between">
        <span className="nums font-display text-[22px] leading-[23px] font-bold text-ink">{shown}</span>
        <span className="nums flex items-center gap-0.5 text-[12px] leading-[16px] font-semibold text-ink-2"><SeatMark seat={them} />{theirs}</span>
      </span>
    </button>
  );
}
