import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('soothe');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0010', rev: 1, slug: 'soothe',
  blurb: 'Burnt toast, late buses, grey afternoons. What helps each of you on an ordinary rough day, so nobody has to guess.',
  lines: [
    line('near', 'Space first', 'Company first', [
      'You both like a little room before the talking starts. A closed door with a light under it is fine.',
      'Near, but not too near. You two are good at sharing a sofa and saying little.',
      'You both want company on a rough day, and quickly. Budge up.',
      '{high} comes closer when a day goes wrong and {low} steps back a moment. "Now or later?" is a kind thing to ask.',
      '{high} wants arms round the day and {low} wants an hour with it first. A hug that waits by the door is good for both.',
    ]),
    line('help', 'Just listen', 'Help me sort it', [
      'You both mostly want to be heard. Nodding is a real skill and you each have it.',
      'Ears first, ideas after. You two like help in that order.',
      'You both feel better once there is a plan. Pass the pen.',
      '{high} likes a next step and {low} likes a good listener. "Ears or ideas?" saves a lot of guessing.',
      '{high} feels lighter with a plan and {low} feels lighter once it has been said. Listen to the end, then offer one idea.',
    ]),
    line('tone', 'Soft and quiet', 'Make me laugh', [
      'You both like a rough day handled gently: low voices, low lights, something warm.',
      'Soft to begin with, silly by the end. You two know how that evening goes.',
      'You both reach for the joke. A good laugh gets a lot of the grit out.',
      '{high} feels better after a laugh and {low} after a bit of hush. Start quiet, and keep the silly voice ready.',
      '{high} wants the funny voice and {low} wants the soft blanket. Under the blanket, in a very quiet funny voice, perhaps.',
    ]),
  ],
  questions: [
    pick(1, 'Everything went slightly wrong, including lunch.', 'Slightly wrong days', 'What was the last small disaster?', [
      ['Tell someone about the lunch', { near: 90, help: 10 }], ['Blanket. Door. Later.', { near: 5, tone: 10 }],
      ["Laugh until it's a good story", { tone: 95, near: 65 }], ['Fix it: a second, better lunch', { help: 90 }]]),
    slide(2, 'On a grumpy day, people are best…', 'People on a grumpy day', 'How can someone tell you are having one?', 'In another room, kindly', 'Right here, next to me', 'near'),
    toss(3, 'Someone would like to help.', 'Offers of help', 'What is the most helpful thing anyone ever said to you?', ['Ears, please', { help: 10 }], ['Ideas, please', { help: 90 }]),
    rank(4, 'Which three are the best small rescues?', 'Small rescues', 'Which one could you use this week?', [
      ['A warm drink, no questions', { tone: 10 }], ['A very silly video', { tone: 90 }], ['A little while on my own', { near: 10 }],
      ['A shoulder to lean on', { near: 90 }], ['Hearing "that sounds rotten"', { help: 10 }], ['One small thing, fixed for me', { help: 90 }]]),
    pick(5, "A flat sort of day. What's the kindest first move?", 'The kindest first move', 'What would you like to hear on a day like that?', [
      ['Sit nearby, say little', { near: 80, tone: 10 }], ['Ask what happened', { near: 75 }],
      ['Say something daft', { tone: 95 }], ['Give me an hour', { near: 5 }]]),
    slide(6, 'When something bothers you, a suggestion is…', "Suggestions on a rough day", 'How would you like someone to check first?', 'Best kept for later', 'Welcome straight away', 'help'),
    toss(7, 'A long silence on the sofa.', 'A long silence', 'Which silences do you like best?', ['Let it be quiet', { tone: 10 }], ['Time for the silly voice', { tone: 90 }]),
    pick(8, 'Your face says "one of those days". You hope that…', 'One of those days', 'What does your one-of-those-days face look like?', [
      ['Nobody mentions my face', { near: 10, tone: 20 }], ['I get a hug, then get to tell it', { near: 90, help: 15 }],
      ['Someone takes a chore off my hands', { help: 90 }], ['Someone does an impression of it', { tone: 95, near: 70 }]]),
    slide(9, 'The right soundtrack for a rough evening.', 'Music for a rough evening', 'Which song always does the trick?', 'Rain on a window', 'Songs with silly dances', 'tone'),
  ],
  openers: openers({
    calm: ['One blanket, no questions', 'You two like to be looked after in much the same way. Handy on a grey day.'],
    blend: ['Tea, then a silly voice', 'Some of what helps is the same for both of you, and some is worth asking about.'],
    stretch: ['Two kinds of kindness', 'You each have your own way through a rough day. Knowing both is half the help.'],
    poles: ['A candle and a clown nose', 'What soothes one would puzzle the other, so asking first goes a very long way.'],
  }),
  tries: tries('soothe', [
    ['Agree on a small sign for "come closer" and another for "give me a bit". A cushion will do.', 'near'],
    ['Next grumble, ask "ears or ideas?" before anything else. Then do exactly that.', 'help'],
    ['Make a rough-day kit with one soft thing and one ridiculous thing. Apart? Send a photo of yours.', 'tone'],
    ['Each finish this: "On a rough day, the smallest thing that helps me is…"', 'any'],
    ['Tell each other about a time somebody got it just right.', 'any'],
    ['Do one kind small thing today for the tomorrow version of the other one.', 'any'],
  ]),
};
