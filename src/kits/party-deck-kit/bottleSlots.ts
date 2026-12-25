// The registry of decks that take bottles. The deck ids here are a contract (spec 6.3): a game that accepts
// bottles defines its deck with exactly the id in its row and supplies custom.fromCustom.
import { moduleOf } from './defineDeck';
import type { BottleSlot } from './types';

const slot = (s: Omit<BottleSlot, 'moduleId'>): BottleSlot => ({ ...s, moduleId: moduleOf(s.deckId) });

export const BOTTLE_SLOTS: BottleSlot[] = [
  slot({
    deckId: 'party-rather.dilemmas', label: 'A dilemma', hint: 'Two options, equally tempting or equally awful.',
    placeholder: '', noText: true,
    fields: [
      { key: 'a', label: 'This…', required: true, maxLen: 60 },
      { key: 'b', label: '…or this', required: true, maxLen: 60 },
    ],
  }),
  slot({
    deckId: 'party-know-you.questions', label: 'A question about you',
    hint: "Something you'd love them to guess about you.", placeholder: 'What would I order if nobody was watching?',
    fields: [
      { key: 'o1', label: 'Option 1', required: true, maxLen: 40 },
      { key: 'o2', label: 'Option 2', required: true, maxLen: 40 },
      { key: 'o3', label: 'Option 3', maxLen: 40 },
      { key: 'o4', label: 'Option 4', maxLen: 40 },
    ],
  }),
  slot({
    deckId: 'party-deep-dive.cards', label: 'A conversation card', hint: 'One open question. It can be light.',
    placeholder: "What's a smell that takes you straight home?",
  }),
  slot({
    deckId: 'party-dare-share.shares', label: 'A share', hint: 'A question for them to answer honestly.',
    placeholder: 'What did you nearly tell me this week?',
  }),
  slot({
    deckId: 'party-dare-share.dares', label: 'A dare', hint: 'Kind, doable, and fun to watch.',
    placeholder: 'Narrate making a cup of tea like a sports final.',
  }),
  slot({
    deckId: 'party-confessions.which', label: 'A "which otter" line',
    hint: 'Starts with "Which otter is more likely to…"', placeholder: '…fall asleep first on a long journey?',
  }),
  slot({
    deckId: 'party-confessions.never', label: 'A "never have I" line', hint: 'Something small, daft and true to life.',
    placeholder: '…pretended to recognise someone who waved at me.',
  }),
  slot({
    deckId: 'party-trivia.about-us', label: 'A question about us', hint: 'Only the two of you could know this one.',
    placeholder: 'Where did we shelter from the rain that time?',
    fields: [
      { key: 'answer', label: 'Answer', required: true, maxLen: 40 },
      { key: 'd1', label: 'Decoy 1', required: true, maxLen: 40 },
      { key: 'd2', label: 'Decoy 2', required: true, maxLen: 40 },
      { key: 'd3', label: 'Decoy 3', maxLen: 40 },
    ],
  }),
  slot({
    deckId: 'party-doodle.words', label: 'A word to draw', hint: 'One thing, drawable in a minute.',
    placeholder: 'lighthouse keeper', maxLen: 30,
  }),
  slot({
    deckId: 'party-emoji.phrases', label: 'A phrase for Otterglyphs', hint: 'Something you can spell out in emoji.',
    placeholder: 'breakfast in bed', maxLen: 40,
  }),
  slot({
    deckId: 'party-yarn.openers', label: 'A story opener', hint: 'One sentence that begs for a second.',
    placeholder: 'The ferry had never been late before.',
  }),
  slot({
    deckId: 'party-same-wave.pairs', label: 'A spectrum', hint: 'Two ends of one scale.', placeholder: '', noText: true,
    fields: [
      { key: 'left', label: 'Left end', required: true, maxLen: 30 },
      { key: 'right', label: 'Right end', required: true, maxLen: 30 },
    ],
  }),
  slot({
    deckId: 'party-date-night.challenges', label: 'A tiny challenge',
    hint: 'Something for an evening in, done in ten minutes.',
    placeholder: 'Build the tallest tower you can from things on this table.',
  }),
];

export function bottleSlot(deckId: string): BottleSlot | undefined { return BOTTLE_SLOTS.find((s) => s.deckId === deckId); }
