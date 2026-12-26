// Every pool the story composer draws from. Part of the lazy text pack.
// House rules: simple past, {was}/{crewWas} for "was/were", no "-self" and no "theirs" after a pronoun token,
// diving belongs to {a}, and the otter at home is only ever shown doing something kind or funny.
import type { BlankLine, CoveSeason, Line, LinePools, TideLevel, TimeOfDay } from '../types';

// `light` marks a text that is only true in the sun or only after dark; the composer never tells it at the wrong hour
type T = Partial<Pick<Line, 'mood' | 'needs' | 'dive' | 'light'>>;
const at = (t: TimeOfDay, key: string, text: string, tags: T = {}): Line => ({ id: `open:${t}-${key}`, t: text, when: { timeOfDay: t }, ...tags });
const tide = (t: TideLevel, key: string, text: string): Line => ({ id: `open:tide-${t}-${key}`, t: text, when: { tide: t } });
const season = (s: CoveSeason, key: string, text: string, tags: T = {}): Line => ({ id: `open:${s}-${key}`, t: text, when: { season: s }, ...tags });

const open: Line[] = [
  at('dawn', 'shell', 'The water was still the colour of the inside of a shell when {crew} slipped off the Float.'),
  at('dawn', 'first', 'The sun had one elbow over the horizon. {crew} set off along the bright bit.'),
  at('dawn', 'yawn', 'The cove yawned, the kelp yawned, and {crew} yawned too, then went out anyway to see what the day was made of.'),
  at('dawn', 'gulls', 'It was so early that the gulls were still being quiet. {crew} pushed off before that could change.'),
  at('day', 'plain', 'It was a plain good day, the kind that does not make a fuss. {crew} took it out for a paddle.'),
  at('day', 'glitter', 'The sun had scattered itself all over the water. {crew} went straight through the middle of it, blinking.'),
  at('day', 'kelp-tops', '{crew} rolled off the Float with a splash that was either an accident or a statement.'),
  at('day', 'plan', 'There was a plan, made over breakfast. By the first rock it had become a different plan. {crew} liked that one better.'),
  at('dusk', 'hurry', 'The sun was going down in a hurry. {crew} went out in no hurry at all.'),
  at('dusk', 'peach', 'The sky had gone peach at the edges. {crew} paddled along underneath it, slightly peach as well.'),
  at('dusk', 'lamps', 'One by one the far lights came on along the shore. {crew} left by the side where it was still evening.', { light: 'dark' }),
  at('dusk', 'long-shadow', 'Every rock had grown a long shadow and was wearing it proudly. {crew} went out between them.'),
  at('night', 'tucked', 'Night had tucked the cove in. {crew} went anyway, quietly, the way you leave a room where someone is asleep.'),
  at('night', 'stars', 'There were stars above and stars on the water, and {crew} went out along the seam.'),
  at('night', 'ink', 'The sea was the colour of ink and just as full of stories. {crew} slid in without a sound, nearly.'),
  at('night', 'owl', 'Somewhere on the shore an owl asked its one question. {crew} did not know either, and went to look.'),
  tide('low-low', 'book', 'The tide had gone out further than seemed reasonable and left the whole shore open like a book. {crew} set off to read it.'),
  tide('low-low', 'floor', 'The sea had pulled right back, and there was the floor of everything, wet and shining. {crew} went to have a look while it lasted.'),
  tide('low', 'rocks', 'The tide was down and the rocks had come up for air. {crew} said hello to each of them on the way past.'),
  tide('low', 'smell', 'Low water, and the shore smelled of salt and good secrets. {crew} followed {their} nose.'),
  tide('mid', 'middle', 'The tide was in the middle of changing its mind. {crew} left while it was still deciding.'),
  tide('mid', 'ride', 'The current was going the right way for once. {crew} accepted the lift.'),
  tide('high', 'lawn', 'The tide was up and the kelp tops lay flat on the water, so the first stretch felt like paddling across a lawn.'),
  tide('high', 'brim', 'The cove was full to the brim. {crew} set off carefully, so as not to spill it.'),
  season('stormlight', 'opinions', 'It was Stormlight weather: wind with opinions, rain going sideways. {crew} kept to the lee and had the whole sea to play with.'),
  season('stormlight', 'lantern', 'In Stormlight the days are short and somebody always leaves a lantern out. {crew} waved to it and went.'),
  season('stormlight', 'sheltered', 'The big water was busy being big, so {crew} took the sheltered way round, where the waves have better manners.'),
  season('welling', 'breakfast', "The Welling had arrived. The water was cold and green and so full of small drifting things that {crew} kept swimming through somebody's breakfast."),
  season('welling', 'taller', 'It was the Welling, and the kelp had put on a good stretch since yesterday. {crew} checked it against one paw, nodded, and set off.'),
  season('welling', 'cold', 'The water of the Welling is cold enough to make your whiskers stand up. {crew} went in all at once, which is the only way.'),
  season('longlight', 'evening', 'The Longlight sky goes on and on, like a guest who is having a lovely time. {crew} went out underneath it.'),
  season('longlight', 'canopy', 'The kelp was at its thickest and the sea at its laziest. {crew} left through a gap in the green, one shoulder at a time.'),
  season('longlight', 'warm', 'Longlight had warmed the top paw-width of the sea and nothing below it. {crew} stayed in the top paw-width.'),
  season('gathering', 'tideline', "The Gathering had piled the tideline high. {crew} went out past a week's worth of other people's lost property."),
  season('gathering', 'collecting', 'Everything collects things in the Gathering: the rocks, the pools, the snails. {crew} went out with empty pouches and high hopes.'),
  season('gathering', 'gold', 'The light had gone low and gold, the way it does in the Gathering. {crew} took the long way, to have more of it.', { light: 'sun' }),
];

