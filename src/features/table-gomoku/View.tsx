// The match as you see and touch it: the grid of points, and the key that says who plays which stone.
//
// The board kit's `side` is the TONE here (0 dark, 1 light), never the seat, so that choosing a side changes no stone.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { Board, useBoardAnimator, type Mark, type RunOptions } from '@/kits/table-board-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { usePlayEvents, type ViewProps } from '@/kits/table-shell-kit';
import { boardMarks, gridOf, learnerPoints, stonesOf } from './board';
import { KEY, SPOKEN, fill } from './content';
import { freshFour, ownerOf, phaseOf, pointName, toneName, type GomokuEvent, type GomokuMove, type GomokuState, type Point, type Tone } from './rules';
import { StoneKey } from './StoneKey';

const KEY_PX = 44;
const GAP_PX = 8;
const SLIDE_MS = 240;
const PITCH = { dark: 0.94, light: 1.06 };

const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const sideMeant = (m: GomokuMove | null): Tone | null => (m?.t === 'take' ? m.tone : null);

export function View(p: ViewProps<GomokuState, GomokuMove, GomokuEvent>): ReactElement {
  const { view, me, names, session, playing, proposed, ghost, hint, propose, say } = p;
  const { speed } = p.comfort;
  const n = view.size;
  const still = useReducedMotion() || speed === 'off';
  const slideMs = speed === 'off' || still ? 0 : SLIDE_MS / speed;
  const resting = view.over !== null || p.phase === 'over';
  const shelved = p.phase === 'shelved';
  const phase = phaseOf(view);

  // ---- a commit ----
  const anim = useBoardAnimator(speed, { until: playing });
  const now = useRef(playing);
  useLayoutEffect(() => {
    now.current = playing;
  });
  useEffect(() => () => void (now.current = null), []); // leaving the table ends the show, sounds included
  const pawOf = (seat: Seat): RunOptions['paw'] => {
    if (seat === me) return null;
    const { who, otter } = session.seats[seat];
    return who === 'tide' ? 'tide' : otter && { fur: otter.fur, belly: otter.belly };
  };
  const learning = p.hints && phase === 'play' && !resting && !shelved && !(session.mode === 'solo' && session.botLevel === 'surge');
  usePlayEvents(playing, p.onPlayed, async (events) => {
    const on = (): boolean => now.current === events; // a tap skips ahead; then nothing more of this batch may show or sound
    for (const e of events) {
      if (!on()) return;
      if (e.t === 'take') {
        sfx.play('pop');
        await rest(slideMs);
      } else if (e.t === 'five') {
        const side: Seat = view.log.length % 2 ? 1 : 0;
        await anim.run(e.lines.map((cells) => ({ t: 'line' as const, cells, side })));
      } else if (e.t === 'stone') {
        const side: Seat = e.tone === 'dark' ? 0 : 1;
        await anim.run([{ t: 'place', token: `s${e.n - 1}`, cell: e.cell, side, sfx: { pitch: PITCH[e.tone] } }], { paw: pawOf(e.seat) });
        if (!learning || still || events.length > 1 || !on()) continue;
        const landed: Point[] = [...view.cells];
        landed[e.cell] = side === 0 ? 1 : 2;
        const four = freshFour(view.cells, landed, n, view.exact, side === 0 ? 1 : 2);
        if (four.length) await anim.run(four.map((cell, i) => ({ t: 'pulse' as const, cell, with: i > 0 })));
      }
    }
  });

  // ---- what to draw ----
  const [keyPx, setKeyPx] = useState(KEY_PX);
  const tokens = useMemo(() => stonesOf(view.log), [view.log]);
  const learner = useMemo(() => (learning && !playing ? learnerPoints(view) : null), [learning, playing, view]);
  const marks = useMemo(
    (): Mark[] => boardMarks({ view, proposed, ghost: resting || shelved || playing ? null : ghost, hint, learner }),
    [view, proposed, ghost, resting, shelved, playing, hint, learner],
  );
  const lines = view.over?.kind === 'win' ? view.over.lines : null;
  const strokes = useMemo(() => {
    const side: Seat = view.log.length % 2 ? 0 : 1; // the tone of the last stone
    return lines?.map((cells) => ({ cells, side }));
  }, [lines, view.log.length]);

  const describeCell = useCallback((cell: number): string => {
    const P = pointName(n, cell);
    const stone = view.cells[cell];
    if (stone) {
      const T = toneName(stone);
      const owner = ownerOf(view, stone);
      if (owner === null) return fill(SPOKEN.stone, { P, T });
      return owner === me ? fill(SPOKEN.mine, { P, T }) : fill(SPOKEN.owned, { P, T, N: names[owner] });
    }
    const [dark, light] = [learner?.[0].includes(cell), learner?.[1].includes(cell)];
    if (dark && light) return fill(SPOKEN.finishesBoth, { P });
    return dark || light ? fill(SPOKEN.finishes, { P, T: dark ? 'dark' : 'light' }) : fill(SPOKEN.open, { P });
  }, [n, view, names, me, learner]);

  // ---- touching it ----
  const onCell = useCallback((cell: number) => propose({ t: 'stone', cell }), [propose]);
  const mine = sideMeant(proposed);
  const onTake = useCallback((tone: Tone) => {
    if (mine !== tone) sfx.play('tap', { volume: 0.4 });
    propose({ t: 'take', tone });
  }, [mine, propose]);

  // the waiting side learns once why nothing happens on the board
  const chooser = otherSeat(view.opener);
  const told = useRef(false);
  const picking = phase === 'choice' && me !== chooser && !resting && !shelved && !playing;
  useEffect(() => {
    if (!picking || told.current) return;
    told.current = true;
    say(fill(KEY.picking, { N: names[chooser] }));
  }, [picking, say, names, chooser]);

  const took = playing?.find((e) => e.t === 'take');
  const dark = took ? (took.tone === 'dark' ? took.seat : otherSeat(took.seat)) : view.dark;
  const k = view.log.length;
  return (
    <div className="flex w-full flex-col items-center px-4">
      <Board
        geometry={gridOf(n)} tokens={tokens} marks={marks} strokes={strokes} anim={anim} reserve={keyPx + GAP_PX} loupe
        onCell={resting || shelved ? undefined : onCell} describeCell={describeCell}
        label={fill(SPOKEN.board, { n, k, stones: k === 1 ? 'stone' : 'stones' })}
      />
      <StoneKey
        view={view} me={me} names={names} dark={dark} slideMs={slideMs} resting={resting} canPick={p.interactive}
        mine={mine} theirs={playing ? null : sideMeant(ghost)} hint={sideMeant(hint)} onTake={onTake} onHeight={setKeyPx}
      />
    </div>
  );
}
