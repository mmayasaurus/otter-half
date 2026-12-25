// checkin-warmth: 14 prompts, one per line (writing rules: docs/specs/us/us-prompt-kit.md section 6.3).
import { pack } from './_author';
import { meta } from './packs';

export default pack(meta('checkin-warmth'), [
  ['cw-001', 1, 'text', 'One thing {partner} did this week that made your week easier.', { ask: ['When did you notice it?', 'Did you say so at the time?'], closer: true }],
  ['cw-002', 1, 'text', 'A moment this week when you were glad to be on the same team.', { ask: ['What was happening?', 'What did we each do?'], closer: true }],
  ['cw-003', 1, 'text', 'Something about {partner} that made you smile in the last few days.', { ask: ['What exactly was it?', 'Did you let on?'], closer: true }],
  ['cw-004', 2, 'text', 'What did {partner} handle well this week, even if it looked small?', { ask: ['What did it take?', 'What did you admire in it?'], closer: true }],
  ['cw-005', 1, 'finish', 'This week, thank you for…', { ask: ['Why that one?', 'What did it change for you?'], closer: true }],
  ['cw-006', 2, 'text', 'When did you feel looked after by {partner} this week?', { ask: ['What made it land?', 'More of that, please?'] }],
  ['cw-007', 1, 'text', "What's the nicest ordinary moment you shared this week, together or by message?", { ask: ['Who started it?', 'Could we have another?'], closer: true }],
  ['cw-008', 2, 'finish', 'Something you put up with this week that I noticed was…', { ask: ['How did you get through it?', 'What helped?'], closer: true }],
  ['cw-009', 1, 'pick-one', 'Which kind of thank-you would {partner} enjoy most right now?', { options: ['Words, plain and warm', 'Something tasty', 'A job taken off the list', 'Half an hour of nothing'], lintOk: ['job'], closer: true, guess: true }],
  ['cw-010', 2, 'text', 'What did {partner} care about this week that made you like them even more?', { ask: ['How could you tell?', 'What do you love about it?'] }],
  ['cw-011', 1, 'emoji', "This week's best moment with {partner}, in emoji.", { ask: ['What was happening?', 'Whose idea was it?'], closer: true }],
  ['cw-012', 2, 'text', "A quality of {partner}'s that you leaned on this week.", { ask: ['When did you need it?', 'Have you said so before?'], closer: true }],
  ['cw-013', 1, 'finish', 'You made me laugh this week when…', { ask: ['Was it on purpose?', 'Can you do it again?'], closer: true }],
  ['cw-014', 2, 'finish', 'Something you did for someone else this week that made me proud was…', { ask: ['Who was it for?', 'Did they notice?'] }],
]);