const go = (dest: string, key: string, text: string, tags: T = {}): Line => ({ id: `travel:${dest}-${key}`, t: text, dest, ...tags });
const way = (key: string, text: string, tags: T = {}): Line => ({ id: `travel:any-${key}`, t: text, ...tags });

const travel: Line[] = [
  go('cove-edge', 'not-far', '{crew} did not go far. Only to the edge of the canopy, where the home kelp thins out and the water starts to feel like somewhere else.'),
  go('cove-edge', 'edge-float', 'At the edge of the kelp {crew} stopped paddling and let the swell do the deciding. It decided on a little to the left.', { mood: 'still' }),
  go('cove-edge', 'barrel', '{crew} did three barrel rolls between the last two stalks, one for each of them and one spare.', { mood: 'play' }),
  go('cove-edge', 'lookout', '{a} did the paddling. {b} rode along on {a.their} belly and reported everything twice: once when it appeared and once when it was closer.', { needs: 'rider' }),
  go('cove-edge', 'tideline', '{crew} followed the tideline along the shore, nose first, stopping for anything shiny and most things that were not.'),
  go('cove-edge', 'look-back', 'From out here the Float looked very small and very snug. {crew} waved at it, in case it was looking.'),

  go('tall-green', 'paw-over-paw', '{a} went down one kelp stalk paw over paw, past the canopy, past the middle water where the orange fish live. {a.They} stopped where the light gives up.', { dive: true }),
  go('tall-green', 'navigation', '{a} did the paddling. {b} rode along on {a.their} belly and handled navigation, which was mostly pointing.', { needs: 'rider' }),
  go('tall-green', 'cathedral', 'In among the stalks everything slowed down. {crew} drifted from one patch of gold to the next and did not talk, because the light was busy.', { mood: 'still', light: 'sun' }),
  go('tall-green', 'slalom', '{crew} took the kelp at speed, left, right, left, right, and came out the far side wearing quite a lot of it.', { mood: 'play' }),
  go('tall-green', 'floor-touch', '{a} dived for the bottom, touched it with one paw to make it official, and came up through a cloud of small surprised fish.', { dive: true }),
  go('tall-green', 'looking-up', 'The kelp went up and up. {crew} floated along underneath the tops and tried to find the tallest one. Every one of them was the tallest one.'),

  go('slowwater-slough', 'no-hurry', 'The slough does not hurry and neither did {crew}. Eelgrass combed past underneath, all leaning the same way, like a field in a slow wind.', { mood: 'still' }),
  go('slowwater-slough', 'bends', 'The channel bent left, then right, then left again, as if it had lost something. {crew} kept to the outside of every bend, where the good mud is.'),
  go('slowwater-slough', 'mud-paint', '{crew} found the best mud on the coast and wore it as a hat, then as a moustache, then as a mistake.', { mood: 'play' }),
  go('slowwater-slough', 'duck-escort', '{a} paddled upstream with {b} aboard, and a line of ducklings fell in behind. {b} saluted them. It seemed called for.', { needs: 'rider' }),
  go('slowwater-slough', 'murk', '{a} went under where the water was thick as tea. {a.They} found the way along the bottom with both paws out in front, reading.', { dive: true }),
  go('slowwater-slough', 'grass-roots', '{a} slipped down between the eelgrass blades to see where they start. They start in the dark, holding on to each other. {a} came up and said so.', { dive: true }),

  go('clam-shallows', 'whisker-deep', 'Out on the flats the water was a whisker deep. {crew} went along by feel, paws in the sand, reading it.'),
  go('clam-shallows', 'sky-floor', 'With so little water and so much sky it was hard to say which one {crew} {crewWas} in. {They} lay down in the middle and called it both.', { mood: 'still' }),
  go('clam-shallows', 'belly-slide', 'The flats were slick as a plate. {crew} took a run-up and slid on {their} belly until the beach ran out of beach.', { mood: 'play' }),
  go('clam-shallows', 'sedan', 'The water was too shallow for two abreast, so {b} rode on {a.their} belly like a very relaxed parcel, and steered with one foot.', { needs: 'rider' }),
  go('clam-shallows', 'channel', '{a} found the one deep channel and followed it down, sand on both sides. It opened into a room full of still, clear water.', { dive: true }),
  go('clam-shallows', 'dig', '{a} dived in the last of the deep water and dug with both paws. {a.They} came up with sand to the elbows, looking delighted about it.', { dive: true }),

  go('old-pilings', 'weave', '{crew} wove through the pilings, in one side and out the other, for no reason except that it was there to be done.', { mood: 'play' }),
  go('old-pilings', 'count', 'There are forty-one pilings. Or forty-two. {crew} counted them on the way in and again on the way along, and let the pier have the last word.'),
  go('old-pilings', 'lean', '{crew} leaned against the oldest post for a while. It leaned back. Nobody had anywhere to be.', { mood: 'still' }),
  go('old-pilings', 'figurehead', '{b} rode up front on {a.their} belly, chin out, like the carving on an old ship. {a} did the sound effects.', { needs: 'rider' }),
  go('old-pilings', 'post-down', '{a} followed one post all the way down, past the mussels, past the soft green fuzz. At the bottom it stands in the mud and minds its own business.', { dive: true }),
  go('old-pilings', 'dropped-things', '{a} dived under the end of the pier, where everything anybody ever dropped has ended up, and had a good respectful look round.', { dive: true }),

  go('mussel-steps', 'threes', 'At the Steps the swell comes in threes. {crew} learned this on the second wave and rode the third on purpose.', { mood: 'play' }),
  go('mussel-steps', 'lee-side', 'Behind the biggest rock there was a pocket of calm the size of a blanket. {crew} sat in it and listened to the noise happen to somebody else.', { mood: 'still' }),
  go('mussel-steps', 'staircase', '{a} went down the reef one step at a time: the noisy step, the bubbly step, the blue step, and then the quiet one.', { dive: true }),
  go('mussel-steps', 'back-seat', '{b} held on to {a.their} shoulders and called the waves: "Small. Small. Medium. Oh." They surfaced laughing.', { needs: 'rider' }),
  go('mussel-steps', 'under-wave', '{a} dived under a breaking wave and watched it go over from below, all silver and thunder. {a.They} popped up behind it, dry of all opinions but one: again.', { dive: true }),
  go('mussel-steps', 'spray', 'The spray reached {crew} well before the reef did. By the time {they} got to the first step there was no dry whisker left to protect.'),

  go('hush-grotto', 'softer', 'Inside the grotto every sound came out softer than it went in. {crew} paddled with {their} smallest strokes, and the drips kept time.', { mood: 'still' }),
  go('hush-grotto', 'gap', 'The way in was a dark gap at the foot of the cliff, just clear of the water. {crew} breathed in, went flat, and slid through whiskers first.'),
  go('hush-grotto', 'whisper-game', '{crew} said one small silly word to the cave, to see if it would keep a straight face. It passed the word along the wall, all the way round and back.', { mood: 'play' }),
  go('hush-grotto', 'ducked', '{a} took it slowly through the low door. {b} lay flat along {a.their} belly and watched the roof go by, close enough to count the drips.', { needs: 'rider' }),
  go('hush-grotto', 'sill', '{a} dived below the stone sill and came up inside, where the only light was the light that had followed {a.them} in.', { dive: true }),
  go('hush-grotto', 'floor-stones', '{a} went down to the cave floor, where the stones are as round as eggs. {a.They} turned one over very gently, and put it back the way it was.', { dive: true }),

  go('glimmer-bight', 'write', '{crew} swam the first stretch in loops, so that anybody looking down would see that somebody had been happy here.', { mood: 'play' }),
  go('glimmer-bight', 'hold-still', 'Halfway across, {crew} held perfectly still until the glimmer went out, and floated in the dark, and then moved one toe.', { mood: 'still', light: 'dark' }),
  go('glimmer-bight', 'comet', '{a} swam and {b} trailed one paw over the side, and between them they drew a line of light right across the bay.', { needs: 'rider', light: 'dark' }),
  go('glimmer-bight', 'lit-dive', '{a} dived, and the water lit up round {a.them} in the shape of an otter, all the way down and all the way back.', { dive: true, light: 'dark' }),
  go('glimmer-bight', 'bubbles', '{a} went under and let go of a mouthful of bubbles, and each one went up like a tiny lamp being carried upstairs.', { dive: true }),
  go('glimmer-bight', 'headland', 'The headland closed behind {crew} like a door on a noisy room. Inside the Bight the water was flat and still and waiting to be asked.'),

  way('landmarks', '{crew} steered by the usual landmarks: the rock like a loaf, the rock like a smaller loaf, and a cloud that had moved.'),
  way('song', 'It is a two-song trip to {dest}. {crew} did both songs, and then the first one again with more feeling.', { mood: 'play' }),
  way('drift', 'For a good while {crew} did nothing at all and let the current get on with it. {Dest} came closer on its own, as places do if you let them.', { mood: 'still' }),
  way('shortcut', 'There is a short cut to {dest}. {crew} took it, and it was longer, and also better.'),
  way('snack-stop', '{crew} stopped once on the way, for a snack, and then once more, to discuss the snack.'),
  way('ferry', '{b} travelled on {a.their} belly the whole way, paws folded, like someone who had bought a ticket.', { needs: 'rider' }),
  way('side-by-side', '{a} and {b} went stroke for stroke, and when one of them slowed down to look at something, so did the other.', { needs: 'two-paddlers' }),
  way('humming', '{crew} set off humming, and the humming turned out to be exactly as long as the journey.', { needs: 'solo' }),
];

