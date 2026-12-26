import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('coins');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0011', rev: 1, slug: 'coins',
  blurb: 'No sums, no amounts. Only how money feels to each of you, as if it were weather: what you like to do with sunshine, and how often you want the forecast.',
  lines: [
    line('pace', 'Tuck it away', 'Enjoy it now', [
      'You both like a little put by. A full jar is its own kind of treat.',
      'Some for later, some for now. You two share an easy sort of balance.',
      'You both think good things are for enjoying, and preferably while they are warm.',
      '{low} likes to see the jar fill and {high} likes to see it used. One jar for later and one for fun keeps both happy.',
      "{high} spots today's sunshine and {low} keeps something for the rain. A pair with both is ready for most weather.",
    ]),
    line('zoom', 'Big picture', 'Every detail', [
      'You both like to know it is broadly fine. The small print can stay small.',
      'You two check in now and then, close enough to see and far enough to relax.',
      'You both like to know where every button went. It is oddly soothing.',
      '{high} knows the details and {low} knows the direction. A short summary with one nice picture serves both.',
      '{high} looks at the raindrops and {low} looks at the sky. Put together, that is a proper forecast.',
    ]),
    line('chat', 'Talk now and then', 'Talk often', [
      'You both prefer the rare, proper chat to a steady trickle. Bring cake, settle down, get it done.',
      'You two talk about it when it comes up, which seems to be about the right amount.',
      'Little and often for both of you. It never gets a chance to feel like a big talk.',
      '{high} likes a quick word most weeks and {low} likes to save it up. A regular date with a snack makes it easy.',
      '{high} would like the daily forecast and {low} the seasonal one. A short monthly report, with biscuits, is a friendly middle.',
    ]),
  ],
  questions: [
    pick(1, "A little extra lands. What's the weather?", 'A little extra', 'What was the best small treat you ever bought?', [
      ['Straight to a treat', { pace: 95, zoom: 20 }], ['Tucked away, feeling smug', { pace: 5 }],
      ['Half and half', { pace: 50 }], ["I'd like to look at it for a while", { pace: 25, zoom: 80 }]]),
    slide(2, 'How closely do you keep track?', 'Keeping track', 'What would make keeping track more fun?', 'Roughly, from a distance', 'Down to the last button', 'zoom'),
    toss(3, 'Talking about money goes best…', 'Talking about money', 'What makes that kind of talk feel easy?', ['Little and often', { chat: 90 }], ['Now and then, with cake', { chat: 10 }]),
    rank(4, 'Which three feel good?', 'What feels good about money', 'Which of these did you learn, and which were you born with?', [
      ['A jar slowly filling up', { pace: 10 }], ['Saying yes to something lovely', { pace: 90 }], ['A neat list of what went where', { zoom: 90 }],
      ['Knowing it is broadly fine', { zoom: 10 }], ['A quick catch-up about plans', { chat: 90 }], ['A long while without discussing it', { chat: 10 }]]),
    pick(5, 'What would you most like money to give you?', 'What money is for', 'What does "enough" look like to you?', [
      ['Room to breathe', { pace: 10 }], ['Good memories', { pace: 90 }],
      ['Few surprises', { zoom: 90, pace: 25 }], ['Not having to think about it', { zoom: 10 }]]),
    slide(6, 'A small money question pops up at breakfast.', 'Small money questions', 'When is a good moment to bring one up?', 'Save it for a proper sit', 'Talk about it there', 'chat'),
    toss(7, 'A stall with a thing you like.', 'A thing on a stall', 'What did you once go back for?', ['Once round the market first', { pace: 15, zoom: 80 }], ['That one. It is singing to me.', { pace: 90, zoom: 20 }]),
    pick(8, 'If it came with a forecast, how often would you like it?', 'The money forecast', 'What is the outlook for the weekend?', [
      ['Every morning, with a chart', { chat: 95, zoom: 90 }], ['Only if there is a storm', { chat: 5, zoom: 15 }],
      ['Weekends will do', { chat: 60, zoom: 40 }], ['Just tell me: ice cream or not?', { chat: 25, zoom: 10 }]]),
  ],
  openers: openers({
    calm: ['One sky, two hats', 'You two like about the same weather, so plans tend to be short and cheerful.'],
    blend: ['Sun with a light breeze', 'You feel alike about some of it and see the rest from your own window.'],
    stretch: ['Two windows, one sky', 'You each look at it from your own side, and both views are worth having.'],
    poles: ['A sunhat and an umbrella', 'One dresses for sunshine and one packs for rain. Between you, a day out is well covered.'],
  }),
  tries: tries('coins', [
    ['Start two small jars, real or pretend: one for later and one for something silly.', 'pace'],
    ['Each draw how money feels this month as a weather map. No numbers allowed.', 'zoom'],
    ['Pick a pleasant moment and a snack for a ten-minute chat about one plan. Stop when the snack is gone.', 'chat'],
    ['Each name a treat that costs nothing and is still a treat.', 'any'],
    ['Dream up what you would do with one free, already-paid-for afternoon.', 'any'],
    ['Tell each other the first thing you ever saved up for.', 'any'],
  ]),
};
