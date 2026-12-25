// Test prompts in the prompt kit's shape (the examples of spec section 6.1). Used by unit tests only; the
// real daily packs ship with us-prompt-kit.
import type { Prompt } from '@/kits/us-prompt-kit';

function p(id: string, depth: 1 | 2 | 3, form: Prompt['form'], text: string, extra: Partial<Prompt> = {}): Prompt {
  return {
    id, text, depth, form, topics: [], pack: 'daily-fixture', secs: 30, apartOk: true, sameRoomOk: true,
    askMore: ['Tell me more', 'Since when?'], ...extra,
  };
}

export const FIXTURES: Prompt[] = [
  p('fx-001', 1, 'this-or-that', "Tonight's ideal plan: blanket fort or night walk?", {
    options: ['Blanket fort', 'Night walk'], askMore: ['What goes in the fort?', 'Where would we walk?'], guessable: true }),
  p('fx-002', 1, 'pick-one', 'Which snack would you defend in court?', {
    options: ['Something salty', 'Something sweet', 'Something crunchy', "Whatever you're having"],
    askMore: ['Opening statement, please', 'Since when?'], guessable: true }),
  p('fx-003', 1, 'emoji', 'Your day so far, in up to three emoji.', {
    askMore: ['Tell me about the middle one', 'What happened?'] }),
  p('fx-004', 1, 'text', 'If this week were a film, what would it be called?', {
    askMore: ['Who plays us?', 'How does it end?'] }),
  p('fx-005', 2, 'finish', 'A small thing you did lately that I noticed and never mentioned: ___', {
    askMore: ['When was that?', 'Why did it stick?'] }),
  p('fx-006', 2, 'text', 'What smell takes you straight back somewhere, and where does it take you?', {
    askMore: ['Who was there?', 'When did you last smell it?'], echoable: true }),
  p('fx-007', 2, 'slider', 'Right now, how full is your social battery?', {
    slider: { left: 'Running on fumes', right: 'Fully charged' }, askMore: ['What would top it up?', 'Quiet night, then?'] }),
  p('fx-008', 2, 'pick-one', 'Which would make this weekend feel most like a treat?', {
    options: ['A slow morning', 'A little adventure', 'Good food, no dishes', 'Nothing planned at all'],
    askMore: ['What does that look like?', 'Shall we?'], guessable: true }),
  p('fx-009', 2, 'finish', "A place I'd love us to see someday is ___, because ___", {
    askMore: ['What would we do first?', 'When did that idea start?'], echoable: true }),
  p('fx-010', 3, 'text',
    "Something you've been carrying lately that you'd like me to know about, even if nothing needs fixing.", {
      why: 'Some weeks it helps just to be heard.',
      askMore: ['Would company or space help more?', 'Is there one small thing I can take off your plate?'] }),
];

export const fixture = (id: string): Prompt => {
  const found = FIXTURES.find((x) => x.id === id);
  if (!found) throw new Error(`no fixture ${id}`);
  return found;
};
