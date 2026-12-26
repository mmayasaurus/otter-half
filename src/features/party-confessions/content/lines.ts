// Small banks (spec 6.5): story nudges, make-your-case headlines and the how-it-works sheets.
import type { DeckKey } from '../logic/types';

export const NUDGES: readonly string[] = [
  'When, and would you again?',
  'Where were you, and who saw?',
  'How old were you, and whose idea was it?',
  'Tell it from the start. What happened next?',
  'Who else knows this one?',
  "What's the part you usually leave out?",
  'Would you do it again tomorrow?',
  'What happened in the five minutes after?',
  'Was it planned, or did it just happen?',
  'Has it happened more than once?',
];

export const BOTH_NUDGES: readonly string[] = [
  'Swap stories. Who did it first?',
  'Compare notes: whose version is wilder?',
  'One at a time: when was yours?',
  'Were you ever both there for it?',
  'Trade endings: how did each one turn out?',
  'Whose story is longer? That one goes second.',
];

export const CASE_LINES: readonly string[] = [
  'Make your case.',
  'Exhibit A, please.',
  'Evidence welcome.',
  'Witnesses may be called.',
  'State your grounds.',
  'The floor is open.',
  'Opening statements, please.',
  'The gallery is listening.',
];

export const HOW_IT_WORKS: Record<DeckKey, readonly string[]> = {
  which: [
    'A card asks which of you would do something. Tap you, them, both or neither.',
    'Your tap seals itself after a moment. Tap again before then to change it.',
    'Nobody sees a thing until you have both sealed yours.',
    'Name the same otter and that otter earns the title, for the shelf, for good.',
    'Two different answers? Make your case out loud. Nobody keeps score.',
  ],
  never: [
    'A twist on the confession game you know: a card names something small and daft.',
    'Say whether you have, then guess about the other otter.',
    'Both answers pop together. A guess that misses is a new discovery.',
    'Every “have” comes with one question. Ask it now, or tap “Tell me later”.',
    'Skip whatever you like. A skipped card swims away for both of you.',
  ],
};
