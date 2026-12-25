// What to do with one picture of the book, and who reads which clues.
import { useState } from 'react';
import { useNav } from '@/core/nav';
import { usePresence } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Badge, Button, PartnerGate, SegmentedControl, Sheet, Stack, confirmDialog, toast } from '@/core/ui';
import { COPY } from '../content/copy';
import { puzzleLabel, type PackPuzzle } from '../content/pack';
import { SETTING, boardDone, boardId, packPuzzle, type BoardSource } from '../data/model';
import { dropWork, openBoard, useAllWork, useBoards, usePeople, useSolves } from '../data/store';
import { OPEN_BOARDS_MAX } from '../logic/constants';
import { gradeOf, solveGrid, type Grade } from '../logic/solver';

const grades = new Map<string, Grade>();
export function packGrade(p: PackPuzzle): Grade {
  let grade = grades.get(p.id);
  if (!grade) {
    const result = solveGrid(p.size, packPuzzle(p).clues, []);
    grade = gradeOf(result.status === 'solved' ? result.rounds : 9);
    grades.set(p.id, grade);
  }
  return grade;
}

/** Opens or joins a board and goes there; says so when the sand is full. */
export function useOpenBoard(): (source: BoardSource, size: number, mode: 'shared' | 'split', iReadRows?: boolean) => void {
  const people = usePeople();
  const nav = useNav();
  return (source, size, mode, iReadRows) => {
    const opened = openBoard(people, source, size, mode, iReadRows);
    if (opened) nav.go(`/board/${opened.id}`);
    else toast(COPY.fourOpen, { icon: '🏖️', key: 'ss-four' });
  };
}

export function PictureSheet({ puzzle, onClose }: { puzzle: PackPuzzle | null; onClose: () => void }) {
  return (
    <Sheet open={puzzle !== null} onClose={onClose} title={puzzle ? puzzleLabel(puzzle) : 'Sketch'} tone="play">
      {puzzle && <Choices puzzle={puzzle} onClose={onClose} />}
    </Sheet>
  );
}

function Choices({ puzzle, onClose }: { puzzle: PackPuzzle; onClose: () => void }) {
  const nav = useNav();
  const people = usePeople();
  const solves = useSolves();
  const boards = useBoards();
  const work = useAllWork().get(`p-${puzzle.id}`);
  const start = useOpenBoard();
  const [splitting, setSplitting] = useState(false);
  const mine = solves.has(puzzle.id);
  const source: BoardSource = { k: 'pack', id: puzzle.id };
  const find = (mode: 'shared' | 'split') => [...boards.open, ...boards.done].find((b) => b.id === boardId(mode, source));
  const shared = find('shared');
  const split = find('split');
  const full = boards.open.length >= OPEN_BOARDS_MAX;
  const go = (path: string): void => { onClose(); nav.go(path); };

  if (splitting) {
    return <RowsChoice onStart={(iReadRows) => { onClose(); start(source, puzzle.size, 'split', iReadRows); }} onClose={() => setSplitting(false)} />;
  }
  const sketch = async (): Promise<void> => {
    if (mine && work && await confirmDialog({ title: COPY.smoothTitle, body: 'You have a few grains down already. Start over, or keep them?', confirmLabel: 'Start over', cancelLabel: 'Keep them' })) {
      dropWork(people.me.id, `p-${puzzle.id}`);
    }
    go(`/play/${puzzle.id}`);
  };
  return (
    <Stack gap={4}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="shell">{puzzle.size}×{puzzle.size}</Badge>
        <Badge tone="neutral">{packGrade(puzzle)}</Badge>
        {solves.us.has(puzzle.id) && <Badge tone="together">Uncovered together</Badge>}
      </div>
      {mine && <p>You've uncovered <strong>{puzzle.title}</strong>.</p>}
      {solves.theirs.has(puzzle.id) && <p className="text-ink-2">{people.partnerName} has uncovered this one{mine ? ' too' : ''}.</p>}
      <Button block size="lg" onClick={() => void sketch()}>{work && !mine ? 'Keep going' : mine ? 'Smooth and redraw' : 'Sketch it'}</Button>
      <PartnerGate compact title="Two paws needed" body="Shared sketches open up once your partner has joined.">
        <Stack gap={2}>
          {shared && boardDone(shared.data) ? (
            <Button block variant="secondary" onClick={() => go(`/gallery/p-${puzzle.id}`)}>You did this one together</Button>
          ) : (
            <Button block variant="secondary" disabled={!shared && full} onClick={() => { onClose(); start(source, puzzle.size, 'shared'); }}>
              {shared ? 'Back to our sketch' : 'Sketch it together'}
            </Button>
          )}
          {puzzle.size >= 8 && !(split && boardDone(split.data)) && (
            <Button
              block variant="ghost" disabled={!split && full}
              onClick={() => { if (split) { onClose(); start(source, puzzle.size, 'split'); } else setSplitting(true); }}
            >
              {split ? 'Back to Half the Clues' : 'Half the Clues'}
            </Button>
          )}
          {full && !shared && !split && <p className="text-center text-sm text-ink-2">{COPY.fourOpen}</p>}
        </Stack>
      </PartnerGate>
    </Stack>
  );
}

export function RowsChoice({ onStart, onClose }: { onStart: (iReadRows: boolean) => void; onClose: () => void }) {
  const { partnerName } = usePeople();
  const presence = usePresence();
  const [lastRows, setLastRows] = useMySetting<boolean>(SETTING.lastRows, false);
  const [mine, setMine] = useState<'me' | 'them'>(lastRows ? 'them' : 'me');
  return (
    <Stack gap={4}>
      <h3 className="font-display text-xl">Who reads the rows?</h3>
      <SegmentedControl<'me' | 'them'>
        label="Who reads the rows" value={mine} onChange={setMine} options={[{ value: 'me', label: 'I do' }, { value: 'them', label: `${partnerName} does` }]}
      />
      <p className="text-ink-2">
        {presence.online
          ? 'You each see half the clues. Talk it through, or point at a line.'
          : `${partnerName} isn't around right now. Start it and leave the grains you're sure of, or save it for later.`}
      </p>
      <Button block size="lg" onClick={() => { void setLastRows(mine === 'me'); onStart(mine === 'me'); }}>Start it</Button>
      <Button block variant="ghost" onClick={onClose}>Save it for later</Button>
    </Stack>
  );
}
