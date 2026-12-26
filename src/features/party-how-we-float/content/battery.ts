import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('battery');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0006', rev: 1, slug: 'battery',
  blurb: 'Coats, kitchens and long goodbyes. How each of you arrives at a gathering, when you leave it, and what the journey home is like.',
  lines: [
    line('warmup', 'Slow to warm up', 'Straight in', [
      'You both like to read the room first. The snack table has never had better company.',
      'You two take a minute, then you are in. A familiar face speeds things along.',
      'You both walk in already talking. Somebody take their coats.',
      '{high} is on first names by the door and {low} gets there by pudding. Arriving together gives both a good start.',
      '{high} opens the doors and {low} finds the one person worth an hour. Between you, everybody has been met, some of them twice.',
    ]),
    line('exit', 'Early goodbye', 'Last to leave', [
      'You both like to leave while it is still lovely. Home by ten, pleased with everything.',
      'Not first out, not last. You two go when the good bit has just ended.',
      'You both stay for the washing up, and the encore, and the story after that.',
      '{low} is ready while {high} is mid-story. A quiet signal and one last song tend to suit both.',
      '{low} leaves on a high note and {high} hears the final one. Two ways home is a perfectly good plan.',
    ]),
    line('after', 'Quiet afterwards', 'Talk it all over', [
      'You both go quiet afterwards, the good kind. It gets talked about in a day or two, if at all.',
      'A few highlights, then some quiet. You two like the short version.',
      'For both of you the best part of the party is discussing the party.',
      '{high} would like the full report and {low} would like the window seat. The highlights tonight, the rest tomorrow.',
      '{high} replays the evening out loud and {low} replays it in silence. Breakfast is a good time to compare editions.',
    ]),
  ],
  questions: [
    pick(1, "The party's winding down. Where are you?", 'When a party winds down', 'What makes you want to stay a bit longer?', [
      ['Coat on since nine', { exit: 5, warmup: 20 }], ['Saying goodbye for an hour', { exit: 70 }],
      ['In the kitchen, deep in it', { exit: 85, warmup: 40 }], ['Choosing the next song', { exit: 95, warmup: 90 }]]),
    slide(2, "You don't know anyone in the room yet.", 'A room of new faces', 'What is a good first thing to say to a stranger?', 'Near the snacks, looking', 'Halfway round already', 'warmup'),
    toss(3, 'On the way home.', 'The way home', 'What do you usually think about on the way back?', ['Quiet, watching the lights', { after: 10 }], ['Who was that, and why the hat?', { after: 90 }]),
    rank(4, 'Which three make a gathering easier?', 'What makes a gathering easy', 'Which one could we bring along next time?', [
      ['One person I already know', { warmup: 10 }], ['A room full of strangers', { warmup: 95 }], ['A clear finishing time', { exit: 10 }],
      ['No finishing time at all', { exit: 90 }], ['Laughing about it afterwards', { after: 90 }], ['A silent journey home', { after: 10 }]]),
    pick(5, "Somebody says: let's all introduce ourselves.", 'Introducing oneself', 'What fun fact do you always fall back on?', [
      ["I'll go first", { warmup: 95 }], ['I appear to have dropped something', { warmup: 5 }],
      ['Fine, after two other people', { warmup: 35 }], ['Could we compare snacks instead?', { warmup: 60 }]]),
    slide(6, 'The best moment to leave.', 'The best moment to leave', 'How do you let someone know you are ready to go?', 'While it is still lovely', 'When the lights come on', 'exit'),
    pick(7, 'After a lot of people, what helps most?', 'After a lot of people', 'How long does it take you to feel like yourself again?', [
      ['An hour of nobody', { after: 5 }], ['Going over the good bits', { after: 90 }],
      ['Someone near, no words', { after: 25 }], ['Ringing a friend to report back', { after: 95 }]]),
    toss(8, "There's a thing tonight. It starts at nine.", 'Things that start at nine', 'What would get you out of the door?', ['Nine? In the evening? With people?', { exit: 10, warmup: 20 }], ['What do I bring?', { exit: 85, warmup: 85 }]),
    slide(9, 'Next morning, the group chat is buzzing.', 'The group chat next morning', 'Which story from a party do you tell most?', "I'll read it by Monday", 'I started it', 'after'),
    toss(10, 'The host asks who would like to sing.', 'Singing at parties', 'What would your song be?', ['Already holding a hairbrush', { warmup: 90, exit: 85 }], ["I'll do the clapping", { warmup: 10, exit: 25 }]),
  ],
  openers: openers({
    calm: ['Coats on together', 'You arrive, stay and wind down in much the same way. Sharing a ride home is easy.'],
    blend: ['One invitation, two coats', 'You go along together for parts of it and take your own route through others.'],
    stretch: ['Two ways round a party', 'You each have your own pace with people, and a room is big enough for both.'],
    poles: ['A lantern and a drum', 'One keeps a quiet glow and one keeps the beat. Any gathering would be glad of the pair.'],
  }),
  tries: tries('battery', [
    ['Before the next gathering, agree on one person to say hello to together. Then you are free.', 'warmup'],
    ['Invent a secret signal for "ready when you are". It has to look ridiculous to be allowed.', 'exit'],
    ['After the next outing, share three highlights in under a minute. Then enjoy the quiet.', 'after'],
    ['Host the smallest party there is: two people, one snack, one song. A call counts.', 'any'],
    ['Each name someone you always come away from feeling lighter.', 'any'],
    ['Make up a grand entrance for the other one, with theme music.', 'any'],
  ]),
};
