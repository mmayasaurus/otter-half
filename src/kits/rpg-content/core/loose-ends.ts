import type { Behavior, Cond, Id, LooseEndDef, Order } from '@/kits/rpg-engine';

type Rule = [when: Cond, use: `mv-${string}`, target: Order['target'], card: string];
type Row = [
  id: string, name: string, archetype: LooseEndDef['archetype'], rules: Rule[], look: string, settle: string, codex: string,
  more?: Pick<LooseEndDef, 'params'> & { art?: Id },
];

const always: Cond = { k: 'always' };
/** Under this much of its own Tangle. */
const low = (pct: number): Cond => ({ k: 'selfPoiseBelow', pct });
/** It has saved this much Focus, and spends it on the move. */
const saved = (n: number): Cond => ({ k: 'focusAtLeast', n });

const cards: Record<Id, string[]> = {};
const looks: Record<Id, string> = {};
const settleLines: Record<Id, string> = {};
const codexLines: Record<Id, string> = {};

/** Four members of a family, tier 1 to tier 4. */
const kin = (family: Id, behavior: Behavior, becomes: Id, rows: [Row, Row, Row, Row]): LooseEndDef[] =>
  rows.map(([slug, name, archetype, rules, look, settle, codex, more], i) => {
    const id = `le-${slug}`;
    cards[id] = rules.map((r) => r[3]);
    looks[id] = look;
    settleLines[id] = settle;
    codexLines[id] = codex;
    return {
      id, name, family, tier: (i + 1) as 1 | 2 | 3 | 4, archetype, behaviors: [behavior],
      ai: rules.map(([when, use, target]) => ({ when, use, target })),
      becomes, lootTableId: `loot-${family}-${i < 2 ? 'low' : 'high'}`, art: more?.art ?? `le-${family}`, ...(more?.params ? { params: more.params } : {}),
    };
  });

