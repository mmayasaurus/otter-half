// memory-laughs: 20 prompts, one per line (writing rules: docs/specs/us/us-prompt-kit.md section 6.3).
import { pack } from './_author';
import { meta } from './packs';

export default pack(meta('memory-laughs'), [
  ['ml-001', 1, 'text', 'A time we laughed at exactly the wrong moment.', { ask: ['Who cracked first?', 'Who saw us?'], closer: true }],
  ['ml-002', 1, 'text', "The worst thing we've ever cooked, described like a restaurant review.", { ask: ['How many stars?', 'Did we eat it?'], echo: true }],
  ['ml-003', 1, 'text', 'A word one of us said wrong that is now simply the word.', { ask: ['Who said it?', 'Who still corrects it?'], closer: true }],
  ['ml-004', 1, 'text', "The most ridiculous reason we've ever been late.", { ask: ['Did anyone believe us?', 'Whose fault, officially?'], echo: true }],
  ['ml-005', 1, 'text', 'A photo of us that must stay between us.', { ask: ["What's happening in it?", 'Who has the only copy?'] }],
  ['ml-006', 1, 'finish', "The funniest thing you've ever done completely seriously was…", { ask: ['Did you know at the time?', 'Can you do it again?'], echo: true }],
  ['ml-007', 1, 'text', 'A time one of us fell over, off or into something. Everyone was fine.', { ask: ['What did the other one do?', 'Was there an audience?'], closer: true }],
  ['ml-008', 1, 'text', 'An animal we met that had far too much personality.', { ask: ['What was its name?', 'What did it think of us?'], echo: true }],
  ['ml-009', 1, 'text', 'The best impression one of us does.', { ask: ['Who does it best?', 'May we have it now?'] }],
  ['ml-010', 1, 'text', 'A plan that collapsed so thoroughly it became a good story.', { ask: ['At what point did we give up?', 'How do you tell it?'], echo: true }],
  ['ml-011', 1, 'text', 'Something we once argued about that a duck could have settled.', { ask: ['Who won?', 'What would the duck say?'], closer: true }],
  ['ml-012', 1, 'text', "A misheard lyric, sign or announcement we've never recovered from.", { ask: ['What was it meant to be?', 'Do you still sing it?'] }],
  ['ml-013', 1, 'text', "The strangest thing we've ever carried home.", { ask: ['How far did we carry it?', 'Was it worth it?'], echo: true }],
  ['ml-014', 1, 'finish', "The laugh I'd recognise as yours anywhere sounds like…", { ask: ['What sets it off?', 'Do your relatives have it too?'] }],
  ['ml-015', 1, 'text', "A time we got the giggles and couldn't say why.", { ask: ['What time of night was it?', 'Who made it worse?'], closer: true }],
  ['ml-016', 1, 'text', 'Our finest moment of teamwork on something utterly pointless.', { ask: ['How long did it take?', 'Is there a trophy?'], echo: true }],
  ['ml-017', 1, 'text', 'An outfit that seemed a good idea when we left the house.', { ask: ['Is there evidence?', 'Who should have said something?'] }],
  ['ml-018', 1, 'text', "The silliest thing we've ever cheered for.", { ask: ['Did it win?', 'Would you cheer again?'], closer: true }],
  ['ml-019', 1, 'text', 'A time a stranger clearly thought we were very odd.', { ask: ['What did they see?', 'Were they wrong?'], echo: true }],
  ['ml-020', 1, 'text', "A joke of mine that got funnier only because you didn't laugh.", { ask: ['How long was the silence?', 'Do you get it now?'] }],
]);
