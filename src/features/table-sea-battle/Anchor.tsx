// Hiding five boats: with one tap, by tapping boat and water, by dragging, or with the keyboard (spec 3.2).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react';
import { RotateCw, Shuffle } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button } from '@/core/ui';
import { otherSeat } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { BoatShape, FxLayer, VIEW_BOX } from './art';
import type { FxItem } from './art';
import { SPOKEN, TEXT } from './content';
import { FLEET, SIZE, boatAt, cellsOf, fleetCode, moveBoat, slideTo, suggestedFleet, turnBoat } from './fleet';
import type { Fleet, Mooring } from './fleet';
import { cellName } from './rules';
import type { SeaEvent, SeaMove, SeaState } from './rules';
import { Chart, ROW_STYLE } from './Waters';

/** An arrangement outlives the screen, not the page: a reload deals a new suggestion. */
const drafts = new Map<string, { opening: Fleet; fleet: Fleet }>();
const draftKey = (matchId: string, seed: string): string => `${matchId}/${seed}`;
function draftOf(key: string): { opening: Fleet; fleet: Fleet } {
  let draft = drafts.get(key);
  if (!draft) {
    const fleet = suggestedFleet();
    draft = { opening: fleet, fleet };
    drafts.set(key, draft);
  }
  return draft;
}

const DRAG_AFTER_PX = 10;
const GLIDE_MS = 140;
/** How far off the chart a finger may slip before letting go means "never mind". */
const OUTSIDE_PX = 24;

interface Drag {
  boat: number;
  grab: number;
  /** Movement in board units. */
  shift: [number, number];
  /** Where it would land; null off the chart. */
  landing: Mooring | null;
  free: boolean;
  home: boolean;
}

