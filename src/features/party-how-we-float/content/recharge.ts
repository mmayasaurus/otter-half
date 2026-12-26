import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('recharge');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0001', rev: 1, slug: 'recharge',
  blurb: 'Naps, walks and closed doors. What fills each of you back up after a long week, and how the two fit in one weekend.',
  lines: [
    line('folk', 'Time alone', 'Time with people', [
      'You both fill up in the quiet. A closed door is never a message, only a recharge.',
      'You two like a bit of both: some company, then some hush, in whichever order the day allows.',
      'People put the wind back in both of you. A full table counts as a rest.',
      "{high} perks up around others and {low} perks up afterwards. An hour each way, then dinner, covers a lot of evenings.",
      '{low} comes back from an hour alone with stories and {high} comes back from a crowd with more. Compare notes over a snack.',
    ]),
    line('motion', 'Staying put', 'Moving about', [
      'The two of you rest like cats: find the warm spot, then stay in it.',
      'A stroll, then a sit. You both like your rest with one small outing in it.',
      'You two unwind on the move. Fresh air does what a sofa promises.',
      '{high} shakes the day off by moving and {low} by sinking into something soft. A short walk to a good bench is both.',
      "{high} rests by going out and {low} rests by not. One brings back pastries, the other has kept the blanket warm.",
    ]),
    line('rest', 'Rest when it comes', 'Rest in the diary', [
      'You both take rest where it turns up. A cancelled plan is practically a holiday.',
      'You two keep one eye on the calendar and one on the sofa. Some rest is booked, some just happens.',
      'You both write rest down, and it gets kept. Future you is always grateful.',
      '{high} saves an evening in advance and {low} spots one as it floats by. Between you, few quiet nights get away.',
      '{high} has a quiet Thursday booked and {low} finds one down the back of the sofa. Two good ways to end up horizontal.',
    ]),
  ],
  questions: [
    pick(1, 'The week has wrung you out like a sponge. First stop?', 'First stop after a long week', 'What does that first half hour look like?', [
      ['The sofa. Please hold my calls.', { folk: 10, motion: 10 }], ["Someone's kitchen table", { folk: 90, motion: 40 }],
      ['A long walk, destination unclear', { motion: 90, rest: 15 }], ['The nap I booked on Tuesday', { rest: 95, motion: 15 }]]),
    toss(2, 'A free evening falls out of the sky.', 'A surprise free evening', 'Who or what would you want near on that evening?', ['Message everyone', { folk: 90 }], ['Tell no one', { folk: 10 }]),
    slide(3, 'After a long day, your legs would like…', 'What tired legs want', 'Where do you feel the day leave you?', 'A horizontal surface', 'A lap of the park', 'motion'),
    rank(4, 'Which three put the most back in the tank?', 'What fills the tank', 'Which of these did you last have too little of?', [
      ['A friend who talks for an hour', { folk: 90 }], ['An hour with the door shut', { folk: 10 }], ['Fresh air at a good pace', { motion: 90 }],
      ['A blanket and no plans', { motion: 10, rest: 20 }], ['A standing weekly ritual', { rest: 90 }], ['Dozing off by accident', { rest: 10 }]]),
    slide(5, 'Rest works best when it is…', 'How rest happens', 'What gets in its way most often?', 'Grabbed as it floats by', 'Booked like a dentist', 'rest'),
    pick(6, 'Last night was loud and lovely. This morning needs…', 'The morning after a loud night', 'What would the perfect quiet breakfast be?', [
      ['A full debrief over breakfast', { folk: 90 }], ['Silence, until whenever', { folk: 5, rest: 20 }],
      ['A swim, a stretch, a wander', { motion: 90 }], ['The empty morning I saved for it', { rest: 90, motion: 15 }]]),
    slide(7, "When you're running low, company feels…", 'Company on a low battery', 'How could someone tell which one you need?', 'Like one more thing', 'Like the cure', 'folk'),
    toss(8, 'Ten minutes free in a busy day.', 'A ten-minute break', 'What did you do with the last ten minutes you had?', ['A sit by the window', { motion: 10 }], ['Three songs and a dance', { motion: 90 }]),
    pick(9, 'Somebody cancels at the last minute.', 'A cancelled plan', 'Which cancelled plan turned out best?', [
      ['A small, secret cheer', { folk: 10 }], ['Straight on to plan B, with people', { folk: 90, motion: 80 }],
      ['A surprise nap. Thank you, universe.', { rest: 10, motion: 10 }], ['Into the diary it goes, as rest', { rest: 90 }]]),
    toss(10, "Next week's quiet night.", "Next week's quiet night", 'What would make it a really good one?', ['Already marked, with a small star', { rest: 90 }], ['It will turn up, they always do', { rest: 10 }]),
  ],
  openers: openers({
    calm: ['Two otters, one nap', 'The same sort of thing fills you both up, so a good weekend is easy to spot.'],
    blend: ['Shared blanket, separate books', 'Some of your resting looks alike and some of it happens in different rooms.'],
    stretch: ['Two ways to fill a tank', 'You each have your own way back to full, and a weekend is long enough for both.'],
    poles: ['A hammock and a kite', 'One winds down where the other winds up. You rarely fight over the same hour of quiet.'],
  }),
  tries: tries('recharge', [
    ['Split one evening down the middle: an hour of company, an hour of quiet, then swap what you did.', 'folk'],
    ['Pick a bench ten minutes away. One of you gets the walk, both of you get the sit.', 'motion'],
    ['Put one quiet hour in the diary this week, and leave another one completely unplanned.', 'rest'],
    ['Each finish the sentence "I know I am rested when…" and see what turns up.', 'any'],
    ['Trade ten minutes: do one small thing so the other can put their feet up. Apart? Trade a voice note.', 'any'],
    ['Name the best nap of your life and defend it.', 'any'],
  ]),
};
