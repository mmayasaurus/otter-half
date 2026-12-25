// memory-small-things: 20 prompts, one per line (writing rules: docs/specs/us/us-prompt-kit.md section 6.3).
import { pack } from './_author';
import { meta } from './packs';

export default pack(meta('memory-small-things'), [
  ['ms-001', 1, 'text', 'A small sound that belongs to our life together.', { ask: ['When do you hear it?', 'Would you miss it?'], echo: true }],
  ['ms-002', 2, 'text', "An ordinary evening with me that you'd happily have again.", { ask: ['What made it good?', 'What were we wearing?'], echo: true }],
  ['ms-003', 1, 'text', 'Something in a pocket, drawer or bag that has a bit of us in it.', { ask: ['How did it get there?', 'Will you keep it?'] }],
  ['ms-004', 1, 'text', 'The place we end up without planning to.', { ask: ['What do we do there?', 'Do we have a usual spot?'], echo: true }],
  ['ms-005', 2, 'text', "A phrase one of us said once that we've used ever since.", { ask: ['Who said it first?', 'Would anyone else get it?'], echo: true }],
  ['ms-006', 1, 'text', 'A tiny thing you saw today that would make a good postcard to later-us.', { ask: ['What would you write on it?', 'When should we open it?'], closer: true }],
  ['ms-007', 2, 'finish', 'The smallest moment that made me feel lucky this month was…', { ask: ['Did I notice it too?', 'What was the light like?'], echo: true }],
  ['ms-008', 1, 'text', 'The snack that will one day remind us of this year.', { ask: ['Who discovered it?', 'Are we running low?'], echo: true }],
  ['ms-009', 2, 'text', 'Something we do the same way every time without having agreed on it.', { ask: ['Who started it?', 'What if we swapped?'] }],
  ['ms-010', 1, 'text', "The view from a window we've both looked out of.", { ask: ['What was the weather doing?', 'What were we waiting for?'], echo: true }],
  ['ms-011', 2, 'text', "A walk, ride or journey we've done so often it's become ours.", { ask: ["What's the best bit of it?", 'What has changed along it?'], echo: true }],
  ['ms-012', 1, 'text', "An object of mine you'd recognise with your eyes closed.", { ask: ['By the sound or the feel?', 'What does it say about me?'] }],
  ['ms-013', 2, 'text', 'A time we were bored together and it turned out nice.', { ask: ['Where were we stuck?', 'What did we invent?'] }],
  ['ms-014', 1, 'finish', 'The joke that keeps coming back this year is…', { ask: ['Can you explain it?', 'Is it getting better?'], echo: true }],
  ['ms-015', 2, 'text', 'A small kindness between us that nobody else saw.', { ask: ['What did it mean to you?', 'Did I say thank you?'], echo: true }],
  ['ms-016', 1, 'text', "What's on the table, the floor or the bed in your picture of us right now?", { ask: ['Which bit is me?', 'Would you tidy it?'], lintOk: ['tidy'] }],
  ['ms-017', 2, 'text', 'A smell that will bring this home, or this year, straight back.', { ask: ['Where is it strongest?', "Who's responsible for it?"], topics: ['home'], echo: true }],
  ['ms-018', 1, 'text', 'One good minute from today, exactly as it happened.', { ask: ['What came just before?', 'Who else was there?'], closer: true }],
  ['ms-019', 2, 'text', "A bit of our routine you'd put in a time capsule.", { ask: ['Who will open it?', 'What will they make of it?'] }],
  ['ms-020', 1, 'text', "The thing we're forever looking for, and where it turns up.", { ask: ['How many hours in total?', 'Do we need a hook?'], echo: true }],
]);
