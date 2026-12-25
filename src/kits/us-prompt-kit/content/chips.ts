// The generic ask-more chip library (spec section 6.6). pack() assigns one set to every prompt that has no
// hand-written chips, deterministically by prompt id. Every chip is at most 40 characters.
import { hash32 } from '../seeded';
import type { AnswerForm, Depth } from '../types';

type Band = 'light-text' | 'wade-text' | 'choice' | 'finish' | 'emoji' | 'deep';

export const CHIP_SETS: Record<Band, string[][]> = {
  'light-text': [
    ["What's the story there?", 'Since when?', 'Who else knows this?'],
    ['How did that start?', 'Would you do it again?'],
    ['Tell me more?', "What's the best part?"],
    ["Where were you when it happened?", 'Did it surprise you?'],
    ['Is there a runner-up?', 'What would past you say?'],
  ],
  'wade-text': [
    ['What made you think of that?', 'How did it feel then?', 'What would you do again?'],
    ['Who was there?', 'What do you remember most?'],
    ['Has it changed over time?', 'What does it mean to you now?'],
    ['What part stayed with you?', 'Could we do something like it?'],
    ['When did you first notice?', 'What made it stick?'],
  ],
  choice: [
    ['Why that one?', 'What nearly won?', 'Would you have said the same a year ago?'],
    ['Was it an easy pick?', 'What would change your mind?'],
    ['What did you think I would say?', 'Is there a story behind it?'],
    ['How sure are you?', 'What tipped it?'],
  ],
  finish: [
    ['What made you land on that?', 'Is there a second answer?'],
    ['Since when?', 'Tell me a little more?'],
    ['What would yesterday-you have said?', 'Why that one?'],
  ],
  emoji: [
    ["What's the story behind the second one?", 'Which one says the most?'],
    ['Translate one for me?', 'What nearly made the cut?'],
    ['Which one surprised even you?', 'What would tomorrow look like?'],
  ],
  deep: [
    ['Want ideas, or just an ear?', 'What would help right now?', 'Is there more to it?'],
    ['How long has that been true?', 'What would make it lighter?'],
    ['Is there something I can do?', 'Would you like me to just listen?'],
  ],
};

export function chipBand(form: AnswerForm, depth: Depth): Band {
  if (depth >= 3) return 'deep';
  if (form === 'finish') return 'finish';
  if (form === 'emoji') return 'emoji';
  if (form === 'pick-one' || form === 'pick-many' || form === 'this-or-that' || form === 'slider') return 'choice';
  return depth === 1 ? 'light-text' : 'wade-text';
}

export function genericChips(id: string, form: AnswerForm, depth: Depth): string[] {
  const sets = CHIP_SETS[chipBand(form, depth)];
  return sets[hash32(id) % sets.length]!.slice();
}
