// Chapter 8: the Loose Ends of Belowdecks, their untanglings, and The Unsaid. Powers and `scale` are what the gates settled on.
import type { EncounterDef, PullDef } from '@/kits/rpg-engine';
import { fx, move } from '@/kits/rpg-content';
import { ALWAYS, enc, looseEnd, puzzle, rule, saved, snarl, under, wordsOf, type LooseEndRow } from '../_kit';

const { hit, cover, status, delay } = fx;
export const moves = [
  move('ch8-mv-trail-off', 'Trail Off', 'steady', 'heroes', [hit(70)], 'Starts a sentence at both of you, and stops.'),
  move('ch8-mv-never-mind', 'Never Mind', 'swift', 'hero', [hit(40), status('second-guessing', 2)], 'Says never mind. Power is down for a round.'),
  move('ch8-mv-it-can-wait', 'It Can Wait', 'swift', 'hero', [delay()], 'Pushes one move to the next round.'),
  move('ch8-mv-clear-throat', 'Clear Its Throat', 'swift', 'self', [cover(80)], 'Clears its throat. Harder to loosen this round.'),
  move('ch8-mv-change-subject', 'Change the Subject', 'slow', 'heroes', [hit(170)], 'Talks about the weather, at length, to both.'),
  move('ch8-mv-another-thing', 'And Another Thing', 'steady', 'hero', [hit(50), status('in-a-loop', 1)], 'Goes on. That one repeats this move.'),
  move('ch8-mv-snap-shut', 'Snap Shut', 'slow', 'hero', [hit(140)], 'The lid comes down, late and loud.'),
  move('ch8-mv-slosh-over', 'Slosh Over', 'steady', 'heroes', [hit(80)], 'Slops over the rim at both of you.'),
  move('ch8-mv-dig-in-further', 'Dig In Further', 'swift', 'self', [cover(40)], 'Digs in. It has put so much into this already.'),
  move('ch8-mv-all-at-once', 'All At Once', 'swift', 'hero', [hit(110)], 'Does the whole week in one go, at one of you.'),
];

