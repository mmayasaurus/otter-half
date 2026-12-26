// The beach: a strip that says who is who, the board, and what a pebble does when it lands.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { sfx } from '@/core/fx';
import { Board, useBoardAnimator, type RunOptions } from '@/kits/table-board-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { usePlayEvents, type ViewProps } from '@/kits/table-shell-kit';
import { GRIDS, countsWith, isWave, marksOf, stepsFor, tokensOf, tonesOf, wouldTurn } from './board';
import { SPOKEN, STRIP, describeEvent } from './content';
import { PassNote, SideStrip, TurnRings } from './parts';
import { cellName, counts, type RvEvent, type RvMove, type RvState } from './rules';

type Props = ViewProps<RvState, RvMove, RvEvent>;

const PASS_HOLD_MS = 700;
const PASS_SHOWN_MS = 1600;
const END_HOLD_MS = 250;
/** Strip and the gap under it. */
const STRIP_PX = 36;
const NONE: number[] = [];

const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

function stripText(p: Props, turns: number): string {
  const { view, me, names, session } = p;
  const tones = tonesOf(view.dark);
  if (p.proposed) return view.phase === 'centre' ? STRIP.middleSpot : STRIP.turns(turns);
  if (view.over) return STRIP.over(view.over.counts[view.dark], view.over.counts[otherSeat(view.dark)]);
  if (view.passed !== null) return STRIP.passed(names[view.passed], names[view.turn]);
  if (view.phase === 'centre') return STRIP.centre;
  if (session.mode === 'team') return STRIP.ours(tones[me]);
  if (session.mode === 'tabletop') return STRIP.turnIs(names[view.turn], tones[view.turn]);
  return STRIP.mine(tones[me]);
}

export function View(p: Props): ReactElement {
  const { view, me, names, session, comfort, playing, proposed, propose } = p;
  const { speed } = comfort;
  const g = GRIDS[view.size];
  const tones = useMemo(() => tonesOf(view.dark), [view.dark]);
  const tokens = useMemo(() => tokensOf(view.cells), [view.cells]);
  const { legal, interactive, ghost, hint, hints } = p;
  const marks = useMemo(
    () => marksOf({ view, me, legal, interactive, playing, proposed, ghost, hint, hints }),
    [view, me, legal, interactive, playing, proposed, ghost, hint, hints],
  );
  const turning = useMemo(() => (proposed && !playing ? wouldTurn(view, proposed.cell, me) : NONE), [view, me, proposed, playing]);

  // ---- a commit ----
  const anim = useBoardAnimator(speed, { until: playing });
  const [wave, setWave] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(noteTimer.current), []);

  const pawOf = (seat: Seat): RunOptions['paw'] => {
    if (seat === me) return null;
    const { who, otter } = session.seats[seat];
    return who === 'tide' ? 'tide' : otter && { fur: otter.fur, belly: otter.belly };
  };
  usePlayEvents(playing, p.onPlayed, async (events) => {
    const pace = speed === 'off' ? 0 : 1 / speed;
    for (const e of events) {
      if (e.t === 'place' || e.t === 'set') {
        if (isWave(e)) {
          setWave((n) => n + 1);
          sfx.play('whoosh', { volume: 0.3 });
        }
        await anim.run(stepsFor(e, view.size), { paw: pawOf(e.seat) });
      } else if (e.t === 'pass') {
        setNote(describeEvent(e, names));
        sfx.play('tick', { volume: 0.4 });
        clearTimeout(noteTimer.current);
        noteTimer.current = setTimeout(() => setNote(null), PASS_SHOWN_MS);
        if (pace) await rest(PASS_HOLD_MS * pace);
      } else if (pace) await rest(END_HOLD_MS * pace);
    }
  });

  // ---- words ----
  const describeCell = useCallback((cell: number): string => {
    const where = cellName(view.size, cell);
    const spot = view.cells[cell];
    if (!spot) return SPOKEN.open(where);
    const seat = (spot - 1) as Seat;
    return SPOKEN.taken(where, names[seat], tones[seat])
      + (view.last?.turned.includes(cell) ? SPOKEN.turned : '') + (turning.includes(cell) ? SPOKEN.wouldTurn : '');
  }, [view, names, tones, turning]);
  const onCell = useCallback((cell: number) => propose({ cell }), [propose]);

  const now = counts(view.cells);
  const shown = countsWith(now, playing);
  const light = otherSeat(view.dark);
  const stripSeat = session.mode === 'tabletop' ? view.turn : me;
  return (
    <div className="flex w-full flex-col items-center px-4">
      <div className="mb-1 w-full" style={{ maxWidth: `calc(var(--table-view-h, 100dvh) - ${STRIP_PX}px)` }}>
        <SideStrip tone={tones[stripSeat]} text={stripText(p, turning.length)} dark={shown[view.dark]} light={shown[light]} spots={view.cells.length} wave={wave} />
      </div>
      <Board
        geometry={g} tokens={tokens} marks={marks} anim={anim} piece="stone" tones={tones} reserve={STRIP_PX}
        label={SPOKEN.board(now[view.dark], now[light])} describeCell={describeCell} onCell={onCell}
        underlay={turning.length > 0 ? <TurnRings g={g} cells={turning} /> : undefined}
        overlay={<PassNote text={note} />}
      />
    </div>
  );
}
