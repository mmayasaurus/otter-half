// checkin-week: 12 prompts, one per line (writing rules: docs/specs/us/us-prompt-kit.md section 6.3).
import { pack } from './_author';
import { meta } from './packs';

export default pack(meta('checkin-week'), [
  ['ck-001', 2, 'text', "What's the busiest patch of your week ahead, and what would help there?", { ask: ['Which day should I keep clear?', 'What can wait?'] }],
  ['ck-002', 1, 'text', "What's one thing already in the calendar that you're looking forward to?", { ask: ['Can I help it go well?', "What's the best part?"] }],
  ['ck-003', 2, 'pick-many', 'What would you like to make room for this week? Up to three.', { options: ['Sleep', 'Time for the two of us', 'Friends', 'Moving about', 'Something creative', 'Doing very little'], ask: ['Which one first?', 'Which day suits it?'] }],
  ['ck-004', 1, 'slider', 'How full does the coming week look from here?', { slider: ['wide open', 'standing room only'], guess: true }],
  ['ck-005', 2, 'text', 'Is there anything this week that needs both of us, or needs deciding together?', { ask: ['By when?', 'Who takes the first step?'] }],
  ['ck-006', 1, 'pick-one', "Which small job would you happily take off {partner}'s hands this week?", { options: ['Something with food', 'Something with a phone call', 'An errand', 'Something boring on a screen', 'Something else'], ask: ['When would suit?', 'Anything I should know?'], lintOk: ['job'] }],
  ['ck-007', 2, 'text', "What might trip us up this week, and what's our plan if it does?", { ask: ['How will we spot it?', 'Who says it first?'] }],
  ['ck-008', 1, 'text', "When this week could we have half an hour that's only ours?", { ask: ['What shall we do with it?', 'Who protects it?'] }],
  ['ck-009', 2, 'text', "What's one thing you'd be relieved to have finished by next weekend?", { ask: ["What's the first ten minutes?", 'Would company help?'] }],
  ['ck-010', 1, 'finish', "The evening I'd most like to keep free this week is…", { ask: ['Free for what?', 'Shall I write it down?'] }],
  ['ck-011', 2, 'pick-one', 'If the week gets heavy, what should we drop first?', { options: ['Cooking anything clever', 'Social plans', 'Extra errands', 'Anything we said yes to by accident'], ask: ["How will we know it's time?", 'Who makes the call?'] }],
  ['ck-012', 1, 'text', 'Is there a birthday, bill, visit or bin day we should both have in our heads?', { ask: ["Who's got it?", 'Is it written down?'] }],
]);
