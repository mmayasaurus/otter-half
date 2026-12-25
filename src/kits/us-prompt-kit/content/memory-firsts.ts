// memory-firsts: 20 prompts, one per line (writing rules: docs/specs/us/us-prompt-kit.md section 6.3).
import { pack } from './_author';
import { meta } from './packs';

export default pack(meta('memory-firsts'), [
  ['mf-001', 2, 'text', 'A tiny detail from the day we met that you somehow still remember.', { ask: ['Why did that stick?', 'What was I wearing?'], echo: true }],
  ['mf-002', 1, 'text', 'The first thing we ever ate together, and how it went.', { ask: ['Who chose it?', 'Would we order it again?'], echo: true }],
  ['mf-003', 2, 'text', 'The first time you thought, oh, I like this one.', { ask: ['Where were we?', 'Did your face give you away?'], echo: true }],
  ['mf-004', 1, 'finish', 'The first message I sent you that I agonised over was…', { ask: ['How many drafts?', 'Did it work?'], echo: true }],
  ['mf-005', 2, 'text', 'The first time we travelled anywhere together, even two stops away.', { ask: ['Who was in charge?', 'What did we learn?'], echo: true }],
  ['mf-006', 1, 'text', 'The first photo of us that you actually like.', { ask: ['What do you see in it?', 'Where was it taken?'] }],
  ['mf-007', 2, 'text', "The first time I saw where you live. What did you hope I'd notice?", { ask: ['Did you clean first?', 'What did I say?'], topics: ['home'], echo: true }],
  ['mf-008', 2, 'text', 'The first friend you told about me, and what you said.', { ask: ['What did they reply?', 'Were they right?'], echo: true }],
  ['mf-009', 1, 'text', 'The first song that became a bit ours.', { ask: ['How did it happen?', 'Shall we play it?'], echo: true }],
  ['mf-010', 2, 'text', 'The first time we had to be patient with each other.', { ask: ['How did it end?', 'What did we figure out?'], echo: true }],
  ['mf-011', 1, 'text', 'The first thing we ever made together: a meal, a mess, a plan.', { ask: ['Did it turn out?', 'Who gave the orders?'] }],
  ['mf-012', 2, 'finish', 'The first time I felt properly comfortable around you was…', { ask: ['What changed?', 'Could I tell?'], echo: true }],
  ['mf-013', 1, 'text', 'The first present either of us gave the other.', { ask: ['How was it wrapped?', 'Where is it now?'], echo: true }],
  ['mf-014', 2, 'text', 'The first time we looked after each other on a bad day.', { ask: ['What helped?', 'What do you remember most?'] }],
  ['mf-015', 1, 'text', 'The first nickname, and whether it survived.', { ask: ['Who came up with it?', 'Is it allowed in public?'], echo: true }],
  ['mf-016', 2, 'text', 'The first time you met someone important to me.', { ask: ['What did you expect?', 'What did you think after?'], echo: true }],
  ['mf-017', 1, 'text', 'The first film, show or gig we saw together.', { ask: ['Did you like it, honestly?', 'What do you remember of it?'] }],
  ['mf-018', 2, 'text', 'The first time we got completely lost, or completely rained on.', { ask: ['Whose fault was it?', 'Was it secretly nice?'], echo: true }],
  ['mf-019', 1, 'finish', 'A first we still have ahead of us is…', { ask: ['What would make it perfect?', 'When, roughly?'] }],
  ['mf-020', 2, 'text', 'The most recent first: something new we did together this year.', { ask: ['Whose idea was it?', 'Would we do it again?'] }],
]);
