import { useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { notify, useMySetting } from '@/core/services';
import { AvatarPair, Button, Chip, EmptyState, Screen, Stack, Switch, toast } from '@/core/ui';
import { useComfort, type RewardGrant } from '@/kits/arcade-kit';
import { SketchTable } from '../board/SketchTable';
import { useSharedGrid } from '../board/grids';
import { COPY, SOLVED_TOGETHER, pick } from '../content/copy';
import { useLive } from '../data/live';
import { SETTING, boardDone, boardDoneKey, boardLabel, boardNoteKey, boardPuzzle, boardSize, boardTitle, finishedGrid, type BoardDoc, type Puzzle } from '../data/model';
import { collect, onScreen, settleBoard } from '../data/settle';
import { later, rowsHolder, smoothBoard, useBoard, usePeople } from '../data/store';
import { clueTotal, countTraced, isSolved } from '../logic/clues';
import { GAME_ID } from '../logic/constants';
import { boardPicture } from '../ui/gallery';
import { pawPicture } from '../render/palette';
import { Blank, Frame, Outro } from '../ui/Frame';
import { askSmooth, seatColors } from './TogetherScreen';

export function BoardScreen({ id }: { id: string }) {
  const nav = useNav();
  const { board, loading } = useBoard(id);
  if (!board) {
    if (loading) return <Blank />;
    return (
      <Screen title="Sketch Together">
        <EmptyState icon="🌊" title={COPY.smoothedOver} action={<Button onClick={() => nav.go('/together', { replace: true })}>Back to our sketches</Button>} />
      </Screen>
    );
  }
  const puzzle = boardPuzzle(board.data);
  if (!puzzle) {
    return (
      <Screen title="Sketch Together">
        <EmptyState
          icon="🌊" title={COPY.washedAway}
          action={<Button onClick={() => { smoothBoard(id); nav.go('/together', { replace: true }); }}>Smooth it over</Button>}
        />
      </Screen>
    );
  }
  return <Shared key={id} id={id} board={board.data} puzzle={puzzle} />;
}

function Shared({ id, board, puzzle }: { id: string; board: BoardDoc; puzzle: Puzzle }) {
  const nav = useNav();
  const people = usePeople();
  const { online } = useConnection();
  const [comfort] = useComfort(GAME_ID);
  const [showPaws, setShowPaws] = useMySetting<boolean>(SETTING.showPaws, true);
  const [paused, setPaused] = useState(false);
  const [tinted, setTinted] = useState(false);
  const [grants, setGrants] = useState<RewardGrant[]>([]);
  const mine = rowsHolder(board, people.seat);
  const split = board.mode === 'split';
  const axes = useMemo(() => (split ? [mine === 'rows' ? 'row' as const : 'col' as const] : ['row' as const, 'col' as const]), [split, mine]);
  const grid = useSharedGrid(id, board, puzzle, people.seat, axes);
  const done = boardDone(board);
  const finished = useMemo(() => (done ? finishedGrid(board, puzzle.mask) : null), [done, board, puzzle]);
  const cells = finished?.states ?? grid.cells;
  const owners = finished?.owners ?? grid.owners;
  const solved = done || isSolved(grid.cells, puzzle.clues);
  const live = useLive(id, true);
  const seats = useMemo(() => seatColors(people), [people]);

  // Its own screen settles a board, so the rewards can be shown here.
  useEffect(() => {
    onScreen.add(id);
    return () => { onScreen.delete(id); };
  }, [id]);
  const settling = useRef<Promise<RewardGrant[] | null> | null>(null);
  const here = useRef(live.partnerHere);
  useEffect(() => { here.current = live.partnerHere; });
  useEffect(() => {
    if (!solved || done || !online || settling.current) return;
    const job = settleBoard(people, id, here.current);
    settling.current = job;
    // A board that was not quite solved after all may be tried again.
    later(job.then((got) => { if (!got) settling.current = null; }, (error: unknown) => { settling.current = null; throw error; }));
  }, [solved, done, online, people, id, grid.cells]);
  // Whichever phone closed it, both of us get our own share here.
  const collected = useRef(false);
  useEffect(() => {
    if (!done || collected.current) return;
    collected.current = true;
    const mine = settling.current?.catch(() => null) ?? Promise.resolve(null);
    later(mine.then((got) => got ?? collect('coop.win', id)).then(setGrants));
  }, [done, id]);

  // Two strokes can cross on the way: solved here for a moment, and then not quite.
  const wasSolved = useRef(solved);
  useEffect(() => {
    if (wasSolved.current && !solved) toast(COPY.tideMoved, { icon: '🌊', key: 'ss-moved' });
    wasSolved.current = solved;
  }, [solved]);

  useEffect(() => {
    if (board.startedBy !== people.me.id) later(notify.clear(boardNoteKey(id)));
  }, [id, board.startedBy, people.me.id]);
  useEffect(() => { if (done) later(notify.clear(boardDoneKey(id))); }, [done, id]);

  const colours = useMemo(() => boardPicture(board, puzzle.mask), [board, puzzle]);
  const picture = useMemo(() => (tinted ? pawPicture(colours, owners, seats) : colours), [tinted, colours, owners, seats]);
  const shown = useMemo(() => ({ ...grid, cells }), [grid, cells]);
  const label = boardLabel(board);
  return (
    <Frame saved
      title={`${split ? 'Half the Clues' : 'Our sketch'} · ${label}`} count={`${countTraced(cells)} of ${clueTotal(puzzle.clues)} grains · ${boardSize(board)}`}
      paused={paused} onPausedChange={setPaused} onQuit={nav.back}
      settings={(
        <>
          <Switch label="Show who traced what" value={showPaws} onChange={(v) => void setShowPaws(v)} />
          {!solved && (
            <Button
              variant="ghost" block
              onClick={() => void askSmooth({ id }).then((yes) => { if (yes) nav.go('/together', { replace: true }); })}
            >
              Smooth it over
            </Button>
          )}
        </>
      )}
    >
      <SketchTable
        puzzle={puzzle} grid={shown} comfort={comfort} paused={paused} solved={solved} still={false} picture={picture}
        showAxis={split && !solved ? mine : 'both'}
        shared={{ owners, seats, showPaws, live, partnerColor: people.partner?.color ?? seats[1] }}
        banner={(
          <div className="flex flex-none items-center justify-center gap-2 px-4 pb-1 pt-1">
            {split && <p className="min-w-0 text-center text-sm font-bold" data-testid="ss-split">{COPY.splitBanner(mine === 'rows' ? 'rows' : 'columns', people.partnerName)}</p>}
            <AvatarPair size={26} presence />
            {live.partnerHere && <Chip size="sm" tone="good">{COPY.partnerHere(people.partnerName)}</Chip>}
          </div>
        )}
        outro={(
          <Outro
            line={pick(SOLVED_TOGETHER, id)} title={boardTitle(board)} grants={grants}
            actions={(
              <>
                <Button block size="lg" onClick={() => nav.go('/together', { replace: true })}>Another together</Button>
                <Button block variant="secondary" onClick={() => nav.go('/gallery', { replace: true })}>Gallery</Button>
              </>
            )}
          >
            <Stack gap={2} align="center">
              <AvatarPair size={48} moods={['excited', 'excited']} />
              <Chip selected={tinted} onClick={() => setTinted((v) => !v)} icon="🐾">See our paw prints</Chip>
            </Stack>
          </Outro>
        )}
      />
    </Frame>
  );
}
