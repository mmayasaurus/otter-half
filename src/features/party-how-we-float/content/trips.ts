import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('trips');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0002', rev: 1, slug: 'trips',
  blurb: 'Bags, beds and whether anyone looked at a map. How the two of you travel, from the first list to the last breakfast.',
  lines: [
    line('plan', 'Loose plan', 'Full plan', [
      'You both travel with plenty of blank space. The best bits tend to be the ones nobody looked up.',
      'You two like a sketch, not a timetable: a couple of fixed points and room to wander between them.',
      "You both enjoy knowing what's next. Half the fun starts weeks before, with a list.",
      '{high} likes the day pencilled in and {low} likes room to wander. One booked thing a day tends to suit both.',
      "{high} brings the map and {low} brings the detours. Together that's a trip with a spine and a few surprises.",
    ]),
    line('tempo', 'Slow days', 'Packed days', [
      'Slow days for both of you. One good thing, a long sit, maybe the same café again.',
      'You both like a day with a middle gear: something to see, then somewhere to stop.',
      'You two run on "one more stop". Pack snacks.',
      '{high} has energy for one more stop while {low} is eyeing a bench. Splitting an afternoon can be a treat for both.',
      "{high} collects places and {low} collects long sits. Swap stories at dinner and you've had two trips in one.",
    ]),
    line('nest', 'Rough and ready', 'Comfy base', [
      "Wobbly table, thin walls, great story. You're both easy about where you land.",
      'A little rough is fine, a little comfort is better. You two meet in the middle.',
      'A good bed makes the trip for both of you. No need to pretend otherwise.',
      '{high} sleeps better with a few comforts and {low} hardly notices. A good pillow goes a long way.',
      '{low} would sleep under a tree and {high} would like a door on it. One rough night, one lovely one?',
    ]),
  ],
  questions: [
    pick(1, "Day one, bags down. What's first?", 'The first hour away', 'What do you want to see out of the window when you arrive?', [
      ['Straight out the door', { tempo: 90 }], ['Nap, then see', { tempo: 10 }],
      ['Find the best snack', { plan: 20, tempo: 45 }], ['Check the list', { plan: 90, tempo: 65 }]]),
    slide(2, 'How much is booked before you leave?', 'Booking ahead', 'What was the best thing you never planned?', 'Just the way there', 'Nearly every day', 'plan'),
    toss(3, 'An extra hour in the morning.', 'An extra morning hour', 'What does a perfect holiday morning smell like?', ['More sleep', { tempo: 15 }], ['More places', { tempo: 85 }]),
    rank(4, 'Which three earn their space in the bag?', 'Space in the bag', 'What do you always pack and never use?', [
      ['Your own pillow', { nest: 95 }], ['A printed plan', { plan: 95 }], ['Good walking shoes', { tempo: 90 }],
      ['A book for doing nothing', { tempo: 15 }], ['A tiny tent, just in case', { nest: 5 }], ['Empty space for finds', { plan: 15 }]]),
    pick(5, "The place you're staying has a wobbly everything.", 'Wobbly places to stay', "What's the strangest place you've slept and loved?", [
      ['Part of the charm', { nest: 10 }], ['Fine for one night', { nest: 45 }],
      ['Quietly looking elsewhere', { nest: 90 }], ['Already fixing the table', { nest: 30 }]]),
    slide(6, 'A perfect day away has…', 'A perfect day away', 'If only one thing fits in the day, what is it?', 'One good thing', 'Six good things', 'tempo'),
    toss(7, 'Dinner tonight.', 'Finding dinner', 'Which meal away do you still think about?', ['Booked last week', { plan: 85 }], ['Following our noses', { plan: 15 }]),
    pick(8, 'It rains all day.', 'A rained-out day', 'Best rainy day you can remember?', [
      ['Perfect, an indoors day', { tempo: 10, nest: 80 }], ['Out in it anyway', { tempo: 85, nest: 15 }],
      ['Plan B, already saved', { plan: 95 }], ["See what's open", { plan: 20 }]]),
    slide(9, 'Sleeping somewhere very basic.', 'Very basic beds', 'What one comfort would you never leave behind?', 'Sounds fun', 'Only with a proper bed', 'nest'),
    pick(10, 'A stranger recommends a detour.', 'Detours', 'Which detour was worth it?', [
      ['Turn round now', { plan: 5, tempo: 75 }], ['Yes, after the next stop', { plan: 65 }],
      ['Saved for next time', { plan: 90 }], ["Only if there's cake", { tempo: 35 }]]),
    rank(11, 'What makes a trip feel like yours?', 'What makes a trip', 'Which trip felt most like you, and why?', [
      ['An unplanned find', { plan: 5 }], ['Seeing the big sight', { plan: 85, tempo: 80 }], ['One long slow meal', { tempo: 10 }],
      ['A gorgeous bed', { nest: 95 }], ['A story about it all going sideways', { nest: 10 }], ['The same café twice', { tempo: 20 }]]),
    toss(12, 'Last morning.', 'The last morning', 'What do you do so that leaving is easier?', ['One more sight', { tempo: 85 }], ['A long goodbye breakfast', { tempo: 15 }]),
  ],
  openers: openers({
    calm: ['Same tide, same bag', 'You two travel in much the same way, so the packing chat is short.'],
    blend: ['One map, some scribbles', 'You meet easily in places, and bring something different in others.'],
    stretch: ['Two ways down the river', "You each have your own travelling rhythm, and there's room on the raft for both."],
    poles: ['A map and a kite', 'One end holds steady and the other catches the wind. That makes for good stories.'],
  }),
  tries: tries('trips', [
    ['Plan a two-hour outing with one booked thing and one blank hour.', 'plan'],
    ['Take a walk where one of you picks the stops and the other picks the benches.', 'tempo'],
    ['Build the comfiest possible camp on the floor for one film. Apart? Send a photo of yours.', 'nest'],
    ["Each name one place you'd go back to, and one thing you'd eat there.", 'any'],
    ['Pick a street neither of you knows and look at it on a map together.', 'any'],
    ['Write the first line of the next packing list.', 'any'],
  ]),
};
