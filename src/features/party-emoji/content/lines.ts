// Barnacle's remarks (spec 6.4): dry, fond, on the side of both. Never about who is better, never guilt.
import { barnacle } from '@/kits/party-play-kit';

export const FIRST_TRY = [
  'One mind, four paws.',
  'Remind me never to play cards against you two.',
  'That was barely a clue and you still walked right in.',
  'I had a whole speech ready about patience. Never mind.',
  'Quick as a herring.',
  'Did you two rehearse this?',
  'Somewhere a crossword just felt nervous.',
  'I blinked and missed the entire game.',
  'You could run a lighthouse on that connection.',
  'No spares, no fuss, no notes.',
  'I would like to see the wiring between you two.',
  'Frankly, that was a little spooky.',
];
export const SOLVED_LATER = [
  'Got there by the scenic route.',
  'A detour with a view.',
  'The first guess was just stretching.',
  'Slow tide, same beach.',
  'All good paths wander a bit.',
  'You circled it like gulls round a sandwich.',
  'I liked the earlier guesses too, for what it is worth.',
  'It took a run-up, and what a landing.',
  'Every odd turn had a nice bench on it.',
  'The long way round has better shells.',
  'Persistence, thy name is otter.',
  'There it is. It was under the last cushion.',
];
export const GOT_AWAY = [
  'In fairness, it made perfect sense to one of you.',
  'Frame it. Discuss it over dinner.',
  'A masterpiece, slightly ahead of its time.',
  'Museums are full of things nobody guessed.',
  'I would have said soup.',
  'The sea keeps a few for itself.',
  'Look at it again now. See? Obvious. Allegedly.',
  'That one belongs on a cave wall.',
  'Ask for the director’s commentary.',
  'The emoji did their best. So did you.',
  'Somebody owes somebody an explanation and possibly a snack.',
  'Archaeologists will argue about this one.',
];
/** `{word}` is the word that is in there. */
export const WARM_MISS = [
  'Not that one, but {word} is in there.',
  'Close by: {word} belongs.',
  'Hold on to {word}.',
  'Keep {word}, rethink the rest.',
  '{word}, yes. The rest, no.',
  'You found {word}. Now for its neighbours.',
  '{word} is part of it.',
  'Warm. {word} stays.',
];
export const COLD_MISS = [
  'Not that one. Squint a little.',
  'Not that one. Try reading it out loud.',
  'A fine phrase, just not this one.',
  'Not that one. What if it is not literal?',
  'Nope. Lovely guess, though.',
  'Not that one. Start from the last emoji.',
  'Not that one. Think of who made it.',
  'Not in there. Count the blanks.',
];
export const DESK = [
  'Emoji are cheap. Yours are rationed.',
  'Say it the way only one person would get it.',
  'The obvious one is taken. Good.',
  'Three can be plenty.',
  'If it makes you snort, send it.',
  'Order matters. Or does it?',
  'A spare is a polite cough, one guess later.',
  'Nobody ever needed a verb.',
  'Less is more. More is also fun.',
  'Think of what they will say, then allow for the opposite.',
];
/** three emoji Barnacle mutters while nothing is waiting */
export const MUTTERS: readonly (readonly [string, string, string])[] = [
  ['🦦', '💤', '☁️'], ['🐌', '👀', '🌊'], ['🦀', '➡️', '🍕'], ['🌙', '🐟', '🤔'], ['⚓', '🥱', '☕'], ['🐙', '🧦', '❓'], ['🦆', '🎸', '✨'],
];
export const BOLD = 'Bold.';

export const LINE_BANKS = { FIRST_TRY, SOLVED_LATER, GOT_AWAY, WARM_MISS, COLD_MISS, DESK };

export function resultLine(e: { id: string; outcome: 'solved' | 'missed' | 'stumped'; glyph: readonly string[]; guesses: readonly unknown[] }): string {
  if (new Set(e.glyph).size === 1) return BOLD;
  const bank = e.outcome !== 'solved' ? GOT_AWAY : e.guesses.length === 1 ? FIRST_TRY : SOLVED_LATER;
  return barnacle.pick(e.id, bank);
}
/** The two halves around the found words, so that the view can set them apart. */
export function missLine(seed: string, warm: readonly string[]): { before: string; word: string; after: string } {
  if (!warm.length) return { before: barnacle.pick(seed, COLD_MISS), word: '', after: '' };
  const [before = '', after = ''] = barnacle.pick(seed, WARM_MISS).split('{word}');
  return { before, word: warm.join(' and '), after };
}
