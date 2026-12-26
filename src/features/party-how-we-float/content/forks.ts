import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('forks');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0008', rev: 1, slug: 'forks',
  blurb: 'Twenty ice creams, one queue. How each of you gets from "hmm" to "that one", for kettles and for bigger things.',
  lines: [
    line('speed', 'Sleep on it', 'Decide now', [
      'You both let a choice settle overnight. Morning tends to have an opinion.',
      'You two are quick with the small ones and slow with the big ones. That covers most of life.',
      'You both choose and move on. Think of all the time you have saved for snacks.',
      '{high} is ready and {low} is nearly ready. Picking a time to decide takes the hurry out of it.',
      '{high} keeps things moving and {low} keeps the good options alive a day longer. Small choices for one, big ones for both.',
    ]),
    line('compass', 'Gut feeling', 'Lists and facts', [
      'You both steer by feel. It either sings or it does not.',
      'A bit of reading, then a bit of feeling. You two check the map and then look out of the window.',
      'You both like the facts lined up in a row. There may well be a table.',
      '{high} would read one more review and {low} already has a feeling. Three facts and one hunch is a tidy recipe.',
      '{low} knows and {high} knows why. When the feeling and the list agree, you can be very sure of it.',
    ]),
    line('aloud', 'Think it through alone', 'Think out loud', [
      'You both think quietly and arrive with something finished. There is a lot going on behind those faces.',
      'You two mull a while, then talk a while. Ideas get a bath and an airing.',
      'You both find out what you think by saying it. Neighbours may be well informed.',
      '{high} thinks by talking and {low} talks after thinking. "Just airing it" is a handy thing to say first.',
      '{high} shares every draft and {low} shares the final copy. Both end up at the same table with an answer.',
    ]),
  ],
  questions: [
    pick(1, 'Twenty ice creams. The queue is watching.', 'Choosing an ice cream', 'What is your flavour, and has it ever let you down?', [
      ['The first one I saw', { speed: 95, compass: 10 }], ['Could I try six, please?', { speed: 20, compass: 80 }],
      ['What are you having?', { aloud: 90 }], ['I decided on the bus', { speed: 40, compass: 70, aloud: 10 }]]),
    toss(2, 'Two good menus.', 'Two good menus', 'What was your luckiest guess at dinner?', ['The one that smells right', { compass: 10 }], ['Read all the reviews', { compass: 90 }]),
    slide(3, 'A big choice is coming. First move?', 'The first move on a big choice', 'What helps you hear yourself think?', 'Go quiet for a bit', 'Ring someone at once', 'aloud'),
    rank(4, 'Which three help you choose?', 'What helps with choosing', 'Which one would have helped you last month?', [
      ["A night's sleep", { speed: 10 }], ['A deadline in one hour', { speed: 90 }], ['A list with two columns', { compass: 95 }],
      ['A feeling in the stomach', { compass: 5 }], ['A long walk on my own', { aloud: 10 }], ['Someone who asks "and then?"', { aloud: 90 }]]),
    pick(5, 'The shop has one left, in the wrong colour.', 'The last one, wrong colour', 'What did you nearly not buy and now love?', [
      ["Mine. I'll love it by Friday.", { speed: 90, compass: 15 }], ['Home first, to measure everything', { speed: 15, compass: 90 }],
      ['Photo to three people', { aloud: 90 }], ["I'll know in the morning", { speed: 5, aloud: 20 }]]),
    slide(6, 'How long does a decision live in your pocket?', 'Pocketed decisions', 'What is in your pocket right now?', 'Weeks, quite happily', 'It never reaches it', 'speed'),
    toss(7, 'Your best choices were mostly the ones that…', 'The best choices', 'Which choice are you quietly proud of?', ['Simply felt right', { compass: 10 }], ['You had looked into', { compass: 90 }]),
    pick(8, "Something's on your mind at dinner.", "Something on one's mind", 'How would you like to be asked about it?', [
      ["You'll hear when it's finished", { aloud: 5 }], ["You'll hear it all, in draft", { aloud: 95 }],
      ['A vote, with pudding', { aloud: 80, speed: 65 }], ['I may just sleep on it', { aloud: 25, speed: 10 }]]),
    slide(9, 'Buying a kettle.', 'Buying a kettle', 'What small thing did you research far too much?', 'That one looks friendly', 'I have made a chart', 'compass'),
    toss(10, 'Heads or tails?', 'Heads or tails', 'What would you let a coin decide?', ['Heads. Done.', { speed: 90 }], ['Best of three, while I think', { speed: 10 }]),
  ],
  openers: openers({
    calm: ['Two heads, one hunch', 'You two reach an answer by much the same road, and usually at the same time.'],
    blend: ['A hunch with footnotes', 'You decide alike in places and check each other nicely in others.'],
    stretch: ['Two roads to yes', 'You each have your own way of choosing. Taking both roads now and then is worth the trip.'],
    poles: ['A compass and a spreadsheet', 'One points and one plots. Big choices are well looked after between you.'],
  }),
  tries: tries('forks', [
    ['Hand one small choice to the quicker one and one medium choice to the slower one. No take-backs.', 'speed'],
    ['Choose a film or a dinner with exactly three facts and one hunch.', 'compass'],
    ['Try the phrase "I am only airing this" once this week, then see what comes back.', 'aloud'],
    ['Let a coin decide something harmless tonight, and notice what you were hoping for.', 'any'],
    ['Each name a choice the other one made well this year.', 'any'],
    ['Make a two-column list for something completely silly. Present the findings.', 'any'],
  ]),
};
