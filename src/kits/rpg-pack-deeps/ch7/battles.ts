// Chapter 7: the Loose Ends of Winterline, their untanglings, and The Long Quiet. Powers and `scale` are what the gates settled on.
import type { EncounterDef, PullDef } from '@/kits/rpg-engine';
import { fx, move } from '@/kits/rpg-content';
import { ALWAYS, enc, looseEnd, puzzle, rule, saved, snarl, under, wordsOf, type LooseEndRow } from '../_kit';

const { hit, cover, status } = fx;
export const moves = [
  move('ch7-mv-white-breath', 'White Breath', 'steady', 'hero', [hit(100)], 'Breathes out at one of you. You can see it.'),
  move('ch7-mv-hush', 'Hush', 'swift', 'heroes', [hit(50)], 'Hushes both of you before you speak.'),
  move('ch7-mv-settle-in', 'Settle In', 'swift', 'self', [cover(80)], 'Settles in. Harder to lift for a round.'),
  move('ch7-mv-gutter', 'Gutter', 'slow', 'heroes', [hit(170)], 'Both lanterns gutter. It is very dark.'),
  move('ch7-mv-cold-shoulder-rub', 'Cold Shoulder Rub', 'steady', 'heroes', [hit(80)], 'Turns away from both of you, twice.'),
  move('ch7-mv-there-there', 'There There', 'steady', 'hero', [hit(90), status('drowsy', 1)], 'Pats one of you. No Focus next round.'),
  move('ch7-mv-clonk', 'Clonk', 'slow', 'heroes', [hit(140)], 'Goes clonk. It had been building up to a ring.'),
];

