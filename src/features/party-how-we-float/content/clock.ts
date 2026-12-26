import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('clock');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0003', rev: 1, slug: 'clock',
  blurb: 'Alarms, first words and the last light off. When each of you is at your brightest, and what happens at the edges of the day.',
  lines: [
    line('peak', 'Best early', 'Best late', [
      'You both shine before lunch. By evening the good ideas have already had a walk.',
      'You two keep middle hours: not up with the birds, not up with the owls, and rather pleased about it.',
      'Your day gets going when others are packing up. Midnight snacks are a shared language.',
      '{low} is at full speed while {high} is still loading, and by evening it swaps round. Late morning is good common ground.',
      '{low} hands over the day and {high} takes the night shift. Between you somebody bright is nearly always on deck.',
    ]),
    line('dawn', 'Quiet starts', 'Chatty starts', [
      'You both start the day softly. A nod and a warm mug say plenty.',
      'A few words, a bit of quiet, a few more words. You two ease into the day at a friendly pace.',
      'You both wake up mid-sentence. Breakfast is where the news comes out.',
      '{high} has a story ready and {low} has a mug ready. The story keeps well for ten minutes.',
      '{high} wakes up talking and {low} wakes up slowly. A note by the kettle says good morning at just the right volume.',
    ]),
    line('dusk', 'Slow wind-down', 'Lights out and gone', [
      'You both like a long, drifting end to the day. Some of the best talks start after "right, bed".',
      'Some nights you two drift, some nights you drop. The day decides.',
      'When it is time, it is time. You both go out like a lamp.',
      '{low} likes the slow drift and {high} is gone mid-word. Good things are best said early in the evening.',
      '{high} is asleep before the end of the question and {low} is just getting to the good bit. The rest keeps until breakfast.',
    ]),
  ],
  questions: [
    pick(1, 'The alarm goes off. What is it, to you?', 'The alarm', 'What would a kinder alarm sound like?', [
      ['A personal insult', { peak: 90, dawn: 10 }], ['A starting pistol', { peak: 10, dawn: 75 }],
      ['A suggestion', { peak: 75, dawn: 30 }], ["Late. I've been up an hour.", { peak: 5, dawn: 90 }]]),
    slide(2, 'Someone starts a real conversation at 7 a.m.', 'A real talk at seven', 'What is a good first thing to hear in the morning?', 'Lovely, go on', 'Not a word till ten', 'dawn', true),
    toss(3, 'A tricky thing needs a clear head.', 'Tricky things', 'When did you last have a really good idea?', ['Before breakfast', { peak: 10 }], ['After dinner', { peak: 90 }]),
    rank(4, 'Which three belong in the last hour of the day?', 'The last hour of the day', 'What would you add to that hour?', [
      ['A long, pointless chat', { dusk: 10 }], ['One more episode', { dusk: 25, peak: 85 }], ['Teeth, pillow, gone', { dusk: 95 }],
      ['Music and low lights', { dusk: 10 }], ['Being asleep already', { dusk: 90, peak: 10 }], ['A snack that nobody mentions', { peak: 90 }]]),
    pick(5, 'Breakfast, ideally, is…', 'Breakfast', 'Describe the best breakfast you have ever had.', [
      ['A round-table discussion', { dawn: 90 }], ['Me and the toast, in silence', { dawn: 5 }],
      ['Somewhere near lunch', { peak: 90 }], ['Finished before the birds', { peak: 10 }]]),
    toss(6, 'The best conversations seem to happen…', 'When the best talks happen', 'What is one you still remember?',
      ['Over the first cup of the day', { peak: 10, dawn: 90, dusk: 80 }], ['In the dark, lights off', { peak: 90, dawn: 20, dusk: 10 }]),
    slide(7, 'How long from first yawn to fast asleep?', 'From yawn to asleep', 'What do you think about just before you drop off?', 'A lovely long drift', 'Under a minute', 'dusk'),
    pick(8, "It's 11 p.m. Someone suggests pancakes.", 'Late-night pancakes', 'What goes on top?', [
      ['The flour is already out', { peak: 95, dusk: 15 }], ["I'm asleep. This is a dream.", { peak: 10, dusk: 95 }],
      ['Yes, and we talk till they are gone', { peak: 75, dusk: 10 }], ['Save me one for 6 a.m.', { peak: 5, dusk: 80 }]]),
    toss(9, 'Last words of the day.', 'Last words of the day', 'What would you like to hear last thing?', ['"Oh, one more thing…"', { dusk: 10 }], ['"Ni…"', { dusk: 90 }]),
  ],
  openers: openers({
    calm: ['One clock, two otters', 'Your days start, peak and fade at about the same time. Handy for breakfast.'],
    blend: ['Same day, different corners', 'You share some hours and trade others, so the day gets looked after at both ends.'],
    stretch: ['Two clocks on one wall', 'You each keep your own time, and the overlap in the middle is all yours.'],
    poles: ['A sunrise and a night light', 'One opens the day and one closes it. Very little happens without an otter awake to see it.'],
  }),
  tries: tries('clock', [
    ["Spend one hour this week at the other one's best time of day, with a snack to suit the hour.", 'peak'],
    ['Leave a good-morning note or message that needs no reply until noon.', 'dawn'],
    ['Try a "last call" twenty minutes before the first yawn, for anything that would like saying today.', 'dusk'],
    ["Send each other a photo of the sky at the hour you like best.", 'any'],
    ['Invent a breakfast for dinner, or a dinner for breakfast, and give it a grand name.', 'any'],
    ['Each describe a perfect day in five clock times.', 'any'],
  ]),
};
