import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('nest');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0005', rev: 1, slug: 'nest',
  blurb: 'The chair with the clothes on it, the drawer of cables. How each of you looks after a space, whether you share one or not.',
  lines: [
    line('tidy', 'Lived-in', 'Everything has a home', [
      'You both like a place that looks like somebody was just there. Somebody was.',
      'Mostly tidy, with one honest corner. You two know the one.',
      'You both like to know where the scissors are. They are where they always are.',
      '{high} likes a clear table and {low} likes a table with things going on. One shelf each, no comments, works wonders.',
      '{high} can find anything and {low} can find it interesting. A place that has both is easy to feel at home in.',
    ]),
    line('rhythm', 'Little and often', 'One big go', [
      'A wipe here, a fold there. You both keep the tide out by the spoonful.',
      'Bits and pieces most days, a proper go when it needs one. You two share a sensible sort of rhythm.',
      'You both wait for the mood, then put the music on and do the lot.',
      '{low} does a little each day and {high} saves up for one grand session. Between you, both the crumbs and the cupboards get a turn.',
      '{low} likes ten small minutes and {high} likes one glorious Sunday. Same shine in the end, very different soundtracks.',
    ]),
    line('keep', 'Let it go', "Keep it, it's lovely", [
      'You both travel light. Things come in, get used, get waved off.',
      'You two keep the good stuff and let the rest drift by.',
      'Every object has a story and you both know it by heart. The shelves are full of old friends.',
      '{high} sees a keepsake where {low} sees a space. A small box of treasures holds more than it looks.',
      '{high} is the museum and {low} is the open window. Somewhere in between is one very good shelf.',
    ]),
  ],
  questions: [
    pick(1, "There's a chair with clothes on it. What is that chair?", 'The chair with clothes on it', 'What does your chair hold right now?', [
      ['A wardrobe with better access', { tidy: 10, rhythm: 85 }], ['A phase. Gone by tonight.', { tidy: 75, rhythm: 10 }],
      ['An emergency', { tidy: 95, keep: 15 }], ["Art. It's been there for years.", { tidy: 15, keep: 85 }]]),
    slide(2, 'A drawer full of mystery cables.', 'The cable drawer', 'What is the oldest thing in your drawer of odds and ends?', 'Out, the lot of them', 'We may need them', 'keep'),
    toss(3, 'The kitchen, after a big cook.', 'The kitchen after a big cook', 'What do you like to have on while you wash up?', ['Washed up as I went', { rhythm: 10, tidy: 80 }], ['One heroic session to come', { rhythm: 90, tidy: 20 }]),
    rank(4, 'Three things that are allowed to pile up.', 'Allowed to pile up', 'Which pile are you secretly fond of?', [
      ['Books', { keep: 90 }], ['Clean laundry', { tidy: 20 }], ['Mugs', { tidy: 10 }],
      ['Post', { tidy: 25 }], ['Half-done projects', { keep: 75 }], ['Bags of things to give away', { keep: 10, tidy: 80 }]]),
    slide(5, 'A shelf has got into a state.', 'A shelf in a state', 'What finally gets you started?', 'One thing a day', 'Wait for a free Sunday', 'rhythm'),
    pick(6, 'You find a ticket stub from years ago.', 'An old ticket stub', 'Which tiny thing have you kept the longest?', [
      ['Into the box with the others', { keep: 90, tidy: 70 }], ['A smile, then the bin', { keep: 10 }],
      ["It's a bookmark now", { keep: 75, tidy: 20 }], ['A photo of it, then goodbye', { keep: 25, tidy: 80 }]]),
    toss(7, 'A place feels restful when…', 'A restful place', 'Whose home always made you feel at ease?', ['You can see the table', { tidy: 90, keep: 20 }], ['You can see who lives there', { tidy: 15, keep: 85 }]),
    rank(8, 'Which three chores are almost fun?', 'Chores that are almost fun', 'What would make the dull ones better?', [
      ['A two-minute wipe', { rhythm: 10 }], ['Emptying a whole cupboard', { rhythm: 90 }], ['Labelling jars', { tidy: 90 }],
      ['Sorting old photos', { keep: 90 }], ['Dropping off a bag of old things', { keep: 10 }], ['Plumping one cushion and stopping', { tidy: 15, rhythm: 20 }]]),
    pick(9, 'Visitors in ten minutes.', 'Visitors in ten minutes', 'What do you always hide first?', [
      ['Everything into one cupboard', { rhythm: 90, tidy: 40 }], ["It's fine, they know me", { tidy: 10 }],
      ['Already done, as it happens', { tidy: 90, rhythm: 10 }], ['Light a candle, dim the rest', { tidy: 25, rhythm: 70 }]]),
    toss(10, 'The biscuits are gone. The tin is very pretty.', 'A very pretty tin', 'What would you keep in it?', ['That tin is staying', { keep: 90 }], ['Thank you, tin. Goodbye.', { keep: 10 }]),
  ],
  openers: openers({
    calm: ['One sock drawer, spiritually', 'You two look after a space in much the same way. Even the odd corner makes sense to both.'],
    blend: ['Neat shelf, happy chair', 'You see eye to eye on some of it and have your own corners for the rest.'],
    stretch: ['Two kinds of cosy', 'You each make a place feel right in your own way, and a place can hold both.'],
    poles: ['A label maker and a treasure chest', 'One brings order and one brings stories. Good rooms tend to have some of each.'],
  }),
  tries: tries('nest', [
    ['Choose one small surface each and look after it your own way for a week. Then admire both.', 'tidy'],
    ['Do one quick tidy together: ten minutes, two songs, stop when the music stops. A call works too.', 'rhythm'],
    ['Each pick one object you would never part with and tell its story.', 'keep'],
    ['Give one ordinary object at home a name and a job title.', 'any'],
    ['Show each other the corner you like best at home, in person or in a photo.', 'any'],
    ['Find one thing you both forgot you had, and use it this week.', 'any'],
  ]),
};
