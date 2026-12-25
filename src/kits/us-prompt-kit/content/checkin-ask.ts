// checkin-ask: 8 prompts, one per line (writing rules: docs/specs/us/us-prompt-kit.md section 6.3).
import { pack } from './_author';
import { meta } from './packs';

export default pack(meta('checkin-ask'), [
  ['ca-001', 2, 'text', "One small thing you'd love this week. Start with \"I'd love it if…\".", { why: 'A specific, small ask is the easiest kind to say yes to.', ask: ['Which day would be best?', 'What would it change for you?'] }],
  ['ca-002', 2, 'finish', 'It would really help me this week if we could…', { why: 'An ask with a time attached tends to happen.', ask: ["What's the smallest version?", 'When shall we try it?'] }],
  ['ca-003', 2, 'text', "What's a tiny experiment we could try for seven days? Keep it easy to undo.", { why: 'Trying something for a week is gentler than deciding for good.', ask: ['How will we know it worked?', 'When do we start?'] }],
  ['ca-004', 2, 'text', "Something from this week you'd like a second helping of. Ask for it.", { why: 'Repeating what works is an underrated kind of effort.', ask: ['What made it good?', 'Same again, or a twist?'] }],
  ['ca-005', 2, 'finish', "One thing I'd like us to do a little differently this week, and why it matters to me: …", { why: 'Asks land better with a reason beside them.', ask: ['What would it look like done well?', 'What part is mine?'] }],
  ['ca-006', 3, 'text', "What's a need of yours that's been waiting politely? Turn it into one wish for this week.", { why: 'Quiet needs tend to get louder; a small wish now is kinder to both of you.', ask: ['How long has it been waiting?', 'What would a good start be?'] }],
  ['ca-007', 3, 'finish', "When things get tense between us, I'd love it if we could…", { why: "It's easier to choose a new move while everyone is calm.", ask: ['What would the first ten seconds be?', 'How can I remind us kindly?'] }],
  ['ca-008', 3, 'text', 'Where would you like more support from me right now? Name one thing I could do by Sunday.', { why: 'One doable thing tends to beat a general promise to help more.', ask: ['Would you like a reminder, or none?', 'What would it free up?'] }],
]);