const rows: LooseEndRow[] = [
  { id: 'ch7-le-frozen-knot', name: 'Frozen Knot', family: 'ravels', behavior: 'repeat-lock', tier: 3, archetype: 'bruiser', becomes: 'keep-good-length',
    rules: [
      [saved(2), 'mv-pull-tight', 'mostTangled', 'Every other round, pulls tight on the fresher one.'],
      [under(50), 'mv-tie-in-a-loop', 'threatening', 'Once half thawed, loops whoever thawed it.'],
      [ALWAYS, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ],
    look: 'A thick loop of rope wearing a small icicle.', settle: 'It thaws, looks surprised, and lies down flat.',
    codex: 'Tied in a hurry in November. Has been meaning to loosen up since.' },
  { id: 'ch7-le-other-boot', name: 'The Other Boot', family: 'left-behinds', behavior: 'flees-unless-cornered', tier: 3, archetype: 'slippery', becomes: 'keep-claim-ticket',
    rules: [
      [under(50), 'mv-scurry', 'self', 'Hides once it is half found.'],
      [ALWAYS, 'mv-underfoot', 'mostTangled', 'Gets under the feet of whoever looks freshest.'],
    ],
    look: 'One large boot on stick legs, waiting to drop.', settle: 'It drops, at last. It was not so loud.',
    codex: 'The first boot dropped years ago. Everybody has been listening ever since.' },
  { id: 'ch7-le-so-i-heard', name: 'So I Heard', family: 'murmurs', behavior: 'mimic', tier: 3, archetype: 'slippery', becomes: 'keep-true-word',
    rules: [
      [saved(2), 'mv-whisper', 'threatening', 'Every other round, whispers to whoever loosened it.'],
      [ALWAYS, 'mv-repeat-it-wrong', 'threatening', 'Says your last move back, slightly wrong.'],
    ],
    look: 'A speech bubble leaning in from the left.', settle: 'It says what it actually heard, which was nothing.',
    codex: 'Heard it from the far side. Nobody has been to the far side.' },
  { id: 'ch7-le-frosty-reception', name: 'Frosty Reception', family: 'squalls', behavior: 'weather', tier: 4, archetype: 'knotty', becomes: 'keep-fair-weather',
    params: { weatherId: 'chill' },
    rules: [
      [saved(1), 'mv-turn-the-weather', 'self', 'Brings a chill. Steadying works less.'],
      [saved(2), 'ch7-mv-cold-shoulder-rub', 'mostTangled', 'Every other round, a cold shoulder for each of you.'],
      [ALWAYS, 'mv-pelt', 'mostTangled', 'Pelts both of you with small, pointed snow.'],
    ],
    look: 'A cloud with folded arms and frost on its brow.', settle: 'It warms by one degree and will not discuss it.',
    codex: 'You are very welcome, it says. It has taken the chairs in.' },
  { id: 'ch7-le-cold-comfort', name: 'Cold Comfort', family: 'clingers', behavior: 'cling', tier: 3, archetype: 'bruiser', becomes: 'keep-sturdy-patch',
    rules: [
      [saved(1), 'mv-latch-on', 'mostTangled', 'Takes hold of the fresher one, kindly.'],
      [ALWAYS, 'mv-squeeze', 'threatening', 'Squeezes whoever it is holding.'],
      [ALWAYS, 'ch7-mv-there-there', 'leastTangled', 'Otherwise pats the wearier one, a bit too long.'],
    ],
    look: 'A dome holding a hot-water bottle, long since cool.', settle: 'It pats your sleeve once, correctly this time.',
    codex: 'It could be worse, it says, and then it tells you how.' },
  { id: 'ch7-le-any-day-now', name: 'Any Day Now', family: 'dawdles', behavior: 'dawdle', tier: 4, archetype: 'knotty', becomes: 'keep-now-stamp',
    rules: [
      [saved(2), 'mv-put-it-off', 'mostFocus', 'Every other round, postpones whoever saved most.'],
      [under(40), 'mv-yawn', 'mostTangled', 'Near the end, yawns at both of you.'],
      [ALWAYS, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ],
    look: 'A spiral shell with a packed suitcase.', settle: 'It picks up the suitcase and goes.',
    codex: 'Packed in spring. Has since unpacked one sock, for comfort.' },
  { id: 'ch7-le-same-tomorrow', name: 'Same Time Tomorrow', family: 'reruns', behavior: 'adapts', tier: 3, archetype: 'slippery', becomes: 'keep-fresh-idea',
    rules: [
      [saved(2), 'mv-same-again', 'mostTangled', 'Every other round, does its last move again, harder.'],
      [ALWAYS, 'mv-rehash', 'mostTangled', 'Goes over it again with whoever looks freshest.'],
    ],
    look: 'Three rings, one a day ahead of the others.', settle: 'It turns up on time, and this time you are there.',
    codex: 'Always leaves at the good part, with a promise.' },
  { id: 'ch7-le-cracked-bell', name: 'Cracked Bell', family: 'tin-things', behavior: 'fuse', tier: 3, archetype: 'bruiser', becomes: 'keep-spare-part',
    params: { fuseMoveId: 'ch7-mv-clonk' },
    rules: [[ALWAYS, 'mv-tick', 'self', 'Winds itself up. Goes clonk on round 3.']],
    look: 'A tin box with a bell that goes clonk.', settle: 'It rings once, clear as you like.',
    codex: 'Has one note, and it is not the note anybody asked for.' },
];
export const looseEnds = rows.map(looseEnd);
export const extras = wordsOf(rows, {
  looks: { 'ch7-long-quiet': 'A bank of fog lying along a crack in the ice, with a lantern glowing on either side of it.' },
  settleLines: { 'ch7-long-quiet': 'The fog lifts off the ice, in no hurry, and goes to be a cloud.' },
  codexLines: { 'ch7-long-quiet': 'Nobody started it. That was rather the trouble.' },
});

export const pull: PullDef = {
  id: 'ch7-across-the-crack', title: 'Across the Crack', beats: 3, ends: ['The north floe', 'The south floe'], besides: ['ch7-rowan', 'ch7-aster'],
  prompt: 'Each floe knows something the other one needs. Say it out loud.',
  intro: 'Two floes, one rope, and a stride and a half of black water. One of you stands on each side.',
  steps: [
    { heave: 'The gap is a stride wide. Then it is half a stride.', puzzles: [
      puzzle(1, 'Aster: "They ring a pan over there, at eight. It is the second ring they mean."', 'When do you pull?',
        ['On the second ring', 'On the first ring', 'When it goes quiet'], [1, 0, 2], 'The floes bump and drift apart again, politely.'),
      puzzle(0, 'Rowan: "Our half has the till. Theirs has the drawer for the change. It was one counter."', 'Three planks stick out of the snow. Which lines up?',
        ['The one with a drawer', 'The one with a bell', 'The longest one'], [2, 1, 0], 'It does not fit. Rowan says nothing, helpfully.')] },
    { heave: 'Two lanterns, and for the first time all winter, one shadow.', puzzles: [
      puzzle(0, 'Rowan: "They put their lamp by the door. Every night. I could set a clock by it."', 'Where does the lantern go?',
        ['By the door', 'On the roof', 'Out on the ice'], [0, 2, 1], 'It looks wrong there. Aster moves it an inch, then back.')] },
    { heave: 'The floes touch. It makes a very small sound for something that size.' },
  ],
  done: 'The counter lines up, slightly crooked. Somebody puts a kettle on it.',
  fray: 'Fray holds the far floe with everything it has, which is one end.',
};

/** Two lanterns, one for each seat, in rounds 2, 5, 8 and 11. Both have to be lit in the same round. Never change this rhythm. */
const lanterns = { count: 2 as const, rounds: 2 as const, every: 3, firstAt: 2, sameRound: true as const, effectId: 'ch7-mv-gutter' };
export const longQuiet = snarl('ch7', {
  id: 'ch7-long-quiet', name: 'The Long Quiet', art: 'snarl-long-quiet', center: 'center-two-lanterns', pull, scale: { tanglePct: 75, hitPct: 120 },
}, [
  { belowPct: 100, knots: lanterns, ai: [rule(saved(2), 'ch7-mv-hush', 'mostTangled'), rule(ALWAYS, 'ch7-mv-white-breath', 'mostTangled')] },
  { belowPct: 66, knots: lanterns, ai: [rule(saved(2), 'ch7-mv-settle-in', 'self'), rule(ALWAYS, 'ch7-mv-white-breath', 'mostTangled')] },
  { belowPct: 33, knots: lanterns, ai: [rule(saved(1), 'ch7-mv-hush', 'mostTangled'), rule(ALWAYS, 'ch7-mv-white-breath', 'mostTangled')] },
]);

const K = { lootTableId: 'ch7-loot-knotty' };
export const encounters: EncounterDef[] = [
  enc('ch7-enc-thin-ice', 18, ['le-stray-thread', 'le-stray-thread', 'ch7-le-other-boot']),
  enc('ch7-enc-drafty', 18, ['le-sulk', 'le-hearsay', 'ch7-le-so-i-heard']),
  enc('ch7-enc-one-boot', 18, ['ch7-le-other-boot', 'ch7-le-other-boot', 'le-limpet']),
  enc('ch7-enc-cold-tea', 18, ['ch7-le-cold-comfort', 'le-encore']),
  enc('ch7-enc-bell-buoy', 19, ['ch7-le-cracked-bell', 'le-odd-sock']),
  enc('ch7-enc-frozen-stiff', 19, ['ch7-le-frozen-knot', 'le-later']),
  enc('ch7-enc-who-said', 19, ['le-tall-tale', 'ch7-le-so-i-heard', 'ch7-le-other-boot']),
  enc('ch7-enc-tomorrow', 19, ['le-not-now', 'ch7-le-same-tomorrow', 'ch7-le-same-tomorrow']),
  enc('ch7-enc-snowed-in', 19, ['le-cold-snap', 'le-limpet']),
  enc('ch7-enc-slow-thaw', 20, ['ch7-le-frozen-knot', 'le-snooze', 'ch7-le-so-i-heard']),
  enc('ch7-enc-bells-at-noon', 20, ['ch7-le-cracked-bell', 'ch7-le-same-tomorrow', 'le-sulk']),
  enc('ch7-enc-drift-line', 20, ['ch7-le-frozen-knot', 'le-cold-snap']),
  enc('ch7-enc-frosty-reception', 18, ['ch7-le-frosty-reception', 'le-hearsay', 'ch7-le-so-i-heard'], 'knotty', K),
  enc('ch7-enc-any-day-now', 19, ['ch7-le-any-day-now', 'le-encore', 'ch7-le-same-tomorrow'], 'knotty', K),
  enc('ch7-enc-told-you-so', 19, ['le-told-you-so', 'ch7-le-cold-comfort'], 'knotty', K),
  enc('ch7-enc-old-grudge', 20, ['le-grudge', 'ch7-le-so-i-heard', 'ch7-le-cracked-bell'], 'knotty', K),
  enc('ch7-enc-long-quiet', 20, ['le-sulk'], 'snarl', { snarl: 'ch7-long-quiet', lootTableId: 'ch7-loot-snarl' }),
];
