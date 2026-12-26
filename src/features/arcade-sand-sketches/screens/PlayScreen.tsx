import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { now, useMe } from '@/core/sdk';
import { Button, EmptyState, Screen, confirmDialog } from '@/core/ui';
import { useComfort, type RewardGrant } from '@/kits/arcade-kit';
import { SketchTable } from '../board/SketchTable';
import { useSoloGrid } from '../board/grids';
import { COPY, SOLVED_SOLO, pick } from '../content/copy';
import { puzzleById, puzzleLabel, type PackPuzzle } from '../content/pack';
import { freshCells, packPuzzle, packStates, unpackStates, type WorkDoc } from '../data/model';
import { settlePack } from '../data/settle';
import { dropWork, later, nextPuzzle, saveWork, useDebouncedSave, usePeople, useSolves, useWork } from '../data/store';
import { clueTotal, countTraced, isSolved } from '../logic/clues';
import { GAME_ID } from '../logic/constants';
import { packPicture } from '../render/palette';
import { Blank, Frame, Outro } from '../ui/Frame';

export function PlayScreen({ puzzleId }: { puzzleId: string }) {
  const nav = useNav();
  const puzzle = puzzleById(puzzleId);
  const work = useWork(puzzle ? `p-${puzzle.id}` : null);
  if (!puzzle) {
    return (
      <Screen title="The Sketchbook">
        <EmptyState icon="🏖️" title="That sketch isn't in the book" action={<Button onClick={() => nav.go('/pack', { replace: true })}>Open the Sketchbook</Button>} />
      </Screen>
    );
  }
  return work.loading ? <Blank /> : <Play puzzle={puzzle} saved={work.doc} />;
}

function Play({ puzzle: source, saved }: { puzzle: PackPuzzle; saved: WorkDoc | undefined }) {
  const nav = useNav();
  const me = useMe();
  const people = usePeople();
  const solves = useSolves();
  const [comfort] = useComfort(GAME_ID);
  const puzzle = packPuzzle(source);
  const key = `p-${source.id}` as const;
  const startedAt = useRef(saved?.startedAt ?? now());
  const { save, flush } = useDebouncedSave<Uint8Array>(useCallback((cells) => {
    if (cells.some(Boolean)) saveWork(me.id, { key, size: source.size, cells: packStates(cells), startedAt: startedAt.current });
    else dropWork(me.id, key);
  }, [me.id, key, source.size]));
  const grid = useSoloGrid(puzzle, useMemo(() => (saved ? unpackStates(saved.cells, source.size) : freshCells(puzzle)), []), save); // eslint-disable-line react-hooks/exhaustive-deps
  const solved = isSolved(grid.cells, puzzle.clues);
  const [paused, setPaused] = useState(false);
  const [grants, setGrants] = useState<RewardGrant[]>([]);
  const settled = useRef(false);

  useEffect(() => {
    if (!solved || settled.current) return;
    settled.current = true;
    save(null);
    later(settlePack(people, source).then(setGrants));
  }, [solved, save, people, source]);
  useEffect(() => { if (paused) flush(); }, [paused, flush]);

  const picture = useMemo(() => packPicture(source), [source]);
  const next = nextPuzzle((id) => solves.has(id) || (solved && id === source.id), source);
  const pageDone = source.page.puzzles.filter((p) => solves.has(p.id) || p.id === source.id).length;
  const smooth = async (): Promise<void> => {
    if (!await confirmDialog({ title: COPY.smoothTitle, body: COPY.smoothBody, confirmLabel: 'Smooth it over' })) return;
    grid.reset(freshCells(puzzle));
    save(null);
    dropWork(me.id, key);
    startedAt.current = now();
    setPaused(false);
  };
  return (
    <Frame saved
      title={`${puzzleLabel(source)} · ${source.size}×${source.size}`} count={`${countTraced(grid.cells)} of ${clueTotal(puzzle.clues)} grains`}
      paused={paused} onPausedChange={setPaused} onQuit={nav.back}
      settings={!solved && <Button variant="ghost" block onClick={() => void smooth()}>Smooth it over</Button>}
    >
      <SketchTable
        puzzle={puzzle} grid={grid} comfort={comfort} paused={paused} solved={solved} still={false} picture={picture}
        outro={(
          <Outro
            line={pick(SOLVED_SOLO, source.id)} title={source.title} detail={`${source.page.title} · ${pageDone} of 12`} grants={grants}
            actions={(
              <>
                {next && <Button block size="lg" onClick={() => nav.go(`/play/${next.id}`, { replace: true })}>Next sketch</Button>}
                <div className="flex gap-2">
                  <Button variant="secondary" className="flex-1" onClick={() => nav.go(`/pack?page=${source.page.id}`, { replace: true })}>Sketchbook</Button>
                  <Button variant="secondary" className="flex-1" onClick={() => nav.go('/gallery', { replace: true })}>Gallery</Button>
                </div>
              </>
            )}
          />
        )}
      />
    </Frame>
  );
}
