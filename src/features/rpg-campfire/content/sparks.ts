// Sparks: small, light questions for two. Each can be answered in one sentence, near or far, on any kind of day.
import type { PromptDef } from '../types';

const p = (id: string, form: PromptDef['form'], text: string, more: Pick<PromptDef, 'options' | 'stems'> = {}): PromptDef => ({ id: `sp-${id}`, depth: 'sparks', form, text, ...more });
const either = (id: string, text: string, a: string, b: string): PromptDef => p(id, 'either-or', text, { options: [a, b] });
const legend = (id: string, text: string, a: string, b: string): PromptDef => p(id, 'co-written', text, { stems: [a, b] });

export const SPARKS: readonly PromptDef[] = [
  p('unnoticed', 'open', 'What did you enjoy today that nobody else would have noticed?'),
  p('pockets', 'open', 'What is the most useful thing within reach of you right now? And the least?'),
  p('theme-tune', 'open', 'If today had a theme tune, which instrument would be far too loud?'),
  p('good-word', 'open', 'Which word do you enjoy saying more often than you need it?'),
  p('small-boat', 'open', 'Which ordinary object near you would make the best small boat?'),
  p('once-believed', 'open', 'What did you believe when you were small that you would still quite like to be true?'),
  p('tiny-rule', 'open', 'You may add one tiny rule to the world, starting tomorrow. What is it?'),

  either('midnight-sunrise', 'Breakfast at midnight, or dinner at sunrise?', 'Midnight breakfast', 'Sunrise dinner'),
  either('library-slide', 'A raft with a library, or a raft with a slide?', 'Library', 'Slide'),
  either('weather-scissors', 'Always know what the weather will do, or always know where the scissors are?', 'The weather', 'The scissors'),
  either('door-chair', 'A door that hums when you come in, or a chair that pays you compliments?', 'Humming door', 'Polite chair'),
  either('letter-call', 'A letter every Monday, or a long call every Sunday?', 'Monday letter', 'Sunday call'),
  either('pocket-mug', 'A pocket that is always warm, or a mug that is always half full?', 'Warm pocket', 'Half-full mug'),
  either('gull-cat', 'Speak fluent seagull, or understand every cat perfectly?', 'Speak seagull', 'Understand cats'),

  p('small-sound', 'guess', 'Which small sound do you like most? Then guess theirs.'),
  p('all-soup', 'guess', 'Every dish on the menu is soup. Which one are you having? Then guess theirs.'),
  p('month', 'guess', 'Which month feels most like you? Then guess theirs.'),
  p('porridge-flood', 'guess', 'A very slow flood of porridge is coming. Which object do you move first? Then guess theirs.'),
  p('dull-job-song', 'guess', 'Which song gets you through a dull job? Then guess theirs.'),
  p('trusting-animal', 'guess', 'Which animal would trust you on sight? Then guess theirs.'),
  p('snack-blind', 'guess', 'Which snack would you know with your eyes closed? Then guess theirs.'),

  p('silly-serious', 'remember-when', 'What is the silliest thing the two of you have ever taken seriously?'),
  p('first-laugh', 'remember-when', 'What is the earliest thing you two laughed about that you can still remember?'),
  p('sideways-meal', 'remember-when', 'Which meal, together or at two ends of a call, went sideways and turned out fine?'),
  p('private-name', 'remember-when', 'Which name for a thing or a person would only the two of you understand?'),
  p('last-lost', 'remember-when', 'When did you two last get lost, on a map or in a conversation?'),
  p('outside-frame', 'remember-when', 'Which picture of you two has the best story just outside the frame?'),
  p('grand-plan', 'remember-when', 'What did you two once plan in great detail and then happily never do?'),

  p('round-thing', 'dare', 'Describe the nearest round thing to them as if it were priceless.'),
  p('three-words', 'dare', 'Send them the first three words in your head, in order, with no explanation.'),
  p('room-weather', 'dare', 'Give them the weather report for the room you are in.'),
  p('proud-lighthouse', 'dare', 'Introduce yourself to them as if you were a very proud lighthouse.'),
  p('sock-poem', 'dare', 'Write them the shortest possible poem about your socks, or the lack of them.'),
  p('snack-review', 'dare', 'Review the last thing you ate as if it had been a night at the theater.'),
  p('punctuation-art', 'dare', 'Draw them something using only punctuation. Let them work out what it is.'),

  p('odd-cloud', 'naming', 'The odd-shaped cloud over camp needs a name.'),
  p('crab-form', 'naming', 'A small crab has joined you. It is holding a form with one empty box: Name.'),
  p('tonights-fire', 'naming', 'Tonight\'s fire is doing its very best. What is it called?'),
  p('raft-squeak', 'naming', 'The raft has a squeak. It has been with you long enough to deserve a name.'),
  p('new-biscuit', 'naming', 'You two have invented a biscuit. It came out a peculiar shape. Name it.'),
  p('sitting-wind', 'naming', 'There is a wind that only blows when somebody has just sat down. Name it.'),

  legend('teapot', 'Once there was a teapot who refused to pour.', 'One night, though,', 'Which is why, even now,'),
  legend('lighthouse-holiday', 'The lighthouse took a week off.', 'It packed only', 'It came home early, because'),
  legend('two-gloves', 'Two gloves got lost in two different towns.', 'The left one found work as', 'They met again when'),
  legend('moon-dinner', 'The moon sent back its dinner.', 'The cook looked at the plate and', 'Ever since, the menu has said'),
  legend('sea-door', 'There was a door at the bottom of the sea, open just a crack.', 'On the other side was', 'Nobody has closed it, because'),
  legend('snail-race', 'A snail entered a race by mistake.', 'Halfway round, it', 'The prize, it turned out, was'),
  legend('thirteen', 'The town clock decided to strike thirteen.', 'At that, everybody', 'And the extra hour is still used for'),

  p('one-thing-shop', 'dream', 'You two run a tiny shop that sells exactly one thing. What is it?'),
  p('one-building', 'dream', 'You two are given an island with room for one small building. What do you build?'),
  p('small-museum', 'dream', 'The two of you open a museum about something ordinary. What is in the best room?'),
  p('talking-machine', 'dream', 'You both wake up able to talk to one kind of machine. Which kind, and what does it want?'),
  p('own-carriage', 'dream', 'A whole train carriage, just for you two, going nowhere in particular. What is on board?'),
  p('any-window', 'dream', 'You may put one window in any wall, with any view on earth or off it. What do you see?'),

  p('their-hello', 'appreciation', 'Name one good thing about how they say hello.'),
  p('their-funny', 'appreciation', 'What do they find funny that you are glad somebody finds funny?'),
  p('beats-instructions', 'appreciation', 'What do they do better than the instructions?'),
  p('favorite-face', 'appreciation', 'Which of their faces is your favorite one to cause?'),
  p('better-said', 'appreciation', 'Which word or phrase sounds better when it comes from them?'),
  p('small-statue', 'appreciation', 'Somebody has made a very small statue of them. Which good habit is it caught in?'),
];