const rows: LooseEndRow[] = [
  { id: 'ch8-le-long-story', name: 'Long Story', family: 'ravels', behavior: 'repeat-lock', tier: 4, archetype: 'knotty', becomes: 'keep-good-length',
    rules: [
      [saved(2), 'mv-tie-in-a-loop', 'threatening', 'Every other round, loops whoever loosened it most.'],
      [under(40), 'mv-pull-tight', 'threatening', 'Near the end, pulls tight on whoever interrupts.'],
      [ALWAYS, 'ch8-mv-another-thing', 'mostTangled', 'And another thing, to whoever looks freshest.'],
    ],
    look: 'A rope that keeps going out of the picture.', settle: 'It reaches the end. It was about a spoon.',
    codex: 'To cut it short was suggested once, and is now a chapter.' },
  { id: 'ch8-le-unclaimed-trunk', name: 'Unclaimed Trunk', family: 'left-behinds', behavior: 'flees-unless-cornered', tier: 4, archetype: 'knotty', becomes: 'keep-claim-ticket', art: 'le-left-behinds-trunk',
    rules: [
      [under(50), 'mv-curl-up', 'self', 'Once half open, shuts itself up. It takes some saving.'],
      [saved(2), 'ch8-mv-snap-shut', 'mostTangled', 'Every other round, snaps shut near the fresher one.'],
      [ALWAYS, 'mv-underfoot', 'mostTangled', 'Gets under the feet of whoever looks freshest.'],
    ],
    look: 'A travel trunk on short legs, very many labels.', settle: 'The lid opens. It only wanted to be asked for.',
    codex: 'Has been to eleven ports, and collected from none of them.' },
  { id: 'ch8-le-sweet-nothing', name: 'Sweet Nothing', family: 'murmurs', behavior: 'mimic', tier: 3, archetype: 'slippery', becomes: 'keep-true-word',
    rules: [
      [saved(2), 'mv-whisper', 'leastTangled', 'Every other round, whispers to the wearier one.'],
      [ALWAYS, 'mv-repeat-it-wrong', 'threatening', 'Says your last move back, slightly wrong.'],
    ],
    look: 'A small round bubble with nothing written in it.', settle: 'It turns out to be quite something.',
    codex: 'Whispered in a doorway, and dropped on the step.' },
  { id: 'ch8-le-teacup', name: 'Storm in a Teacup', family: 'squalls', behavior: 'weather', tier: 3, archetype: 'bruiser', becomes: 'keep-fair-weather',
    params: { weatherId: 'gusts' },
    rules: [
      [saved(1), 'mv-turn-the-weather', 'self', 'Whips up gusts. Swift skills land as Steady.'],
      [saved(2), 'ch8-mv-slosh-over', 'mostTangled', 'Every other round, slops over at both of you.'],
      [ALWAYS, 'mv-pelt', 'mostTangled', 'Pelts both of you, on a small scale.'],
    ],
    look: 'A very small thundercloud sitting in a cup.', settle: 'It settles. There is a spoonful of rain left.',
    codex: 'About something that was said over breakfast. The breakfast was in March.' },
  { id: 'ch8-le-sunk-cost', name: 'Sunk Cost', family: 'clingers', behavior: 'cling', tier: 4, archetype: 'knotty', becomes: 'keep-sturdy-patch',
    rules: [
      [saved(1), 'mv-latch-on', 'mostTangled', 'Takes hold of the fresher one.'],
      [saved(2), 'ch8-mv-dig-in-further', 'self', 'While it holds on: every other round, digs in.'],
      [ALWAYS, 'mv-squeeze', 'threatening', 'Squeezes whoever it is holding.'],
      [ALWAYS, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ],
    look: 'A dome gripping a very heavy anchor.', settle: 'It lets go of the anchor and floats up, amazed.',
    codex: 'Does not like the anchor. Has simply had it a long time.' },
  { id: 'ch8-le-eleventh-hour', name: 'Eleventh Hour', family: 'dawdles', behavior: 'dawdle', tier: 3, archetype: 'bruiser', becomes: 'keep-now-stamp',
    rules: [
      [saved(2), 'mv-put-it-off', 'mostFocus', 'Every other round, postpones whoever saved most.'],
      [under(50), 'ch8-mv-all-at-once', 'mostTangled', 'Once half done, does the rest all at once.'],
      [ALWAYS, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ],
    look: 'A spiral shell shaped like a clock near midnight.', settle: 'It finishes with a whole minute to spare.',
    codex: 'Works best under pressure, it says. It has never tried the other way.' },
  { id: 'ch8-le-old-chestnut', name: 'Old Chestnut', family: 'reruns', behavior: 'adapts', tier: 3, archetype: 'slippery', becomes: 'keep-fresh-idea',
    rules: [
      [saved(2), 'mv-same-again', 'mostTangled', 'Every other round, does its last move again, harder.'],
      [ALWAYS, 'mv-rehash', 'mostTangled', 'Goes over it again with whoever looks freshest.'],
    ],
    look: 'Three brown rings and a knowing look.', settle: 'You laugh. It has waited years for that.',
    codex: 'Stop it if you have heard this one. Nobody has ever managed to stop it.' },
  { id: 'ch8-le-false-alarm', name: 'False Alarm', family: 'tin-things', behavior: 'fuse', tier: 3, archetype: 'slippery', becomes: 'keep-spare-part',
    params: { fuseMoveId: 'mv-flap' },
    rules: [[ALWAYS, 'mv-tick', 'self', 'Ticks. On round 3 it only flaps about.']],
    look: 'A tin box with a red bulb and nerves.', settle: 'It checks again. Everything is all right.',
    codex: 'Has been wrong four hundred times, and sorry for every one.' },
];
export const looseEnds = rows.map(looseEnd);
export const extras = wordsOf(rows, {
  looks: { 'ch8-unsaid': 'A tall, soft shape made of folded notes, sitting between two shelves with its knees up.' },
  settleLines: { 'ch8-unsaid': 'The pages settle into one small, neat pile, right side up.' },
  codexLines: { 'ch8-unsaid': 'It is mostly beginnings. They are good beginnings.' },
});

export const pull: PullDef = {
  id: 'ch8-paper-boat', title: 'The Paper Boat', beats: 3, ends: ['The left fold', 'The right fold'], besides: ['ch8-comfrey', 'ch8-nettle'],
  prompt: 'One sheet, four paws. Each side knows a fold the other one needs.',
  intro: 'The pages are one large sheet now, with the line lying across the middle. Fold it round the rope, one of you on each side.',
  steps: [
    { heave: 'Two corners meet. Neither of the keepers looks at the other.', puzzles: [
      puzzle(1, 'Nettle: "Corners to the middle before anything else. There is a form. It is also folded that way."', 'The page is flat. What first?',
        ['Corners to the middle', 'Straight in half', 'Roll it up'], [1, 0, 2], 'It makes a very good hat. Try again.')] },
    { heave: 'It has a bow. It has, arguably, a stern.', puzzles: [
      puzzle(0, 'Comfrey: "Mine had a crease down it already. I had nearly sent it, once."', 'Where does the next fold go?',
        ['Along the old crease', 'Across the words', 'Wherever there is room'], [2, 1, 0], 'The paper resists. It knows where it bends.')] },
    { heave: 'It is a boat. It is quite a good boat.', puzzles: [
      puzzle(1, 'Nettle: "Words on the inside. A boat keeps them dry, and it is nobody\'s business."', 'Which side do the words go?',
        ['Inside', 'Outside', 'Underneath'], [0, 2, 1], 'The ink would run. Nettle turns it over, gently.')] },
  ],
  done: 'Comfrey says it was about the kettle. Nettle says it was always about the kettle.',
  fray: 'Fray lies along the fold and presses. It is very flat for a moment.',
};

const pages = { every: 3, rounds: 2 as const, effectId: 'ch8-mv-change-subject' };
export const theUnsaid = snarl('ch8', {
  id: 'ch8-unsaid', name: 'The Unsaid', art: 'snarl-unsaid', center: 'center-paper-boat', pull, scale: { tanglePct: 70, hitPct: 140 },
}, [
  { belowPct: 100, knots: { ...pages, count: 2, firstAt: 3 },
    ai: [rule(saved(1), 'ch8-mv-never-mind', 'threatening'), rule(ALWAYS, 'ch8-mv-trail-off', 'mostTangled')] },
  { belowPct: 66, knots: { ...pages, count: 3 },
    ai: [rule(saved(2), 'ch8-mv-it-can-wait', 'mostFocus'), rule(ALWAYS, 'ch8-mv-trail-off', 'mostTangled')] },
  { belowPct: 33, knots: { ...pages, count: 3, rounds: 3, every: 4 },
    ai: [rule(saved(2), 'ch8-mv-clear-throat', 'self'), rule(ALWAYS, 'ch8-mv-never-mind', 'threatening')] },
]);

const K = { lootTableId: 'ch8-loot-knotty' };
export const encounters: EncounterDef[] = [
  enc('ch8-enc-returns-desk', 20, ['le-odd-sock', 'le-odd-sock', 'ch8-le-sweet-nothing']),
  enc('ch8-enc-small-hours', 20, ['le-later', 'le-hearsay', 'ch8-le-old-chestnut']),
  enc('ch8-enc-fire-drill', 20, ['ch8-le-false-alarm', 'le-limpet', 'le-kink']),
  enc('ch8-enc-teacup', 20, ['ch8-le-teacup', 'le-encore']),
  enc('ch8-enc-tag-and-key', 21, ['le-key-to-nothing', 'le-key-to-nothing', 'le-old-habit']),
  enc('ch8-enc-eleventh-hour', 21, ['ch8-le-eleventh-hour', 'ch8-le-sweet-nothing', 'ch8-le-sweet-nothing']),
  enc('ch8-enc-the-hum', 21, ['le-same-old', 'ch8-le-old-chestnut', 'le-kink']),
  enc('ch8-enc-loose-cargo', 21, ['le-overthinker', 'le-lone-mitten', 'le-key-to-nothing']),
  enc('ch8-enc-deep-breath', 21, ['ch8-le-teacup', 'le-limpet']),
  enc('ch8-enc-sweet-nothings', 22, ['ch8-le-sweet-nothing', 'ch8-le-sweet-nothing', 'le-plot-twist']),
  enc('ch8-enc-closing-time', 22, ['ch8-le-eleventh-hour', 'ch8-le-false-alarm']),
  enc('ch8-enc-all-at-once', 22, ['ch8-le-teacup', 'le-tall-tale']),
  enc('ch8-enc-long-story', 20, ['ch8-le-long-story', 'ch8-le-old-chestnut', 'ch8-le-false-alarm'], 'knotty', K),
  enc('ch8-enc-sunk-cost', 21, ['ch8-le-sunk-cost', 'ch8-le-sweet-nothing', 'le-kink'], 'knotty', K),
  enc('ch8-enc-name-tags', 21, ['ch8-le-unclaimed-trunk', 'le-odd-sock', 'le-key-to-nothing'], 'knotty', { lootTableId: 'ch8-loot-found' }),
  enc('ch8-enc-fish-story', 22, ['le-fish-story', 'ch8-le-teacup'], 'knotty', K),
  enc('ch8-enc-unsaid', 22, ['le-hearsay'], 'snarl', { snarl: 'ch8-unsaid', lootTableId: 'ch8-loot-snarl' }),
];