export function Anchor({ p, fx, pace }: { p: ViewProps<SeaState, SeaMove, SeaEvent>; fx: readonly FxItem[]; pace: number }): ReactElement {
  const { view, me, interactive, proposed, propose, say, why, hint, session, comfort } = p;
  const key = draftKey(session.matchId, view.cur.seed);
  const [fleet, setFleet] = useState<Fleet>(() => draftOf(key).fleet);
  const [selected, setSelected] = useState<number | null>(null);
  const partner = p.names[otherSeat(me)];
  const { boats } = view.sides[me];

  const change = useCallback((next: Fleet) => {
    draftOf(key).fleet = next;
    setFleet(next);
  }, [key]);

  // ---- the draft is always proposed, never twice --------------------------------------------------------------
  const code = fleetCode(fleet);
  const offered = proposed?.t === 'place' ? fleetCode(proposed.fleet) : null;
  const before = useRef({ interactive: false, offered: null as string | null });
  // only a change of fleet or of what is on offer may propose again, whatever else re-renders: no loop is possible
  const latest = useRef({ fleet, propose });
  latest.current = { fleet, propose };
  useEffect(() => {
    const was = before.current;
    before.current = { interactive, offered };
    if (!interactive || offered === code) return;
    if (offered === null && was.interactive && was.offered !== null && !session.busy) {
      // the turn bar's Undo: back to the fleet the chart opened with
      const { opening } = draftOf(key);
      if (fleetCode(opening) !== code) {
        setSelected(null);
        change(opening);
        return;
      }
    }
    latest.current.propose({ t: 'place', fleet: latest.current.fleet });
  }, [interactive, offered, code, change, key, session.busy]);

  // the Tide's suggestion (practice): a fleet, exactly like Shuffle
  const suggested = hint?.t === 'place' ? hint.fleet : null;
  useEffect(() => {
    if (!suggested) return;
    setSelected(null);
    change(suggested);
  }, [suggested, change]);

  // ---- taps and keys -------------------------------------------------------------------------------------------
  const settle = useCallback((next: Fleet) => {
    change(next);
    sfx.play('place', { volume: 0.5 });
    haptics.light();
  }, [change]);
  const turn = useCallback((i: number) => {
    const next = turnBoat(fleet, i);
    if (next) settle(next);
    else why(TEXT.noRoom);
  }, [fleet, settle, why]);
  const onCell = useCallback((cell: number) => {
    if (!interactive) return;
    const boat = boatAt(fleet, cell);
    if (boat >= 0) {
      if (boat === selected) {
        turn(boat);
        return;
      }
      setSelected(boat);
      haptics.tap();
      sfx.play('tap');
      return;
    }
    if (selected === null) {
      say(TEXT.pickBoat);
      return;
    }
    const next = moveBoat(fleet, selected, cell);
    if (typeof next === 'number') why(TEXT.blocked(FLEET[next]!));
    else settle(next);
  }, [interactive, fleet, selected, turn, settle, say, why]);
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key.toLowerCase() !== 'r' || e.ctrlKey || e.metaKey || e.altKey || selected === null || !interactive) return;
    e.preventDefault();
    turn(selected);
  };
  const shuffle = (): void => {
    setSelected(null);
    change(suggestedFleet());
    sfx.play('whoosh', { volume: 0.4 });
    haptics.light();
  };

  const describeCell = useCallback((cell: number): string => {
    const i = boatAt(fleet, cell);
    const parts = [cellName(cell), i < 0 ? SPOKEN.water : SPOKEN.mine(boats[i]!.name, FLEET[i]!)];
    if (i >= 0 && i === selected) parts.push(SPOKEN.selected);
    return parts.join(', ');
  }, [fleet, boats, selected]);

  // ---- dragging ------------------------------------------------------------------------------------------------
  const [drag, setDrag] = useState<Drag | null>(null);
  const canDrag = interactive && comfort.drag;
  const ready = view.sides[otherSeat(me)].placed;
  const landing = drag?.landing && <BoatShape len={FLEET[drag.boat]!} at={drag.landing.at} dir={drag.landing.dir} owner={me} outline={drag.free ? 'free' : 'blocked'} />;
  return (
    <div className="flex w-full flex-col items-center gap-1.5 px-4" onKeyDown={onKeyDown} data-face="anchor" data-live={interactive}>
      <p className="flex h-11 w-full items-center text-sm leading-4.5 text-ink-2" style={ROW_STYLE} data-top>
        {ready ? TEXT.partnerReady(partner) : comfort.drag ? TEXT.ready : TEXT.readyTaps}
      </p>
      <Chart
        side={view.sides[me]} owner={me} mine foggy={false} label={TEXT.chartOfMine} onCell={onCell} describeCell={describeCell}
        boats={fleet.map((m, i) => (
          <BoatShape key={i} len={FLEET[i]!} at={m.at} dir={m.dir} owner={me} selected={selected === i && drag?.boat !== i} faded={drag?.boat === i} />
        ))}
        overlay={
          <>
            {canDrag && <DragLayer fleet={fleet} drag={drag} setDrag={setDrag} onDrop={(i, at) => { setSelected(i); settle(fleet.map((m, j) => (j === i ? at : m))); }} />}
            {drag && (
              <svg viewBox={VIEW_BOX} aria-hidden="true" className="absolute inset-0 block size-full overflow-visible">
                {drag.free && !drag.home && landing}
                <Carried drag={drag} mooring={fleet[drag.boat]!} owner={me} />
                {!drag.free && !drag.home && landing /* over the boat in hand, or it could not be seen */}
              </svg>
            )}
            <FxLayer items={fx} pace={pace} foggy={false} />
          </>
        }
      />
      <div className="flex h-11 w-full items-center gap-2" style={ROW_STYLE}>
        <Button variant="secondary" size="sm" icon={Shuffle} block disabled={!interactive} onClick={shuffle}>{TEXT.shuffle}</Button>
        <Button variant="secondary" size="sm" icon={RotateCw} block disabled={!interactive || selected === null} onClick={() => selected !== null && turn(selected)}>{TEXT.turn}</Button>
      </div>
    </div>
  );
}

function Carried({ drag, mooring, owner }: { drag: Drag; mooring: Mooring; owner: 0 | 1 }): ReactElement {
  const ref = useRef<SVGGElement>(null);
  const reduced = useReducedMotion();
  const from = useRef(drag.shift);
  useLayoutEffect(() => {
    if (!drag.home) {
      from.current = drag.shift;
      return;
    }
    if (reduced) return;
    const [x, y] = from.current;
    ref.current?.animate?.([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: GLIDE_MS, easing: 'ease-out' });
  }, [drag.home, drag.shift, reduced]);
  return <g ref={ref}><BoatShape len={FLEET[drag.boat]!} at={mooring.at} dir={mooring.dir} owner={owner} shift={drag.home ? [0, 0] : drag.shift} selected /></g>;
}

