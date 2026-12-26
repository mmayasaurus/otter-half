import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('cheers');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0004', rev: 1, slug: 'cheers',
  blurb: 'Cake, crowds and people behind the sofa. What a good celebration looks like to each of you, for big days and tiny wins.',
  lines: [
    line('crowd', 'Just a few', 'Everyone welcome', [
      'A handful of the right people is a full house for both of you.',
      'You two like a middling sort of party: enough people for a song, few enough to hear each other.',
      'The more the merrier, say you both. Somebody will find more chairs.',
      '{high} would add a few names to the list and {low} would keep it to one table. A small dinner before the big bash suits both.',
      '{high} hears a full room and beams, {low} finds the good corner of it. Two parties, a big one and a tiny one, is a fine answer.',
    ]),
    line('secret', 'Tell me the plan', 'Surprise me', [
      'You both enjoy looking forward to it, and that works best when you know what it is.',
      'You two like a hint: enough to pick the right shoes, not enough to spoil it.',
      'You both love not knowing. Birthdays must involve a lot of straight faces.',
      '{high} likes a mystery and {low} likes a date and a time. "Keep Saturday free, bring a jumper" does nicely.',
      '{low} gets weeks of happy looking forward, {high} gets one big gasp. Plan one and hide the other, then swap.',
    ]),
    line('fuss', 'Low-key', 'Full fanfare', [
      'A good sandwich and a nod between you, and the thing is properly celebrated.',
      'You two like a bit of sparkle and still being home at a sensible hour.',
      'Banners, candles, a speech: you both think a small win deserves a big noise.',
      '{high} reaches for the balloons and {low} reaches for a quiet toast. Candles sit nicely between the two.',
      "{high} would hire a band and {low} would hum. On {low}'s day keep it small, on {high}'s day bring the drum.",
    ]),
  ],
  questions: [
    pick(1, 'You did something brilliant. How does the news get out?', 'How good news gets out', 'Who do you want to tell first?', [
      ['One quiet text', { crowd: 10, fuss: 10 }], ['Everyone at once', { crowd: 95, fuss: 75 }],
      ['I wait to be asked', { crowd: 25, fuss: 15 }], ["There's already a cake", { fuss: 95 }]]),
    slide(2, 'A whole restaurant starts singing at you.', 'Being sung at', 'What do you do with your face?', 'I am under the table', 'I am conducting', 'fuss'),
    toss(3, 'Your birthday is coming up.', 'Before a birthday', 'What is the best build-up you can remember?', ['Show me the plan', { secret: 10 }], ["Don't tell me a thing", { secret: 90 }]),
    rank(4, 'Which three make it feel like a celebration?', 'What makes a celebration', 'What is missing from that list?', [
      ['A table for four', { crowd: 10 }], ['A room that hums', { crowd: 90 }], ['Far too many balloons', { fuss: 90 }],
      ['One really good sandwich', { fuss: 10 }], ["Not knowing where we're going", { secret: 90 }], ['A date circled for weeks', { secret: 10 }]]),
    pick(5, 'Eleven friends jump out from behind the sofa.', 'Friends behind the sofa', 'Has anyone ever truly surprised you?', [
      ['Best moment of my life', { secret: 95, crowd: 90 }], ['I knew. I saw the shoes.', { secret: 40 }],
      ['Lovely. Warn me next time.', { secret: 5 }], ['Could nine of them hide again?', { crowd: 10 }]]),
    toss(6, 'A small win on an ordinary Wednesday.', 'Small wins', 'What small win deserves a fuss this week?', ['A nod and a nice biscuit', { fuss: 10 }], ['Candles. Speech. Confetti.', { fuss: 90 }]),
    pick(7, 'On a day about you, what matters most?', 'A day all about one person', 'When did you last feel properly celebrated?', [
      ['Being known, by a few people', { crowd: 10, fuss: 20 }], ['Being swept along', { secret: 90 }],
      ['Being cheered by a whole room', { crowd: 95, fuss: 90 }], ['Being happily sure how it goes', { secret: 10 }]]),
    slide(8, 'The guest list, if nobody else had a say.', 'The guest list', 'Who is always on it?', 'Fits on one sofa', 'Needs name badges', 'crowd'),
    toss(9, "Someone else's big day is in your hands.", "Planning someone's big day", 'What was the hardest secret you ever kept?', ['They will suspect nothing', { secret: 90 }], ['They will get a running order', { secret: 10 }]),
    pick(10, "The day after. What's left?", 'The day after', 'What do you keep from a good party?', [
      ['One photo, already on the fridge', { fuss: 15 }], ['Glitter, probably for ever', { fuss: 90 }],
      ['A plan for next year', { secret: 10 }], ['No idea who arranged it all', { secret: 90 }]]),
  ],
  openers: openers({
    calm: ['Same song, same key', 'You two agree on what a good do looks like, so the cake can go in the oven.'],
    blend: ['One cake, two toppings', 'You cheer alike in some ways and have your own flavour in others.'],
    stretch: ['A toast and a trumpet', 'You each have your own idea of a good celebration, which is a fine reason to have more of them.'],
    poles: ['A candle and a firework', 'One glows and one goes off with a bang. Both light up the same evening.'],
  }),
  tries: tries('cheers', [
    ['Celebrate one tiny thing twice this week: once with just you two, once with somebody else invited in.', 'crowd'],
    ['Plan a small treat where one half is announced and the other half stays a secret.', 'secret'],
    ["Mark something small the way the other one would: a quiet toast or an unreasonable fanfare.", 'fuss'],
    ['Declare an official holiday for something nobody else celebrates, and name its traditional snack.', 'any'],
    ['Each name one win from this week that nobody has clapped for yet. Then clap.', 'any'],
    ['Write a two-line speech for the other one and deliver it with great ceremony. A voice note counts.', 'any'],
  ]),
};
