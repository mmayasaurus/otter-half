// Wildcards: 120 tiny things to say, do, draw or race. Written for this kit.
// Ids are permanent: fix wording with `rev`, withdraw with `retired`, never renumber or reuse.
import type { Card, CardTags, Mood, Wildcard } from '../types';

type Extra = Pick<CardTags, 'setting' | 'needs'> & { heat?: 1; depth?: 2; seconds?: number; rev?: number };

let next = 0;
/** The number is spelled out in every row and checked, so a row can never slide onto another id. */
function card(act: Wildcard['act'], no: number, mood: Mood[], text: string, extra: Extra = {}): Card<Wildcard> {
  if (no !== ++next) throw new Error(`wildcards: expected ${next}, found ${no}`);
  const { heat = 0, depth = 1, setting = 'anywhere', ...rest } = extra;
  return { id: `wild-${String(no).padStart(4, '0')}`, act, text, category: act, depth, heat, mood, minutes: 1, setting, ...rest };
}

const say = (no: number, mood: Mood[], text: string, extra?: Extra) => card('say', no, mood, text, extra);
const act = (no: number, mood: Mood[], text: string, extra?: Extra) => card('do', no, mood, text, extra);
const draw = (no: number, mood: Mood[], text: string, extra?: Extra) =>
  card('draw', no, mood, text, { ...extra, needs: ['drawing', ...(extra?.needs ?? [])] });
const timer = (no: number, seconds: number, mood: Mood[], text: string, extra?: Extra) =>
  card('timer', no, mood, text, { ...extra, seconds });

