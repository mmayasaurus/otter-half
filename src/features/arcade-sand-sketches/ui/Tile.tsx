// One place in the Sketchbook: sand until it is uncovered, then its picture.
import { useMemo } from 'react';
import { Avatar, AvatarPair, ProgressRing, cx } from '@/core/ui';
import { puzzleLabel, type PackPuzzle } from '../content/pack';
import { maskOfArt } from '../logic/clues';
import { unpackStates, type WorkDoc } from '../data/model';
import type { People } from '../data/store';
import { Thumb } from '../render/Thumb';
import { packPicture } from '../render/palette';
import { Knot } from './Parcel';

export function workProgress(p: PackPuzzle, work: WorkDoc): number {
  const cells = unpackStates(work.cells, p.size);
  const mask = maskOfArt(p.art);
  let total = 0;
  let traced = 0;
  mask.forEach((v, i) => { total += v; if (v && cells[i] === 1) traced++; });
  return total ? traced / total : 0;
}

export function Tile({ puzzle, people, solved, together, theirs, board, work, onClick }: {
  puzzle: PackPuzzle; people: People; solved: boolean; together: boolean; theirs: boolean; board: boolean; work?: WorkDoc; onClick: () => void;
}) {
  const picture = useMemo(() => (solved ? packPicture(puzzle) : null), [puzzle, solved]);
  const progress = work && !solved ? workProgress(puzzle, work) : null;
  const words = [
    solved ? puzzle.title : null, puzzleLabel(puzzle), `${puzzle.size} by ${puzzle.size}`,
    solved ? (together ? 'uncovered together' : 'uncovered') : progress !== null ? `${Math.round(progress * 100)} percent traced` : 'not started',
    board ? 'on a shared board' : null, theirs && !solved ? `${people.partnerName} has uncovered it` : null,
  ].filter(Boolean).join(', ');
  return (
    <button
      type="button" onClick={onClick} aria-label={words} data-testid={`ss-tile-${puzzle.id}`} data-state={solved ? 'solved' : progress !== null ? 'open' : 'new'}
      className="relative aspect-square rounded-control bg-shell-soft shadow-card transition-transform duration-150 ease-squish active:scale-95"
    >
      {picture ? <Thumb picture={picture} className="w-full rounded-control" /> : (
        <span className="absolute inset-0 flex items-center justify-center rounded-control bg-speckle">
          {progress !== null ? (
            <ProgressRing value={progress} label="Traced" size={52} stroke={5} tone="shell"><span className="font-display text-lg">{puzzle.number}</span></ProgressRing>
          ) : <span className="font-display text-2xl text-shell">{puzzle.number}</span>}
        </span>
      )}
      {together && solved && <span className="absolute -right-1 -top-1"><Knot size={22} /></span>}
      {board && <span className={cx('absolute -bottom-1 -left-1')}><AvatarPair size={20} /></span>}
      {theirs && !solved && !board && people.partner && (
        <span className="absolute -bottom-1 -right-1"><Avatar member={people.partner} size={22} decorative /></span>
      )}
    </button>
  );
}