export const looseEnds: LooseEndDef[] = [
  ...kin('ravels', 'repeat-lock', 'keep-good-length', [
    ['stray-thread', 'Stray Thread', 'plain', [
      [always, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ], 'A short squiggle of rope with two dot eyes.', 'It stops wriggling and lies in a tidy coil.', 'Came off something. Will not say what.'],
    ['kink', 'Kink', 'slippery', [
      [low(50), 'mv-tie-in-a-loop', 'threatening', 'Once half undone, loops whoever undid it.'],
      [always, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ], 'A bent bit of rope that keeps springing back.', 'It straightens out with a small, satisfied twang.', 'One bad bend, and it has built a personality on it.'],
    ['plot-twist', 'Plot Twist', 'bruiser', [
      [saved(2), 'mv-tie-in-a-loop', 'mostFocus', 'Every other round, loops whoever has the most Focus.'],
      [low(50), 'mv-pull-tight', 'threatening', 'Once half undone, pulls tight on whoever undid it.'],
      [always, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ], 'A thick rope that goes in one side and comes out somewhere surprising.', 'It turns out it was a plain loop all along. Nobody saw that coming.', 'Best met with somebody who enjoys being surprised.'],
    ['granny-knot', 'Granny Knot', 'knotty', [
      [low(40), 'mv-pull-tight', 'leastTangled', 'Near the end, pulls tight on the wearier one.'],
      [saved(2), 'mv-tie-in-a-loop', 'threatening', 'Every other round, loops whoever loosened it most.'],
      [always, 'mv-flap', 'mostTangled', 'Otherwise flaps about at both of you.'],
    ], 'A large, lumpy knot wearing the expression of someone who tied it this way on purpose.', 'It comes undone in one pull, and admits it always could have.', 'Tied in a hurry, defended for years.'],
  ]),
  ...kin('left-behinds', 'flees-unless-cornered', 'keep-claim-ticket', [
    ['odd-sock', 'Odd Sock', 'plain', [
      [low(60), 'mv-scurry', 'self', 'Hides once it is half found.'],
      [always, 'mv-underfoot', 'mostTangled', 'Gets under the feet of whoever looks freshest.'],
    ], 'A striped sock on stick legs, plainly missing its pair.', 'It remembers whose foot it belongs to.', 'The pair is fine. The pair is asking after it.', { art: 'le-left-behinds-sock' }],
    ['lone-mitten', 'Lone Mitten', 'slippery', [
      [low(50), 'mv-scurry', 'self', 'Hides once it is half found.'],
      [always, 'mv-underfoot', 'threatening', 'Trips whoever found it last.'],
    ], 'A red mitten walking on its thumb and one finger.', 'It waves. It has been wanting to do that since winter.', 'Was dropped mid-wave and has never got over it.', { art: 'le-left-behinds-mitten' }],
    ['key-to-nothing', 'Key to Nothing', 'slippery', [
      [saved(2), 'mv-flap', 'mostTangled', 'Every other round, jangles at both of you.'],
      [low(50), 'mv-scurry', 'self', 'Hides once it is half found.'],
      [always, 'mv-underfoot', 'mostFocus', 'Trips whoever has the most Focus.'],
    ], 'A brass key on tiny legs, trying itself in every gap.', 'It stops looking for a door and hangs up on a hook.', 'Opens nothing. Has tried nearly everything.', { art: 'le-left-behinds-key' }],
    ['umbrella-in-june', 'Umbrella in June', 'knotty', [
      [low(40), 'mv-curl-up', 'self', 'Near the end, folds itself up.'],
      [saved(2), 'mv-pelt', 'mostTangled', 'Every other round, opens at both of you.'],
      [always, 'mv-underfoot', 'leastTangled', 'Trips the wearier one.'],
    ], 'A black umbrella hopping on its handle under a clear sky.', 'It closes with a click and leans in the hall, ready for the right day.', 'Left on a ferry on the driest day of the year.', { art: 'le-left-behinds-umbrella' }],
  ]),
  ...kin('murmurs', 'mimic', 'keep-true-word', [
    ['hearsay', 'Hearsay', 'plain', [
      [saved(2), 'mv-repeat-it-wrong', 'threatening', 'Every other round, says your last move back.'],
      [always, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ], 'A small speech bubble, slightly smudged.', 'It says one true thing, quietly, and thins out.', 'Heard it from someone who was nearly there.'],
    ['half-truth', 'Half-Truth', 'slippery', [
      [saved(2), 'mv-whisper', 'mostFocus', 'Every other round, whispers to whoever saved most.'],
      [always, 'mv-repeat-it-wrong', 'threatening', 'Says your last move back, slightly wrong.'],
    ], 'A speech bubble with one side missing, holding very still about it.', 'It finds its other half. The other half is nicer than expected.', 'Accurate as far as it goes. It does not go far.'],
    ['tall-tale', 'Tall Tale', 'bruiser', [
      [low(50), 'mv-flap', 'mostTangled', 'Once half told, waves its arms at both of you.'],
      [saved(2), 'mv-repeat-it-wrong', 'threatening', 'Every other round, says your last move back.'],
      [always, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ], 'A speech bubble three times the height it started at.', 'It shrinks back to what happened, which was a good story anyway.', 'Grows a foot each time it is told.'],
    ['fish-story', 'Fish Story', 'knotty', [
      [low(40), 'mv-pelt', 'mostTangled', 'Near the end, the fish gets bigger. Pelts you both.'],
      [saved(2), 'mv-whisper', 'mostFocus', 'Every other round, whispers to whoever saved most.'],
      [always, 'mv-repeat-it-wrong', 'threatening', 'Says your last move back, slightly wrong.'],
    ], 'A huge speech bubble shaped like the fish it is about.', 'It measures the fish again. It is a sensible size for a fish.', 'The fish was this big. The fish was not present for comment.'],
  ]),
  ...kin('squalls', 'weather', 'keep-fair-weather', [
    ['sulk', 'Sulk', 'plain', [
      [saved(1), 'mv-turn-the-weather', 'self', 'Starts a drizzle and keeps it up.'],
      [always, 'mv-pelt', 'mostTangled', 'Pelts both of you with small rain.'],
    ], 'A low grey cloud with a furrowed brow.', 'It lets out a long breath and goes white at the edges.', 'Says it is fine. Is raining.', { params: { weatherId: 'drizzle' } }],
    ['huff', 'Huff', 'slippery', [
      [saved(1), 'mv-turn-the-weather', 'self', 'Whips up gusts. Swift skills land as Steady.'],
      [always, 'mv-fuss', 'leastTangled', 'Blows at the wearier one.'],
    ], 'A small round cloud with both cheeks full.', 'It breathes out properly, for the first time all day.', 'Arrives quickly, leaves loudly, comes back for its hat.', { params: { weatherId: 'gusts' } }],
    ['cold-snap', 'Cold Snap', 'bruiser', [
      [saved(1), 'mv-turn-the-weather', 'self', 'Brings a chill. Steadying works less.'],
      [low(50), 'mv-pull-tight', 'mostTangled', 'Once half thawed, bites down on the fresher one.'],
      [always, 'mv-fuss', 'mostTangled', 'Frets frostily at whoever looks freshest.'],
    ], 'A pale blue cloud with icicles for eyebrows.', 'It thaws from the middle out, looking a little embarrassed.', 'Said one short thing in November and froze that way.', { params: { weatherId: 'chill' } }],
    ['tantrum', 'Tantrum', 'knotty', [
      [saved(1), 'mv-turn-the-weather', 'self', 'Brings a downpour and stands in the middle of it.'],
      [low(40), 'mv-flap', 'mostTangled', 'Near the end, flails at both of you.'],
      [always, 'mv-pelt', 'mostTangled', 'Pelts both of you.'],
    ], 'A towering dark cloud stamping two very small feet.', 'It rains itself out, sits down, and asks if there is any soup.', 'Mostly it needed a nap and somebody to say so.', { params: { weatherId: 'downpour' } }],
  ]),
  ...kin('clingers', 'cling', 'keep-sturdy-patch', [
    ['limpet', 'Limpet', 'plain', [
      [saved(1), 'mv-latch-on', 'mostTangled', 'Takes hold of the fresher one.'],
      [always, 'mv-squeeze', 'threatening', 'Squeezes whoever it is holding.'],
    ], 'A ridged cone shell with one worried eye under the rim.', 'It lets go, and finds the floor was there the whole time.', 'Grip strength of a much larger regret.'],
    ['old-habit', 'Old Habit', 'bruiser', [
      [saved(1), 'mv-latch-on', 'threatening', 'Takes hold of whoever loosened it most.'],
      [always, 'mv-squeeze', 'threatening', 'Squeezes whoever it is holding.'],
    ], 'A stubborn dome with one eye that will not look at you.', 'It lets go on its own, which was the point.', 'Has always done it this way. Cannot recall what it is.'],
    ['hanger-on', 'Hanger-On', 'bruiser', [
      [saved(1), 'mv-latch-on', 'mostFocus', 'Takes hold of whoever has the most Focus.'],
      [low(40), 'mv-flap', 'mostTangled', 'Near the end, kicks its legs at both of you.'],
      [always, 'mv-squeeze', 'threatening', 'Squeezes whoever it is holding.'],
    ], 'A long-armed shell holding on by its fingertips.', 'It drops the last two inches and seems surprised to be fine.', 'Came for the party. The party was in spring.'],
    ['grudge', 'Grudge', 'knotty', [
      [saved(2), 'mv-latch-on', 'threatening', 'Remembers who loosened it most, and holds on.'],
      [low(40), 'mv-pull-tight', 'leastTangled', 'Near the end, pulls tight on the wearier one.'],
      [always, 'mv-squeeze', 'threatening', 'Squeezes whoever it is holding.'],
    ], 'A heavy barnacled dome with a long memory and a longer frown.', 'It puts the whole thing down. It had forgotten how heavy it was.', 'It keeps notes. The notes say see earlier notes.'],
  ]),
  ...kin('dawdles', 'dawdle', 'keep-now-stamp', [
    ['later', 'Later', 'plain', [
      [saved(2), 'mv-put-it-off', 'mostFocus', 'Every other round, postpones whoever saved most.'],
      [always, 'mv-fuss', 'leastTangled', 'Fusses at the wearier one.'],
    ], 'A small snail shell with a note pinned to it. The note is blank.', 'It does the thing. It takes four minutes.', 'Will be with you shortly. Has been with you shortly since May.'],
    ['not-now', 'Not Now', 'bruiser', [
      [saved(2), 'mv-put-it-off', 'mostFocus', 'Every other round, postpones whoever saved most.'],
      [always, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ], 'A broad spiral shell with a closed sign on the door.', 'It turns the sign round. It is open, and rather well stocked.', 'A bad moment, it says. It has said so at every moment.'],
    ['snooze', 'Snooze', 'slippery', [
      [saved(2), 'mv-yawn', 'mostTangled', 'Yawns when it has saved 2 Focus. It is catching.'],
      [always, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ], 'A shell in a nightcap with one eye open.', 'It gets up, makes the bed, and is unbearable about it.', 'Nine more minutes. It has had several hundred nine more minutes.'],
    ['someday', 'Someday', 'knotty', [
      [saved(2), 'mv-put-it-off', 'mostFocus', 'Every other round, postpones whoever saved most.'],
      [low(40), 'mv-yawn', 'mostTangled', 'Near the end, yawns at both of you.'],
      [always, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ], 'A very large spiral shell that has been meaning to move.', 'It decides today is as good as any.', 'Full of excellent plans, all of them in the future.'],
  ]),
  ...kin('reruns', 'adapts', 'keep-fresh-idea', [
    ['encore', 'Encore', 'plain', [
      [saved(2), 'mv-same-again', 'mostTangled', 'Every other round, does its last move again, harder.'],
      [always, 'mv-rehash', 'mostTangled', 'Goes over it again with whoever looks freshest.'],
    ], 'A little loop of ribbon taking a bow.', 'It takes one last bow and, for once, leaves the stage.', 'Nobody asked for more. It heard otherwise.'],
    ['same-old', 'Same Old', 'bruiser', [
      [saved(2), 'mv-same-again', 'mostTangled', 'Every other round, does its last move again, harder.'],
      [always, 'mv-rehash', 'threatening', 'Goes over it again with whoever loosened it most.'],
    ], 'A thick loop of ribbon worn smooth along one side.', 'It tries the other side. The other side is very comfortable.', 'How are things? You know. The usual. It means this one.'],
    ['broken-record', 'Broken Record', 'slippery', [
      [saved(2), 'mv-same-again', 'mostTangled', 'Every other round, does its last move again, harder.'],
      [low(50), 'mv-whisper', 'mostFocus', 'Once half undone, mutters to whoever saved most.'],
      [always, 'mv-rehash', 'mostTangled', 'Goes over it again with whoever looks freshest.'],
    ], 'A black disc with a scratch and a fixed expression.', 'The needle lifts. It turns out there is a second side.', 'Skips at the same place, which is the place it wants to talk about.'],
    ['told-you-so', 'Told You So', 'knotty', [
      [low(40), 'mv-pull-tight', 'threatening', 'Near the end, rounds on whoever loosened it most.'],
      [saved(2), 'mv-same-again', 'mostTangled', 'Every other round, does its last move again, harder.'],
      [always, 'mv-rehash', 'mostTangled', 'Goes over it again with whoever looks freshest.'],
    ], 'A great tangle of ribbon tied in the shape of a pointing finger.', 'It admits it did not, in fact, tell you so. It only thought it.', 'Right twice a day, and brings it up at supper.'],
  ]),
  ...kin('tin-things', 'fuse', 'keep-spare-part', [
    ['wind-up-worry', 'Wind-Up Worry', 'plain', [
      [always, 'mv-tick', 'self', 'Ticks. Goes off on round 3.'],
    ], 'A tin mouse with a key in its back, walking in small circles.', 'The spring runs down. It was only ever one small thought.', 'What if. That is the whole mechanism.', { art: 'le-tin-things-windup' }],
    ['alarm-cluck', 'Alarm Cluck', 'slippery', [
      [saved(2), 'mv-tick', 'self', 'With 2 Focus saved, it stops flapping and ticks.'],
      [always, 'mv-flap', 'mostTangled', 'Flaps about until somebody finds the button.'],
    ], 'A tin hen with a clock face where the feathers stop.', 'Somebody finds the button. It lays one small brass bell.', 'Set for six. Nobody knows which six.', { art: 'le-tin-things-alarm' }],
    ['overthinker', 'Overthinker', 'bruiser', [
      [saved(2), 'mv-whisper', 'mostFocus', 'After each commotion, whispers to whoever saved most.'],
      [always, 'mv-fuss', 'mostTangled', 'Fusses at whoever looks freshest.'],
    ], 'A tin head with far too many cogs showing.', 'One cog stops. The other forty find they were not needed.', 'Has considered this from every side, including two that are not there.', { art: 'le-tin-things-thinker' }],
    ['kettle-left-on', 'Kettle Left On', 'knotty', [
      [low(40), 'mv-pelt', 'mostTangled', 'Near the boil, spits at both of you.'],
      [saved(2), 'mv-curl-up', 'self', 'After each commotion, puts its lid back on.'],
      [always, 'mv-fuss', 'leastTangled', 'Whistles at the wearier one.'],
    ], 'A tin box with a bell and a rising plume of steam.', 'Someone takes it off the heat. It sighs.', 'You did turn it off. You are fairly sure you turned it off.', { art: 'le-tin-things-kettle' }],
  ]),
];

export const looseEndWords = { cards, looks, settleLines, codexLines };
