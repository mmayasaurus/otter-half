// checkin-close: 6 prompts, one per line (writing rules: docs/specs/us/us-prompt-kit.md section 6.3).
import { pack } from './_author';
import { meta } from './packs';

export default pack(meta('checkin-close'), [
  ['cc-001', 1, 'text', "Name one thing you're looking forward to doing together soon.", { ask: ['Shall we pick a day?', 'What are we bringing?'], closer: true }],
  ['cc-002', 1, 'finish', 'Before we go, one good thing about you is…', { ask: ['May I write that down?', 'Since when?'], closer: true }],
  ['cc-003', 1, 'emoji', 'How do you feel after this chat, in emoji?', { ask: ['Which one is the main one?', 'Different from when we began?'], closer: true }],
  ['cc-004', 1, 'pick-one', 'How shall we end this?', { options: ['A hug, or a wave across the distance', 'A snack', 'A very silly dance', 'A quiet minute'], closer: true, guess: true }],
  ['cc-005', 1, 'this-or-that', 'High five or slow bow?', { options: ['High five', 'Slow bow'], closer: true, guess: true }],
  ['cc-006', 1, 'text', 'Pick a title for the week we just had.', { ask: ['Who plays us in the film?', 'Is there a sequel?'], closer: true }],
]);
