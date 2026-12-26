import { fx, move } from '@/kits/rpg-content';
import { always, enc, pull, puzzle, saved, snarl } from '../_kit';

export const moves = [
  { ...move('ch3-mv-flurry', 'Flurry', 'swift', 'hero', [fx.hit(45, 2)], 'Two envelopes. Neither is for you.'), cost: 1 as const },
  move('ch3-mv-gust', 'Gust', 'steady', 'heroes', [fx.hit(70)], 'Blows the way you came.'),
  move('ch3-mv-second', 'Second Delivery', 'slow', 'heroes', [fx.hit(200)], 'Everything comes back at once.'),
];

export const thePull = pull('ch3-pull', 'To the Door', {
  intro: 'One letter, two stairs, and a wind with opinions. One of you holds it back. One of you walks.',
  ends: ['The wind', 'The letter'],
  endCards: ['You hold the wind. Yarrow has brought a kite line and a great deal of confidence.',
    'You walk the letter. Hawser walks next to you and looks at nothing in particular.'],
  besides: ['ch3-yarrow-lanyard', 'postmaster-hawser'],
  steps: [
    { heave: 'First landing. The wind leans on the line and the line holds.',
      puzzles: [puzzle(1, 'The gust is coming up the left stair.', 'Two stairs to the Far Stack. Which?', [
        ['left', 'The left stair', 'Your hat leaves. The letter stays. Yarrow fetches the hat.'],
        ['right', 'The right stair'],
        ['wait', 'Wait here a while', 'Hawser checks a pocket watch. It has been nineteen years. Perhaps not.'],
      ])] },
    { heave: 'Second landing. Hawser straightens a cap that was already straight.',
      puzzles: [puzzle(1, 'It has swung. It is coming down the right stair now.', 'The stairs split again. Which way?', [
        ['left', 'The left stair'],
        ['right', 'The right stair', 'An envelope from the pile overtakes you, going the other way.'],
        ['ladder', 'The ladder between them', 'It is somebody else\'s ladder. You know how that goes.'],
      ])] },
    { heave: 'The air stops. The letter goes through the slot. It makes almost no sound.',
      puzzles: [puzzle(0, 'Hawser, very quietly: "If it could just stop for a moment."',
        'The last steps want quiet air. What do you do with the line?', [
          ['slack', 'Let it all out', 'The wind takes the slack and three hats.'],
          ['still', 'Hold it perfectly still'],
          ['reel', 'Reel it in fast', 'The kite arrives. Nothing else does.'],
        ])] },
  ],
  done: 'The door opens. Briar Capstan reads the envelope, then the Postmaster, then the envelope. "Well. You had better come in."',
  fray: 'Fray takes the kite line in its one loose end and becomes, with great dignity, a kite tail.',
});

export const returnToSender = snarl('ch3-return-to-sender', 'Return to Sender', 'ch3', {
  center: 'center-unposted-letter', art: 'snarl-return-to-sender', payload: 'ch3-mv-second', pull: thePull,
  scale: { tanglePct: 70, hitPct: 80 },
  phases: [
    { below: 100, ai: [saved(1, 'ch3-mv-flurry', 'leastTangled'), always('ch3-mv-gust', 'mostTangled')], firstAt: 2, every: 3, rounds: 2, knots: ['a', 'b'],
      line: 'Envelopes, going round. Every one of them has been here before.' },
    { below: 66, ai: [always('ch3-mv-gust', 'mostTangled')], every: 4, rounds: 3, knots: ['a', 'a', 'b', 'b'],
      line: 'The wind checks each address. It disagrees with all of them.' },
    { below: 33, ai: [saved(1, 'ch3-mv-flurry', 'leastTangled'), always('ch3-mv-gust', 'mostTangled')], every: 3, rounds: 2, knots: ['a', 'b', 'either'],
      line: 'One envelope at the bottom has not moved at all.' },
  ],
  look: 'A slow whirl of envelopes, each with a stamp that says Back.',
  stagger: 'The wind stops to read an address. It takes a while.',
  settle: 'Every envelope lands the right way up. The wind looks at its feet.',
});

export const encounters = [
  enc('ch3-enc-light-airs', 12, ['sulk', 'sulk', 'huff']),
  enc('ch3-enc-returned-mail', 12, ['lone-mitten', 'lone-mitten', 'sulk']),
  enc('ch3-enc-cross-winds', 12, ['cold-snap', 'sulk']),
  enc('ch3-enc-gossip-column', 13, ['hearsay', 'hearsay', 'huff']),
  enc('ch3-enc-held-post', 13, ['hanger-on', 'lone-mitten']),
  enc('ch3-enc-ledge-traffic', 13, ['key-to-nothing', 'key-to-nothing', 'lone-mitten', 'sulk']),
  enc('ch3-enc-two-huffs', 14, ['huff', 'huff', 'cold-snap']),
  enc('ch3-enc-undeliverable', 14, ['key-to-nothing', 'huff', 'sulk']),
  enc('ch3-enc-tantrum', 13, ['tantrum', 'sulk']),
  enc('ch3-enc-umbrella-stand', 13, ['umbrella-in-june', 'key-to-nothing', 'key-to-nothing']),
  enc('ch3-enc-back-room', 14, ['tantrum', 'cold-snap', 'sulk']),
  enc('ch3-enc-return-to-sender', 14, ['sulk'], { snarl: 'ch3-return-to-sender', lootTableId: 'ch3-loot-snarl' }),
];
