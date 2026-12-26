// Embers: warmer questions, still small. Nothing here fishes for a complaint or asks anybody to rank anybody.
import type { PromptDef } from '../types';

const p = (id: string, form: PromptDef['form'], text: string, more: Pick<PromptDef, 'options' | 'stems'> = {}): PromptDef => ({ id: `em-${id}`, depth: 'embers', form, text, ...more });
const either = (id: string, text: string, a: string, b: string): PromptDef => p(id, 'either-or', text, { options: [a, b] });
const legend = (id: string, text: string, a: string, b: string): PromptDef => p(id, 'co-written', text, { stems: [a, b] });

export const EMBERS: readonly PromptDef[] = [
  p('looked-after', 'open', 'When did you last feel properly looked after?'),
  p('changed-mind', 'open', 'What have you changed your mind about, for the better?'),
  p('more-room', 'open', 'What takes up more room in your head than it has earned? What has earned more?'),
  p('better-than-thought', 'open', 'What is going better than you thought it would, even slightly?'),
  p('easy-help', 'open', 'What kind of help do you find easy to say yes to?'),
  p('ask-me', 'open', 'What do you wish people asked you about more often?'),
  p('most-myself', 'open', 'Where, or when, have you felt most like yourself lately?'),

  p('little-proud', 'guess', 'What are you a little proud of this month? Then guess theirs.'),
  p('calms-you', 'guess', 'What settles you fastest when everything is a bit much? Then guess theirs.'),
  p('favorite-hour', 'guess', 'Which hour of the day belongs to you? Then guess theirs.'),
  p('looking-forward', 'guess', 'What are you looking forward to, however small? Then guess theirs.'),
  p('thank-you', 'guess', 'What kind of thank-you reaches you best? Then guess theirs.'),
  p('extra-hour', 'guess', 'One extra hour turns up tonight. What is yours for? Then guess theirs.'),
  p('long-day', 'guess', 'What do you want first after a long day? Then guess theirs.'),

  either('company', 'On a hard day: company, or quiet company?', 'Company', 'Quiet company'),
  either('good-news', 'You have good news. Tell it right away, or wait for the right moment?', 'Right away', 'The right moment'),
  either('advice-ear', 'Something is on your mind. Good advice, or a good listener?', 'Good advice', 'A good listener'),
  either('whole-day', 'A free day. Plan all of it, or only how it starts?', 'All of it', 'Only the start'),
  either('wrong-laugh', 'Something is funny at a very serious moment. Hold it in, or let it out?', 'Hold it in', 'Let it out'),
  either('kind-words', 'Which would you like to hear tonight: "I am proud of you," or "Sit down, I have this"?', 'Proud of you', 'Sit down'),
  either('pictures-words', 'You keep one thing from a good day: a picture of it, or something that was said?', 'A picture', 'Something said'),

  p('same-day-again', 'remember-when', 'Which ordinary day together would you happily have again?'),
  p('turned-around', 'remember-when', 'When did something they said turn a whole day around?'),
  p('better-story', 'remember-when', 'What did you two once get through that makes a good story now?'),
  p('shared-phrases', 'remember-when', 'When did you first notice that you had started borrowing each other\'s phrases?'),
  p('small-kindness', 'remember-when', 'Which small kindness between the two of you do you still think about?'),
  p('surprised-us', 'remember-when', 'When did the two of you last surprise yourselves?'),
  p('best-hello', 'remember-when', 'Which hello between you two do you remember best?'),

  p('quietly', 'appreciation', 'What is something they do quietly that you have noticed?'),
  p('makes-easier', 'appreciation', 'What do they make easier, whether they are in the room or a long way off?'),
  p('admired', 'appreciation', 'When did you last admire how they handled something?'),
  p('comfort-habit', 'appreciation', 'Which of their habits has slowly turned into a comfort of yours?'),
  p('caught-caring', 'appreciation', 'What do you care about now because they cared about it first?'),
  p('new-friend', 'appreciation', 'You are telling a new friend about them. What comes first?'),
  p('glad-question', 'appreciation', 'What do they ask you that you are always glad to answer?'),

  p('slow-afternoon', 'dream', 'Picture a perfect slow afternoon for the two of you. What is the first hour like?'),
  p('small-tradition', 'dream', 'A year from now, which small tradition would you like the two of you to have?'),
  p('no-clocks', 'dream', 'You two get a day with no clocks in it. How do you know when it is over?'),
  p('learning', 'dream', 'What would you like to learn, side by side or at two ends of a call?'),
  p('first-chapter', 'dream', 'Somebody writes a book about you two. What happens in the first chapter?'),
  p('show-you', 'dream', 'Which place, real or invented, would you like to show them?'),
  p('ten-minutes', 'dream', 'Ten quiet minutes arrive every day, for both of you at once. What are they for?'),

  p('ten-words', 'dare', 'Tell them one true good thing, out loud or typed, in under ten words.'),
  p('late-thanks', 'dare', 'Thank them for something from long ago, as if it had happened this morning.'),
  p('fan-letter', 'dare', 'Write them the shortest fan letter in the world.'),
  p('small-hand', 'dare', 'Tell them one thing you would like a hand with this week. Tiny counts.'),
  p('exact-compliment', 'dare', 'Pay them a compliment so exact that it could not belong to anybody else.'),
  p('unknown-answer', 'dare', 'Ask them something you do not already know the answer to.'),

  p('kind-of-evening', 'naming', 'Give a name to the kind of evening you like best together.'),
  p('shared-look', 'naming', 'Name the look you two swap when nobody else got the joke.'),
  p('message-arrives', 'naming', 'Name the feeling of seeing that a message is from them.'),
  p('small-country', 'naming', 'You two are now a very small country. What is it called?'),
  p('good-tired', 'naming', 'Name the particular tiredness that comes after a good day.'),
  p('easy-silence', 'naming', 'Name the easy silence, the one that does not want filling.'),

  legend('two-boats', 'Two boats left the same harbor on different tides.', 'The first one had aboard', 'And where they met,'),
  legend('one-lamp', 'There was a lamp that was only ever lit for one person.', 'That evening, the person', 'And the lamp, for its part,'),
  legend('one-notebook', 'Two people kept one notebook between them.', 'The first page said', 'The newest page says'),
  legend('chair-by-water', 'Every night, somebody left a chair by the water.', 'The first to sit in it', 'By morning, the chair'),
  legend('two-inks', 'The old map had one place marked on it, in two different inks.', 'The blue ink said', 'The green ink had added'),
  legend('half-bridges', 'Two neighbors each built half a bridge.', 'On the day the halves met,', 'If you cross it now,'),
];