const aside: Line[] = [
  { id: 'aside:rinse', needs: 'solo', t: 'Halfway there {crew} stopped, rolled over twice to rinse off, and looked at the sky for longer than strictly needed.' },
  { id: 'aside:cloud', needs: 'solo', light: 'sun', t: '{crew} spent some time on a cloud that looked like a boot, then like a better boot, then like rain.' },
  { id: 'aside:pebble-swap', needs: 'solo', t: '{crew} picked up a pebble, carried it a fair distance, swapped it for a different pebble, and felt that everyone had come out ahead.' },
  { id: 'aside:small-bow', needs: 'solo', t: 'A seal looked round at {crew}. {crew} looked round at the seal. They both pretended to have been looking at something else.' },
  { id: 'aside:tail-chase', needs: 'solo', t: 'For a short while there was nobody about, so {crew} chased {their} own tail. It was close. The tail won.' },
  { id: 'aside:nap-minute', needs: 'solo', t: '{crew} shut {their} eyes for one minute. The minute was a generous size.' },
  { id: 'aside:race', needs: 'duo', t: 'Somewhere along the way it turned into a race. Nobody announced it. {a} says {a.they} won. {b} has a different account.' },
  { id: 'aside:last-crumb', needs: 'duo', t: 'There was one last crumb of snack. {a} offered it to {b}. {b} offered it to {a}. This went on until the crumb dissolved.' },
  { id: 'aside:same-thing', needs: 'duo', t: '{a} and {b} started to say something at the same moment, stopped, and said "you go" at the same moment. Then they forgave the silence for being funny.' },
  { id: 'aside:paw-check', needs: 'duo', t: 'Now and then {b} reached out a paw to check that {a} was there. {a} was there. It was only a check.' },
  { id: 'aside:rock-debate', needs: 'duo', t: '{a} found a rock that looked like {b}. {b} found one that looked like {a}. Both rocks were kept out of the discussion after that.' },
  { id: 'aside:quiet-stretch', needs: 'duo', t: 'There was a long stretch with no talking in it. {a} and {b} agreed later that it had been one of the best bits.' },
];