export const cards: Card<Wildcard>[] = [
  // The first ten are the examples of the design; the acts are mixed there on purpose.
  say(1, ['playful'], 'Give your partner a job title based only on what they did today.'),
  say(2, ['silly'], 'Name three things within reach that you would rescue from a very small flood.'),
  say(3, ['romantic'], 'Tell your partner one thing they did this week that was unfairly charming.', { heat: 1 }),
  act(4, ['silly'], 'Swap places. Stay put if that’s easier, and swap cushions instead.', { setting: 'together', needs: ['movement'], rev: 2 }),
  act(5, ['silly', 'playful'], 'Describe the view from exactly where you are, in the voice of a nature documentary.', { setting: 'apart' }),
  act(6, ['romantic', 'cozy'], 'Hold hands for the whole of the next card. Explaining yourselves is optional.', { setting: 'together', heat: 1 }),
  draw(7, ['playful'], 'Draw the last thing you ate. Your partner gets three guesses.'),
  draw(8, ['playful'], 'Draw a map of your day using only arrows and one landmark.'),
  timer(9, 60, ['playful'], 'One minute: take turns naming things you both like. The first long pause ends it.'),
  timer(10, 30, ['cozy', 'reflective'], 'Thirty quiet seconds. Then each say the first word that floated up.', { setting: 'together' }),

  // say
  say(11, ['silly'], 'Invent a holiday for next Tuesday and one rule everybody has to follow.'),
  say(12, ['playful'], 'Describe your mood as weather, with an outlook for the evening.'),
  say(13, ['silly'], 'What would the nearest chair say about you if it could talk?'),
  say(14, ['nostalgic'], 'Share a word your household used that nobody else seems to know.'),
  say(15, ['playful'], 'Offer your partner a superpower that is only useful on a Monday.'),
  say(16, ['silly'], 'Sell the most boring object near you in one breathless sentence.'),
  say(17, ['cozy'], 'Recommend one tiny comfort you have rediscovered lately.'),
  say(18, ['silly', 'playful'], 'Each make up a name for the smell of rain. Keep whichever you both prefer.'),
  say(19, ['dreamy'], 'You may add one extra room to any building you like. What goes in it?'),
  say(20, ['playful'], 'Speak only in questions until the next card. Is that clear?'),
  say(21, ['silly'], 'Congratulate your partner, very formally, on something extremely small.'),
  say(22, ['grateful'], 'Thank an object in the room for its long and faithful service.'),
  say(23, ['romantic'], 'Finish the sentence: "I still get a little flutter when you…"', { heat: 1, depth: 2, rev: 2 }),
  say(24, ['playful'], 'Pick a theme tune for the last hour, then justify it badly.'),
  say(25, ['silly'], 'Tell a ghost story that is exactly seven words long.'),
  say(26, ['playful'], 'Name a food that deserves a better reputation, and plead its case.'),
  say(27, ['dreamy', 'adventurous'], 'You two have a boat until midnight. Where does it go first?'),
  say(28, ['silly'], 'Translate what a passing seagull just said about you both.'),
  say(29, ['romantic', 'playful'], 'Compliment your partner using a word you have never used for them before.', { heat: 1 }),
  say(30, ['reflective'], 'Say one thing that went better today than you expected.', { depth: 2 }),
  say(31, ['playful'], 'Give the day so far a title, as though it were chapter twelve.'),
  say(32, ['silly'], 'Hum a song everyone knows. Your partner names it, or renames it.', { needs: ['voice'] }),
  say(33, ['silly'], 'Read your last sent message aloud like a royal announcement. Any safe one will do.', { needs: ['voice'] }),
  say(34, ['cozy'], 'Whisper the plot of your favourite film as a bedtime story.', { setting: 'together', needs: ['voice'] }),
  say(35, ['romantic'], 'Lean in and tell your partner a secret that is completely harmless.', { setting: 'together', heat: 1 }),
  say(36, ['silly'], 'Give your partner a museum label: title, year, materials, please do not touch.', { setting: 'together' }),
  say(37, ['playful'], 'Name the third thing to your left, and the story it would like told.', { setting: 'apart' }),
  say(38, ['cozy'], 'Describe the sounds where you are, as a recipe with three ingredients.', { setting: 'apart' }),
  say(39, ['romantic'], 'If your partner walked in right now, what would you say first?', { setting: 'apart', heat: 1 }),
  say(40, ['playful'], 'Report the news from your side of the map in one headline.', { setting: 'apart' }),
  say(41, ['dreamy'], 'Invent a shortcut between the two places you are sitting. What do you pass?', { setting: 'apart' }),
  say(42, ['cozy'], 'Name one thing in your room your partner would move straight away.', { setting: 'apart' }),

  // do
  act(43, ['silly'], 'Pull the face of someone who has just been handed a crab. Hold it for five seconds.', { setting: 'together' }),
  act(44, ['cozy'], 'Take one slow breath together. In through the nose, out like a very tired walrus.'),
  act(45, ['playful'], 'Balance something soft on your head until the next card is finished.', { setting: 'together', needs: ['props'] }),
  act(46, ['silly'], 'Greet each other as though you have not met for forty years.', { setting: 'together' }),
  act(47, ['playful'], 'Invent a secret handshake with exactly three moves. Fingers only counts.', { setting: 'together' }),
  act(48, ['romantic'], 'Dance to one line of a song in your head. A seated shoulder wiggle is a dance.', { setting: 'together', needs: ['movement'], heat: 1 }),
  act(49, ['silly'], 'Mime making a sandwich. Your partner says what is in it.', { setting: 'together' }),
  act(50, ['cozy'], 'Make your partner ten per cent more comfortable, however you can.', { setting: 'together' }),
  act(51, ['playful'], 'Stand like a lighthouse, or sit like one, and sweep the room with your gaze.', { setting: 'together', needs: ['movement'] }),
  act(52, ['silly'], 'Fold a piece of paper into the worst boat you can. Name it properly.', { setting: 'together', needs: ['props'] }),
  act(53, ['romantic'], 'Look at each other without talking until one of you smiles.', { setting: 'together', heat: 1 }),
  act(54, ['playful'], 'Copy whatever your partner does for the next twenty seconds, seated or standing.', { setting: 'together', needs: ['movement'], rev: 2 }),
  act(55, ['silly'], 'Conduct an invisible orchestra to its grand finale. Arms optional, drama required.', { setting: 'together' }),
  act(56, ['cozy'], 'Rest a hand on your partner’s shoulder and agree on a snack.', { setting: 'together', heat: 1 }),
  act(57, ['playful'], 'Build the tallest thing you can from what is within arm’s reach. It has one minute to live.', { setting: 'together', needs: ['props'] }),
  act(58, ['silly'], 'Walk across the room like the floor is warm honey, or let two fingers walk it for you.', { setting: 'together', needs: ['movement'] }),
  act(59, ['romantic', 'silly'], 'Bow, curtsy or nod grandly, then invite your partner to the next card.', { setting: 'together' }),
  act(60, ['cozy'], 'Trade a sock, a scarf or whatever is in your hand until the round ends.', { setting: 'together' }),
  act(61, ['playful'], 'Point at something blue without looking first. Then check.'),
  act(62, ['cozy'], 'Unclench your jaw, drop your shoulders, and report what else let go.'),
  act(63, ['silly'], 'Rearrange three things within reach into a tiny parade. Say who is leading it.', { rev: 2 }),
  act(64, ['reflective', 'cozy'], 'Close your eyes and count three sounds. Swap your lists.', { depth: 2 }),
  act(65, ['playful'], 'Write your partner’s name with your other hand, on anything, even the air.'),
  act(66, ['silly'], 'Sit like a statue and give the statue a name. Your partner guesses why it was built.'),
  act(67, ['grateful'], 'Pat yourself on the back, actually pat, and say what it was for.', { depth: 2 }),
  say(68, ['playful'], 'Send your partner the first emoji you see and defend it as a life motto.', { setting: 'apart' }),
  act(69, ['cozy'], 'Touch the nearest soft thing within reach and tell your partner how it feels.', { setting: 'apart', rev: 2 }),
  act(70, ['silly'], 'Give the room you are in a star rating and a grumpy guest’s complaint.', { setting: 'apart' }),
  act(71, ['romantic'], 'Put a hand on your heart for one beat, then send whatever word comes with it.', { setting: 'apart', heat: 1, depth: 2 }),
  act(72, ['playful'], 'Pick something within reach that is older than your phone and introduce it.', { setting: 'apart', rev: 2 }),
  act(73, ['dreamy'], 'Pass on one detail from the nearest window you can see. A screen counts as a window.', { setting: 'apart', rev: 2 }),
  act(74, ['silly'], 'Straighten exactly one thing within reach. Announce it as if ribbon had been cut.', { setting: 'apart', rev: 2 }),

  // draw
  draw(75, ['silly'], 'Draw a fish that has just heard some gossip.'),
  draw(76, ['playful'], 'Draw your partner’s favourite snack from memory. Accuracy is overrated.'),
  draw(77, ['silly'], 'Draw a very proud potato and give it a medal.'),
  draw(78, ['playful'], 'Draw an animal starting with its tail. Your partner guesses as it grows.'),
  draw(79, ['romantic'], 'Draw the two of you as pieces of fruit in one bowl.', { heat: 1 }),
  draw(80, ['nostalgic'], 'Draw a place you both know in five lines or fewer.', { needs: ['shared-history'] }),
  draw(81, ['silly'], 'Draw a hat for a snail, with room for the snail’s opinions.'),
  draw(82, ['dreamy'], 'Draw an island for two. Put one odd thing on it.'),
  draw(83, ['playful'], 'Draw with your eyes shut: a bicycle. Be brave about the wheels.'),
  draw(84, ['cozy'], 'Draw your perfect Sunday as three small pictures.'),
  draw(85, ['silly'], 'Draw a warning sign for something harmless.'),
  draw(86, ['playful'], 'Draw a doodle and pass it over. Your partner turns it into a creature.', { setting: 'together' }),
  draw(87, ['romantic', 'playful'], 'Draw your partner without looking at the page.', { setting: 'together', heat: 1 }),
  draw(88, ['silly'], 'Draw the monster that eats single socks. It should look well fed.'),
  draw(89, ['adventurous'], 'Draw a door you would like to open, then say what is behind it.'),
  draw(90, ['playful'], 'Draw today’s mood using circles and nothing else.'),
  draw(91, ['silly'], 'Draw a teapot that thinks it is a rocket.'),
  draw(92, ['cozy'], 'Draw what is beside you right now. Your partner guesses the room.', { setting: 'apart' }),

  // timer
  timer(93, 60, ['silly'], 'Tell a story one word each. When time is up, the last word is the title.'),
  timer(94, 45, ['playful'], 'Between you, spot twelve round things, each from your own seat, before the time runs out.', { setting: 'apart', rev: 2 }),
  timer(95, 30, ['playful'], 'List every shade of green you can think of. Invented ones count.'),
  timer(96, 60, ['nostalgic'], 'Race through a song you both half remember, one line each.'),
  timer(97, 40, ['silly'], 'Together, think of ten bad names for a boat.'),
  timer(98, 60, ['grateful'], 'Swap small thank-yous, back and forth, until the clock stops you.', { depth: 2 }),
  timer(99, 30, ['playful'], 'Alphabet dash: one animal per letter, taking turns. How far do you get?'),
  timer(100, 90, ['adventurous'], 'Plan a complete holiday in ninety seconds. Destination, dinner, disaster.'),
  timer(101, 45, ['silly'], 'Make up a weather report for a place that does not exist.'),
  timer(102, 60, ['dreamy'], 'Furnish an imaginary treehouse, one item each, no repeats.'),
  timer(103, 30, ['playful'], 'Say a word, answer with the first word it brings up, and keep the chain going.'),
  timer(104, 60, ['cozy'], 'Collect as many small joys as you can that cost nothing.'),
  timer(105, 45, ['silly'], 'Agree on the five worst pizza toppings in the world. Unanimous votes only.'),
  timer(106, 60, ['playful'], 'Take turns adding an ingredient to a soup nobody should make.'),
  timer(107, 20, ['romantic'], 'Quick fire: as many nicknames for each other as twenty seconds allows.', { heat: 1 }),
  timer(108, 60, ['nostalgic', 'grateful'], 'Name little moments from this month, taking turns, until time is up.', { depth: 2 }),
  timer(109, 40, ['silly'], 'Make the case for napping as an international sport, one reason each, back and forth.'),
  timer(110, 60, ['playful'], 'Count to twenty together without planning who says which number.'),
  timer(111, 45, ['romantic', 'cozy'], 'Hug until the clock runs out, or squeeze hands if you prefer.', { setting: 'together', heat: 1 }),
  timer(112, 60, ['silly'], 'Keep a straight face for as long as you can while your partner says "wobble".', { setting: 'together' }),
  timer(113, 30, ['playful'], 'Find ten things in this room that begin with S. Pointing is enough.', { setting: 'together' }),
  timer(114, 60, ['cozy'], 'Shoulder rub, half a minute each way. A hand rub is just as good.', { setting: 'together', heat: 1 }),
  timer(115, 45, ['silly'], 'Mirror each other in slow motion, seated or standing, until someone laughs or time wins.', { setting: 'together', needs: ['movement'] }),
  timer(116, 30, ['playful'], 'Keep a scrap of paper in the air using breath alone, or bat it between you.', { setting: 'together', needs: ['props'] }),
  timer(117, 60, ['playful'], 'Both spot something of the same colour from where you sit, then compare what you found.', { setting: 'apart', rev: 2 }),
  timer(118, 45, ['romantic'], 'Take turns finishing "When you get here, first we…" until time runs out.', { setting: 'apart', heat: 1, depth: 2, rev: 2 }),
  timer(119, 60, ['silly'], 'Describe an object near you without naming it. Guess each other’s before time is up.', { setting: 'apart' }),
  timer(120, 30, ['cozy'], 'Same time, two places: both sit still for half a minute, then send one word.', { setting: 'apart' }),
];