/** One hit area for each boat. A press that never becomes a drag bubbles on to the board, which reports it as a tap. */
function DragLayer({ fleet, drag, setDrag, onDrop }: {
  fleet: Fleet; drag: Drag | null; setDrag(d: Drag | null): void; onDrop(boat: number, at: Mooring): void;
}): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; x: number; y: number; boat: number; grab: number; moving: boolean } | null>(null);
  const swallow = useRef(false);
  const homing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => {
    clearTimeout(homing.current);
    setDrag(null);
  }, [setDrag]);

  const cellUnder = (x: number, y: number): { cell: number; outside: number; unit: number } => {
    const box = root.current!.getBoundingClientRect();
    const unit = box.width / SIZE || 1;
    const clamp = (v: number): number => Math.min(SIZE - 1, Math.max(0, Math.floor(v / unit)));
    const outside = Math.max(0, box.left - x, box.top - y, x - box.right, y - box.bottom);
    return { cell: clamp(y - box.top) * SIZE + clamp(x - box.left), outside, unit };
  };
  const goHome = (d: Drag): void => {
    setDrag({ ...d, home: true });
    clearTimeout(homing.current);
    homing.current = setTimeout(() => setDrag(null), GLIDE_MS);
  };
  const onPointerDown = (e: PointerEvent, boat: number): void => {
    swallow.current = false;
    if (!e.isPrimary || e.button !== 0) return;
    const { cell } = cellUnder(e.clientX, e.clientY);
    const m = fleet[boat]!;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, boat, grab: Math.max(0, cellsOf(m.at, m.dir, FLEET[boat]!).indexOf(cell)), moving: false };
  };
  const onPointerMove = (e: PointerEvent): void => {
    const q = press.current;
    if (!q || q.id !== e.pointerId) return;
    if (!q.moving) {
      if (Math.hypot(e.clientX - q.x, e.clientY - q.y) < DRAG_AFTER_PX) return;
      q.moving = true;
      clearTimeout(homing.current);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // the pointer is already gone: the drag simply ends with the next event
      }
      haptics.tap();
    }
    const { cell, outside, unit } = cellUnder(e.clientX, e.clientY);
    const landing = outside > OUTSIDE_PX ? null : slideTo(fleet[q.boat]!, FLEET[q.boat]!, cell, q.grab);
    if (landing && landing.at !== drag?.landing?.at) haptics.tap();
    setDrag({
      boat: q.boat, grab: q.grab, landing, home: false, free: landing !== null && typeof moveBoat(fleet, q.boat, cell, q.grab) !== 'number',
      shift: [((e.clientX - q.x) * 100) / unit, ((e.clientY - q.y) * 100) / unit],
    });
  };
  const end = (e: PointerEvent, dropped: boolean): void => {
    const q = press.current;
    if (!q || q.id !== e.pointerId) return;
    press.current = null;
    if (!q.moving) return;
    swallow.current = true;
    if (!drag) return;
    if (dropped && drag.landing && drag.free) {
      setDrag(null);
      onDrop(q.boat, drag.landing);
    } else goHome(drag);
  };
  return (
    <div
      ref={root} className="absolute inset-0"
      onClickCapture={(e) => {
        if (!swallow.current) return;
        swallow.current = false;
        e.stopPropagation();
      }}
    >
      {fleet.map((m, i) => {
        const len = FLEET[i]!;
        const part = (n: number): string => `${(n / SIZE) * 100}%`;
        return (
          <div
            key={i} className="pointer-events-auto absolute touch-none cursor-grab"
            style={{ left: part(m.at % SIZE), top: part(Math.floor(m.at / SIZE)), width: part(m.dir === 0 ? len : 1), height: part(m.dir === 1 ? len : 1) }}
            onPointerDown={(e) => onPointerDown(e, i)} onPointerMove={onPointerMove} onPointerUp={(e) => end(e, true)} onPointerCancel={(e) => end(e, false)}
          />
        );
      })}
    </div>
  );
}
