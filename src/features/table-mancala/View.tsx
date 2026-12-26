// The table: my row at the bottom, my store at my right hand. Tap to sow, hold to see where a sowing ends.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent, ReactElement } from 'react';
import { floatText, haptics, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { Board, cellAt, useBoardAnimator } from '@/kits/table-board-kit';
import type { Mark } from '@/kits/table-board-kit';
import { otherSeat } from '@/kits/table-core-kit';
import { usePlayEvents } from '@/kits/table-shell-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { Chip, MyBand, PITS, Rims, chipFor, heaps, landingMarks } from './board';
import { COACH, LINES, VIEW, WHY, landingLabel, previewLine } from './content';
import { HOUSES, eyedHouse, houseOf, isStore, ownerOf, pit, previews, store } from './rules';
import type { MancalaEvent, MancalaMove, MancalaState } from './rules';
import { FLOURISH_FROM, HEAVY_SCOOP, stepsFor } from './steps';

const HOLD_MS = 250;
const HOLD_SLOP_PX = 10;
/** Two row labels and the line under the board. */
const RESERVE_PX = 68;
const FLOURISH_MS = 600;

type Props = ViewProps<MancalaState, MancalaMove, MancalaEvent>;

const sourceOf = (m: MancalaMove | null, seat: 0 | 1): number | null => (m?.t === 'sow' ? pit(seat, m.house) : null);

export function View(p: Props): ReactElement {
  const { view, me, session } = p;
  const them = otherSeat(me);
  const partner = p.names[them];
  const flip = me === 1;
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const anim = useBoardAnimator(p.comfort.speed, { until: p.playing });

  // ---- one commit, played ----
  usePlayEvents(p.playing, p.onPlayed, async (events) => {
    const seat = events[0]?.seat ?? me;
    const { who, otter } = session.seats[seat];
    const paw = seat === me ? null : who === 'tide' ? 'tide' : otter && { fur: otter.fur, belly: otter.belly };
    await anim.run(stepsFor(events), { paw });
    for (const e of events) {
      if (e.t === 'capture' && seat === me && e.count >= HEAVY_SCOOP) haptics.medium();
      if (e.t === 'again' && e.chain >= FLOURISH_FROM && !still && p.comfort.speed !== 'off') {
        floatText(VIEW.flourish(e.chain), box.current?.querySelector(`[data-tb-cell="${store(seat)}"]`), { duration: FLOURISH_MS, className: 'font-display' });
      }
    }
  });

  // ---- holding a house ----
  const busy = p.playing !== null || anim.busy;
  const canPeek = !busy && (p.phase === 'play' || p.phase === 'waiting');
  const all = useMemo(() => previews(view), [view]);
  const hold = useHold(canPeek, flip, (cell) => all[cell] !== null && all[cell] !== undefined);
  const peeked = canPeek ? hold.cell : null;

  // ---- what is on show ----
  const mine = sourceOf(p.proposed, me);
  const shown = (peeked ?? mine) === null ? null : all[(peeked ?? mine)!] ?? null;
  const theirs = shown === null && p.ghost ? all[sourceOf(p.ghost, them) ?? -1] ?? null : null;
  const suggested = sourceOf(p.hint, me);
  const teaching = p.hints && p.interactive && !shown && suggested === null;
  const playable = useMemo(() => (teaching ? HOUSES.map((h) => pit(me, h)).filter((cell) => all[cell]) : []), [teaching, all, me]);
  const marks = useMemo((): Mark[] => {
    const out: Mark[] = [];
    if (view.last) {
      if (!view.over) out.push({ cell: view.last.from, kind: 'last-from' });
      out.push({ cell: view.last.to, kind: 'last-to' });
    }
    if (shown) return [...out, ...landingMarks(shown, ownerOf(shown.from))];
    if (theirs) return [...out, ...landingMarks(theirs, them).filter((m) => m.kind !== 'capture')];
    if (suggested !== null) return [...out, { cell: suggested, kind: 'hint' }];
    return [...out, ...playable.filter((cell) => all[cell]?.again).map((cell): Mark => ({ cell, kind: 'hint' }))];
  }, [view, shown, theirs, suggested, all, them, playable]);

  // "Go again." stands until I touch a house
  const [touchedAt, setTouchedAt] = useState(-1);
  const touch = useCallback(() => setTouchedAt(view.ply), [view.ply]);
  useEffect(() => {
    if (peeked !== null) touch();
  }, [peeked, touch]);
  const goAgain = !shown && p.interactive && view.chain > 0 && touchedAt !== view.ply;
  const line = shown ? previewLine(shown, ownerOf(shown.from), me, partner)
    : p.phase === 'over' && view.over ? LINES.end(p.names, [view.pits[6]!, view.pits[13]!])
    : goAgain ? VIEW.goAgain
    : '';

  // in practice, one warning per position about what the Tide could take
  const { say } = p;
  const warned = useRef('');
  const watching = session.mode === 'solo' && p.hints && p.interactive;
  useEffect(() => {
    const eyed = watching ? eyedHouse(view, me) : null;
    const position = view.pits.join();
    if (eyed === null || warned.current === position) return;
    warned.current = position;
    say(COACH.tideEye(eyed + 1));
  }, [watching, view, me, say]);

  // ---- touching the board ---- (the shell itself ignores proposals while something plays or the match rests)
  const onCell = (cell: number): void => {
    if (ownerOf(cell) === me && !isStore(cell)) {
      if (p.interactive && view.pits[cell]! > 0) haptics.tap();
      touch();
      p.propose({ t: 'sow', house: houseOf(cell) });
    } else if (p.interactive) {
      p.why(!isStore(cell) ? WHY.theirRow(partner) : ownerOf(cell) === me ? WHY.myStore : WHY.theirStore(partner));
    }
  };
  const describeCell = useCallback((cell: number): string => {
    const count = view.pits[cell]!;
    if (isStore(cell)) return VIEW.store(cell, me, partner, count);
    const landing = all[cell];
    return VIEW.house(cell, me, partner, count) + (landing ? `. ${landingLabel(landing, ownerOf(cell), me, partner)}` : '');
  }, [view, all, me, partner]);

  const tokens = useMemo(() => heaps(view.pits), [view.pits]);
  const chip = shown && chipFor(shown);
  return (
    <div className="w-full px-4" data-mancala={view.ply} data-turn={view.over ? 'over' : view.turn} data-go={p.interactive}>
      <p className="min-h-5 text-center text-[13px] leading-5 text-ink-2">{VIEW.theirRow(partner)}</p>
      <div ref={box} {...hold.handlers}>
        <Board
          geometry={PITS} tokens={tokens} marks={marks} flip={flip} anim={anim} reserve={RESERVE_PX} label={VIEW.board}
          underlay={<><MyBand /><Rims cells={playable} flip={flip} /></>} describeCell={describeCell} onCell={onCell}
          overlay={chip && !busy && <Chip key={`${shown.from}${chip}`} cell={shown.to} flip={flip}>{chip}</Chip>}
        />
      </div>
      <p className="min-h-5 text-center text-[13px] leading-5 text-ink-2">{VIEW.myRow}</p>
      <p
        className={cx('flex min-h-7 items-center justify-center text-center text-balance text-ink', goAgain ? 'font-display text-lg leading-7 font-bold' : 'text-[13px] leading-[14px]')}
        aria-live="polite" data-preview
      >
        {line}
      </p>
    </div>
  );
}

// ---- press and hold ----------------------------------------------------------------------------------------

interface Hold {
  /** The house under a finger that has rested long enough. */
  cell: number | null;
  handlers: {
    onPointerDown(e: PointerEvent<HTMLElement>): void;
    onPointerMove(e: PointerEvent<HTMLElement>): void;
    onPointerUp(): void;
    onPointerCancel(): void;
    onPointerLeave(): void;
    onClickCapture(e: MouseEvent): void;
    onContextMenu(e: MouseEvent): void;
  };
}

/** A hold shows and never plays: the click that ends it is swallowed. */
function useHold(enabled: boolean, flip: boolean, holds: (cell: number) => boolean): Hold {
  const [cell, setCell] = useState<number | null>(null);
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const swallow = useRef(false);

  const end = useCallback((): void => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    setCell(null);
  }, []);
  useEffect(() => (enabled ? end : undefined), [enabled, end]); // an animation, or leaving, ends a hold

  const allowed = useRef({ enabled, holds });
  allowed.current = { enabled, holds };
  return {
    cell,
    handlers: {
      onPointerDown(e) {
        end();
        swallow.current = false;
        if (!enabled || !e.isPrimary || e.button > 0) return;
        const r = e.currentTarget.querySelector('[data-tb-board]')?.getBoundingClientRect();
        if (!r?.width) return;
        const at = cellAt(PITS, ((e.clientX - r.left) / r.width) * PITS.width, ((e.clientY - r.top) / r.height) * PITS.height, flip);
        if (at === null || !holds(at)) return;
        const timer = setTimeout(() => {
          if (!allowed.current.enabled || !allowed.current.holds(at)) return;
          swallow.current = true;
          haptics.tap();
          setCell(at);
        }, HOLD_MS);
        press.current = { x: e.clientX, y: e.clientY, timer };
      },
      onPointerMove(e) {
        const from = press.current;
        if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > HOLD_SLOP_PX) end();
      },
      onPointerUp: end,
      onPointerCancel: end,
      onPointerLeave: end,
      onClickCapture(e) {
        if (!swallow.current) return;
        swallow.current = false;
        e.preventDefault();
        e.stopPropagation();
      },
      onContextMenu: (e) => e.preventDefault(), // a long press on Android would open a menu and cancel the hold
    },
  };
}