const home: Line[] = [
  { id: 'home:good-spot', needs: 'home', t: '{crew} got in as the light was changing. {home} had kept the good spot in the kelp, and moved over without being asked.' },
  { id: 'home:warm-kelp', needs: 'home', t: 'At the Float {home} had a strand of kelp warmed up and ready. {crew} got in under it and began at the beginning.' },
  { id: 'home:all-ears', needs: 'home', t: '{home} heard {crew} before {home.they} saw the splash, and had two questions and half a snack waiting.' },
  { id: 'home:canopy', needs: 'solo', t: 'The Float was exactly where {they} had left it. {crew} wound a strand of kelp round one paw and told the whole thing to the canopy.' },
  { id: 'home:slow-lap', needs: 'solo', t: '{crew} did one slow lap of the Float before getting in, the way you do when the day has been a good size.' },
  { id: 'home:salt', needs: 'solo', t: 'Back at the Float {crew} shook off the sea, most of it, and lay down with the rest still drying in {their} fur.' },
  { id: 'home:side-by-side', needs: 'two-paddlers', t: '{crew} came home side by side, slower than {they} went out, because there was a lot to go over.' },
  { id: 'home:two-versions', needs: 'two-paddlers', t: 'By the time {crew} reached the Float there were two versions of the story. Both were true. One had better sound effects.' },
  { id: 'home:one-strand', needs: 'two-paddlers', t: '{a} held one end of the kelp and {b} held the other, and between them they rolled up warm, sandy and very pleased.' },
  { id: 'home:last-stretch', needs: 'two-paddlers', t: 'On the last stretch {crew} stopped paddling and let the tide take them in, paw in paw, so as not to drift apart.' },
  { id: 'home:who-first', needs: 'two-paddlers', t: 'At the Float {a} held the kelp aside for {b}, and {b} held it aside for {a}. In the end they fell in together.' },
  { id: 'home:wet-prints', needs: 'two-paddlers', t: 'Two sets of wet pawprints crossed the Float, went twice round the best spot and stopped very close together.' },
  { id: 'home:recount', needs: 'rider', t: '{b} rode the last stretch on {a.their} belly, recounting the voyage in full, including the parts {a} had also been there for.' },
  { id: 'home:asleep', needs: 'rider', t: 'Somewhere on the way back {b} went quiet, then heavy. {a} paddled the rest in small soft strokes and did not mention the snoring.' },
  { id: 'home:docking', needs: 'rider', t: '{b} guided {a} in to the Float with grand arm signals. {a} docked perfectly. {b} took a small bow on behalf of the crew.' },
  { id: 'home:thanks-lift', needs: 'rider', t: '"Same time tomorrow?" said {b}, climbing off. {a} lay down flat on the Float. "Ask me in the morning," {a.they} said, smiling.' },
  { id: 'home:dry-ears', needs: 'rider', t: '{b} arrived with perfectly dry ears and dried {a.their} ears too, one at a time, by way of a fare.' },
  { id: 'home:carried', needs: 'rider', t: '{a} brought {b} in on the last of the swell, and {b} brought in everything they had seen, still talking.' },
];

