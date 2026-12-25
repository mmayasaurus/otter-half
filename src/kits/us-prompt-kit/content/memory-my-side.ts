// memory-my-side: 20 prompts, one per line (writing rules: docs/specs/us/us-prompt-kit.md section 6.3).
import { pack } from './_author';
import { meta } from './packs';

export default pack(meta('memory-my-side'), [
  ['my-001', 2, 'text', '{memory}: which moment from it would you replay?', { ask: ['From where were you watching?', 'What came just after?'] }],
  ['my-002', 1, 'text', "{memory}: what do you remember that I probably don't?", { ask: ['How sure are you?', 'What else is in there?'] }],
  ['my-003', 1, 'text', '{memory}: what could you hear, smell or taste?', { ask: ['Which one is strongest?', 'Does it still take you there?'] }],
  ['my-004', 2, 'text', "{memory}: what were you thinking that you didn't say?", { ask: ['Why not?', 'Would you say it now?'] }],
  ['my-005', 1, 'emoji', '{memory}, told in three emoji.', { ask: ['Which one is me?', 'Which one is the ending?'] }],
  ['my-006', 2, 'text', '{memory}: what surprised you about it?', { ask: ['What had you expected?', 'Good surprise?'] }],
  ['my-007', 1, 'finish', '{memory}: the funniest part was…', { ask: ['Who saw it?', 'Is it still funny?'] }],
  ['my-008', 2, 'text', '{memory}: what did I do that you noticed?', { ask: ['Did you tell me then?', 'What did you make of it?'] }],
  ['my-009', 1, 'slider', '{memory}: how did it feel at the time?', { slider: ['beautifully calm', 'wonderfully chaotic'], guess: true }],
  ['my-010', 2, 'finish', "{memory}: what I'd want us to remember in ten years is…", { lintOk: ['ten years'], ask: ['Why that part?', 'Where shall we keep it?'], topics: ['future'] }],
  ['my-011', 1, 'text', '{memory}: what was the weather doing, outside and in you?', { ask: ['Did it change?', 'What were you wearing?'] }],
  ['my-012', 2, 'text', '{memory}: what happened just before that made it better?', { ask: ['Was it planned?', 'Who made it happen?'] }],
  ['my-013', 1, 'pick-one', '{memory}: what kind of film scene was it?', { options: ['Warm comedy', 'Quiet drama', 'Slapstick', 'Travel documentary', 'Something nobody would believe'], ask: ['Who plays you?', "What's the title?"], guess: true }],
  ['my-014', 2, 'text', "{memory}: what would you tell someone who wasn't there?", { ask: ['Which bit do you leave out?', 'Who have you told?'] }],
  ['my-015', 1, 'text', '{memory}: give it a title and a one-line review.', { ask: ['How many stars?', 'Is there a sequel?'] }],
  ['my-016', 2, 'text', "{memory}: what are you glad we did, or didn't do?", { ask: ['Was it a close call?', 'Whose idea was it?'] }],
  ['my-017', 1, 'text', '{memory}: what small detail would a photo have missed?', { ask: ['Where was it?', 'Why did it stay with you?'] }],
  ['my-018', 2, 'finish', '{memory}: what it says about us is…', { ask: ['Has that changed?', 'Would our friends agree?'] }],
  ['my-019', 1, 'pick-many', '{memory}: what was in the air? Up to three.', { options: ['Laughing', 'Nerves', 'Good food', 'Tired feet', 'Something new', 'Total comfort', 'A bit of luck'], ask: ['Which came first?', 'Which one stayed?'] }],
  ['my-020', 2, 'text', '{memory}: if we did it again, what would you keep and what would you change?', { ask: ['Where would we begin?', 'Shall we?'] }],
]);
