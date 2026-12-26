import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('dares');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0007', rev: 1, slug: 'dares',
  blurb: 'Strange menus, cold water and front seats. How much new, how fast and how wild feels like fun to each of you.',
  lines: [
    line('new', 'Old favourites', 'Something new', [
      'You both know what you like, and it likes you back. The usual, twice, please.',
      'You two keep the favourites and add one new thing at a time. A good way to grow a menu.',
      'You both lean over the edge of the map. The usual can wait.',
      '{high} wants to know what is round the corner and {low} knows a lovely place right here. Order one of each and share.',
      '{high} finds the new places and {low} turns the good ones into traditions. Neither works half as well alone.',
    ]),
    line('leap', 'Ease in', 'Jump in', [
      'You both test the water first. Nobody has ever regretted knowing how deep it is.',
      'A quick look, then in you go. You two take a very reasonable run-up.',
      'You both jump and ask questions on the way down.',
      '{high} is in already and {low} is wading at a dignified pace. The water is just as wet for both.',
      '{high} makes the splash and {low} checks for rocks. That is quite a good expedition team.',
    ]),
    line('spice', 'Gentle thrills', 'Big thrills', [
      'A rowing boat and a mild breeze: excitement enough for both of you.',
      'You two like a small flutter in the stomach, followed by lunch.',
      'You both want the front seat. Somebody else can hold the hats.',
      '{high} wants a bit more loop in it and {low} is happy with the view. A good lookout point feeds both.',
      '{high} comes down grinning and {low} has the photo and the hot chips. A great day out for two, on two different rides.',
    ]),
  ],
  questions: [
    pick(1, 'The menu has a dish nobody can pronounce.', 'Dishes nobody can pronounce', 'What is the boldest thing you ever ordered?', [
      ['That one, please. Twice.', { new: 95, leap: 90 }], ["I'll have what I always have", { new: 5 }],
      ['Ask three questions, then maybe', { new: 60, leap: 15 }], ["You order it, I'll steal a forkful", { new: 40, leap: 35 }]]),
    slide(2, 'First dip in cold water.', 'The first cold dip', 'Where is the best water you have ever been in?', 'One toe at a time', 'Running and shouting', 'leap'),
    toss(3, 'Music for the journey.', 'Music for a journey', 'Which song takes you straight back somewhere?', ['The album we know by heart', { new: 10 }], ['Something neither of us has heard', { new: 90 }]),
    rank(4, 'Which three sound like a good afternoon?', 'A good afternoon', 'Which of these would you do this week?', [
      ['The same bench, the same view', { new: 10 }], ['A street without a map', { new: 90 }], ['Something with a safety briefing', { spice: 95 }],
      ['A boat going very slowly', { spice: 10 }], ['Learning the steps, then dancing', { leap: 10 }], ['Dancing first, steps later', { leap: 90 }]]),
    pick(5, 'How much fright is the fun amount?', 'The fun amount of fright', 'What scared you once and makes you laugh now?', [
      ['A spooky film, lights on', { spice: 10, leap: 20 }], ['A rope bridge, held tightly', { spice: 50 }],
      ['Upside down, screaming happily', { spice: 95, leap: 85 }], ['A quiz with a loud buzzer', { spice: 20 }]]),
    slide(6, 'You find something you love.', 'Finding something to love', 'What could you happily do every week for a year?', 'Again, for ever, please', "Lovely! What's next?", 'new'),
    toss(7, 'Being brave usually looks like…', 'What brave looks like', 'When were you braver than anyone noticed?', ['Taking my time, and still going', { leap: 10, spice: 30 }], ['Going, and working it out later', { leap: 90, spice: 75 }]),
    pick(8, 'Someone hands you a costume and a stage.', 'A costume and a stage', 'What would your costume be?', [
      ['Where are the lights?', { leap: 95, spice: 90 }], ['A week and a script, please', { leap: 10, spice: 35 }],
      ['Very happy in the front row', { spice: 10, leap: 20 }], ['Only if there is a tail', { leap: 65, spice: 55 }]]),
    slide(9, 'A ride with height, speed and a loop.', 'Rides with loops', 'What do you shout on the way down?', "I'll hold the coats", 'Front seat, arms up', 'spice'),
    toss(10, "Next week's treat.", "Next week's treat", 'So, when are we going?', ['The usual, in the usual spot', { new: 10 }], ['Close your eyes, point at a map', { new: 90 }]),
  ],
  openers: openers({
    calm: ['Same boat, same waves', 'You two like about the same amount of adventure, so nobody is left holding the coats.'],
    blend: ['A favourite with a twist', 'You want the same sort of fun in places and your own flavour of it in others.'],
    stretch: ['Two sizes of splash', 'You each have your own idea of a thrill, and most good days have room for two.'],
    poles: ['An anchor and a sail', 'One keeps the good spot and one catches the wind. Boats are rather fond of having both.'],
  }),
  tries: tries('dares', [
    ['Go back to an old favourite and order, watch or play the one thing there you have never tried.', 'new'],
    ['Try something small this week: one of you picks what, the other picks how slowly.', 'leap'],
    ['Find a spot with a bit of height and a good place to sit. One looks over the edge, one unpacks the snacks.', 'spice'],
    ['Each write down three tiny dares that take under five minutes. Swap lists.', 'any'],
    ['Pick a food neither of you has ever tasted and find out what it is.', 'any'],
    ['Tell the story of the bravest small thing you did this year.', 'any'],
  ]),
};