const rev: Line[] = [
  { id: 'rev:old-friend', t: 'And there, exactly where it was last time, {find}. {crew} said hello to it like an old friend, which by now it was.' },
  { id: 'rev:better', t: '{Find} again. {crew} had been a little worried it would be smaller than {they} remembered. It was better.' },
  { id: 'rev:other-side', t: 'This time {crew} went round and looked at {find} from the other side. It had been worth seeing twice for that alone.' },
  { id: 'rev:show', t: '{crew} found {find} without even trying, and stayed a while, the way you do with things that do not need explaining.' },
  { id: 'rev:changed', t: '{Find} was just the same. It was {crew} who had more to compare it with now.' },
  { id: 'rev:nod', t: '{crew} gave {find} a nod in passing. After a moment {they} went back and gave it a proper one.' },
];

const PROMPT = 'Finish the line for {me}';
const stem = (pool: BlankLine['pool'], key: string, t: string): BlankLine => ({ id: `blank:${key}`, pool, t, prompt: PROMPT });

const blank: BlankLine[] = [
  stem('trip', 'water-was', '{me} would like it noted that the water was ____.'),
  stem('trip', 'official-snack', 'The official snack of this voyage, according to {me}: ____.'),
  stem('trip', 'fog-smell', '{me} is fairly sure the fog smelled like ____.'),
  stem('trip', 'bring-home', 'If {me} could bring one thing home from {dest}, it would be ____.'),
  stem('trip', 'favourite-rock', '{me} has a new favourite rock. It looks like ____.'),
  stem('trip', 'name-of-song', '{me} made up a song on the way. It is called "____".'),
  stem('trip', 'best-bit', "{me}'s best bit, by some distance: ____."),
  stem('trip', 'next-time', 'Next time, {me} is packing ____.'),
  stem('trip', 'wave-said', 'One wave had something to say to {me}. It said "____".'),
  stem('trip', 'brave-thing', 'The bravest thing {me} did all day was ____.'),
  stem('trip', 'new-name', '{me} thinks {dest} deserves a second name: ____.'),
  stem('trip', 'cloud-shape', '{me} saw a cloud shaped exactly like ____.'),
  stem('trip', 'learned', 'Today {me} learned that ____.'),
  stem('trip', 'gull-asked', 'A gull asked {me} for directions. {me} said ____.'),
  stem('trip', 'pocket-now', "{me}'s pocket now contains a pebble, some sand and ____."),
  stem('trip', 'one-word', '{me} would describe the whole trip in one word: ____.'),
  stem('home', 'busy', 'Meanwhile at the Float, {me} was busy ____.'),
  stem('home', 'thought-about', '{me} kept the kelp warm and thought about ____.'),
  stem('home', 'visitor', 'A visitor dropped by the Float. {me} gave them ____.'),
  stem('home', 'tidied', '{me} tidied one corner of the Float and found ____.'),
  stem('home', 'practised', 'With the Float all to one otter, {me} practised ____.'),
  stem('home', 'nap-dream', '{me} had a small nap and dreamed of ____.'),
  stem('home', 'horizon', '{me} looked at the horizon for a bit and decided it was ____.'),
  stem('home', 'welcome', '{me} got the welcome ready: warm kelp, a good spot and ____.'),
  stem('about', 'would-have-loved', '{me} thinks {other} would have loved ____.'),
  stem('about', 'good-at', '{me} would like the record to show that {other} is very good at ____.'),
  stem('about', 'reminded', 'Something out there reminded {me} of {other}. It was ____.'),
  stem('about', 'saved-for', '{me} saved the best one for {other}: ____.'),
  stem('about', 'if-weather', 'If {other} were a kind of weather, {me} says it would be ____.'),
  stem('about', 'tell-first', 'The first thing {me} wanted to tell {other} was ____.'),
];

