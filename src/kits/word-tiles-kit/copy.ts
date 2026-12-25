// Every sentence the kit owns.
import { cellName } from './rules';
import type { BotLevelInfo, MoveFailure, ScoredMove } from './types';

export const REASON_COPY: Readonly<Record<MoveFailure, string>> = Object.freeze({
  'game-over': 'This game has washed ashore. Start a new one?',
  malformed: 'Something slipped. Pick the tiles up and try again.',
  'cell-taken': "There's already a tile on that plank.",
  'not-in-rack': "That tile isn't on your rack any more.",
  'not-in-line': 'Tiles go in one straight line, across or down.',
  gap: "There's a gap in the middle. Close it up.",
  'too-short': "One tile on its own isn't a word yet.",
  'must-cover-mooring': 'The first word has to cross the mooring in the middle.',
  'not-connected': "New tiles need to touch a word that's already on the raft.",
  'bag-too-small': 'Fewer than seven tiles left in the bag, so no more swaps.',
  'unknown-word': 'Not in our dictionary.',
});

export const BOT_LEVELS: readonly BotLevelInfo[] = Object.freeze([
  { level: 1, id: 'paddler', name: 'Paddler', blurb: 'Plays small, friendly words. Good company.' },
  { level: 2, id: 'diver', name: 'Diver', blurb: 'Knows the everyday words and uses the board.' },
  { level: 3, id: 'navigator', name: 'Navigator', blurb: 'Reads every current. Bring your best.' },
]);

/** A predicate to put after a name: 'played TIDE across from row 6, column 3 for 12'. */
export function describeMove(entry: ScoredMove): string {
  const { move } = entry;
  if (move.kind === 'pass') return 'passed';
  if (move.kind === 'swap') return `swapped ${move.letters.length} ${move.letters.length === 1 ? 'tile' : 'tiles'}`;
  const main = entry.words[0]!;
  const direction = main.cells[1]! - main.cells[0]! === 1 ? 'across' : 'down';
  return `played ${main.word.toUpperCase()} ${direction} from ${cellName(main.cells[0]!)} for ${entry.score}`;
}