export const LINES: LinePools = {
  open, travel, aside, home, rev, blank,
  opinion: {
    loves: [
      '{name} has decided this is the best thing in the sea.',
      '{name} wants to go again tomorrow. And the day after.',
      '{name} has told everybody. Twice. With gestures.',
      '{name} went quiet, then said "oh", then said it again.',
      '{name} is keeping {their} spot beside it, thank you.',
      '{name} did a full roll. {name} does not do full rolls for just anything.',
    ],
    likes: [
      '{name} approves. Quietly, but you can tell by the whiskers.',
      '{name} gave it a second look, and then a third for pleasure.',
      '{name} says it is good. Solid. Would paddle past again.',
      '{name} patted it once. That is high praise.',
      '{name} hummed all the way home, so make of that what you like.',
      '{name} has added it to {their} list. It is a short list.',
    ],
    unsure: [
      '{name} is still thinking about it. Ask again after a snack.',
      '{name} tilted {their} head one way, then the other. No verdict yet.',
      '{name} says it was certainly something.',
      '{name} would like to see it once more, from slightly further back.',
      '{name} poked it, considered the poke, and reserved judgement.',
      '{name} neither likes it nor does not. {They} said so at length.',
    ],
    'not-for-me': [
      'Not for {name}, thanks. {name} watched from a polite distance and was fine there.',
      '{name} gives it one paw out of four. The paw is for effort.',
      '{name} is glad it exists, somewhere else, for someone else.',
      '{name} said "hm" in the voice {they} kept for soup.',
      '{name} found a nearby rock much more interesting, and said so kindly.',
      '{name} has seen it now. That is that done.',
    ],
  },
  turn: {
    sun: [
      '{crew} stayed out until the sun came up to join in.',
      'The night ran out before {they} did, and it got light.',
      'One thing led to another, and then it was morning.',
    ],
    dark: [
      '{crew} stayed out until the last of the light had gone home.',
      'The day ran out before {they} did, and the stars came on.',
      'One thing led to another, and then it was dark.',
    ],
  },
  fallback: {
    open: 'The morning, or the evening, was a good one for going out. So out it was.',
    travel: 'The way there was mostly water, and all of it was good.',
    neighbour: 'One of the neighbours waved from a rock. It was a good wave, and it got a good wave back.',
    aside: 'There was a pause in the middle for no reason, and it was a very nice pause.',
    discovery: 'And there it was, right where nobody had thought to look.',
    home: 'Then home, to the Float, the warm kelp and the best spot in it.',
  },
};
