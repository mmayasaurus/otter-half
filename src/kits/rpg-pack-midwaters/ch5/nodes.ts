import type { Bundle, SceneDef } from '@/kits/rpg-engine';
import { check, line, outcome, say, scene, spotlight } from '../shared/build';

const meta = { regionId: 'emberglass-springs', kind: 'node', est: 60 };
const glass = { mats: { 'tumbled-glass': 1 } };
const spare = { mats: { 'spare-line': 1 } };
const clean = { mats: { 'tumbled-glass': 2 } };
/** A flourish: the clean reward and one roll of the region's cache table. */
const flourish = (level: number): Bundle => ({ ...clean, loot: [{ tableId: 'ch5-loot-cache', level }] });
/** The other kind: the clean reward and a page of the old logbook. */
const page = (id: string): Bundle => ({ ...clean, codex: [{ kind: 'legend', id }] });

export const nodes: SceneDef[] = [
  scene('ch5-n-towel-diplomacy', 'Towel Diplomacy', { ...meta, alt: 'One sun lounger with two towels on it and a newt at each end.',
    yarn: 'Two towels were on one chair. Relations had broken down by the time I got my pencil out.' }, {
    start: [
      say('There is one good lounger by the lower pool. It has a Simmer towel on it. It also has a Steep towel on it.'),
      line('ch5-saffron', 'Ours was down first. Laid flat. Nine out of ten.'),
      line('ch5-juniper', 'One observes that ours is folded.'),
      say('The rest of the pool has gone quiet, and is moving its own towels a little further back.'),
      line('hero-b', 'Who was sitting in it?'),
      line('hero-a', 'Nobody is sitting in it.'),
      line('ch5-saffron', 'They are Tenders. Let them say. We will abide by it. For an hour.'),
      check('fold', 'heart', 1, { setback: 'third', mixed: 'towels', clean: 'share', flourish: 'nap' }),
    ],
    third: outcome('While you are weighing it up, Basil walks over, lies down on both towels, and goes to sleep. It is, everyone agrees, a verdict.', spare),
    towels: outcome('Settled: both towels go to the next person who is wet. That is {a}. So you give them yours as well, to be fair to both houses.',
      { ...glass, flags: { 'short-towels': 1 } }),
    share: outcome('{b} turns the lounger sideways. It is a bench. It has always been a bench. They sit at the two ends of it.', clean),
    nap: outcome('You sit down between them and say nothing at all. In a while all three of you are looking at the water. Then so is everyone.', flourish(15)),
    end: [line('ch5-juniper', 'Kindly inform the establishment opposite that its towel is not the worst.')],
  }),

  scene('ch5-n-blown-glass', 'Two Breaths', { ...meta, alt: 'A long glassblowing pipe with a mouthpiece at each end.',
    yarn: 'There is a pipe with two ends and the glass goes in the middle. I found this very easy to spell.' }, {
    start: [
      say('Glassblowers Row. On the back wall hangs a pipe with a mouthpiece at both ends. Nobody has taken it down in years.'),
      line('ch5-ash', 'You both blow, same strength, same time, and it swells in the middle. If one goes harder it runs away down the other one\'s end.'),
      line('ch5-ash', 'It was how they made the blue. Back when it was one shop. I am only told this. I do bottles.'),
      say('{a} takes one end. {b} takes the other. You can see each other through the hot glass, upside down.'),
      spotlight('finesse', 3, '{hero} taps a slow count on the pipe with one claw.'),
      check('breath', 'finesse', 2, { setback: 'hiccup', mixed: 'tag', clean: 'bowl', flourish: 'blue' }),
    ],
    hiccup: outcome('It is going beautifully and then {b} hiccups. You have made a trumpet. It works. That is the worst thing about it.', spare),
    tag: outcome('A bowl, leaning like it has heard something. It is far too hot to put down, so it is wrapped in every towel you have, and stays in them.',
      { ...glass, flags: { 'short-towels': 1 } }),
    bowl: outcome('In. Out. In. Out. When it is done neither of you can say who was following. It rings when you put it down.', clean),
    blue: outcome('It comes out blue. Ash goes very quiet and fetches a page that has been wrapped round the pipe all this time.', page('ch5-hh-4')),
    end: [line('ch5-ash', 'I could never find anyone to take the other end. I had been thinking of it as a shelf.')],
  }),

  scene('ch5-n-cold-feet', 'Cold Feet', { ...meta, alt: 'A small round creature sitting in the middle of a path, looking at a warm pool.',
    yarn: 'Something was sitting in the road. The heroes sat in the road. Then it was a nice place to sit.' }, {
    start: [
      say('A Dawdle is sitting in the middle of the path with its feet in its hands. The pool is just there. It has been just there since noon.'),
      say('It would like to go in. It would like to go in quite soon. It is getting ready to begin to.'),
      line('ch5-basil', 'I would not push. I pushed one once. It put off being pushed.'),
      say('There is room on the path for two more.'),
      line('hero-a', 'Is it warm down there?'),
      line('hero-b', 'It is now.'),
      line('fray', '(Fray sits down next to it, puts its own frayed end in its lap, and looks at the water too.)'),
      check('sit', 'heart', 0, { setback: 'asleep', mixed: 'soon', clean: 'toe', flourish: 'splash' }),
    ],
    asleep: outcome('You sit with it so patiently that you both nod off. You wake up with it sitting patiently with you.', spare),
    soon: outcome('It gets as far as standing. To mark the occasion it hands {b} a ticket that says Soon. The ticket will let go of {b} soon. It is not soon yet.', glass),
    toe: outcome('Nobody mentions the pool. After a while it puts one toe in, and looks at you as if that had been your idea.', clean),
    splash: outcome('It gets up, walks past the pool, turns round, and takes a run at it. The noise it makes on the way in is all vowels.', flourish(15)),
    end: [line('ch5-basil', 'There. It was only ever a few minutes of somebody not minding.')],
  }),

  scene('ch5-n-thermometer', 'Second Thermometer', { ...meta, alt: 'Two brass thermometers side by side in one pool, disagreeing.',
    yarn: 'Two thermometers disagreed. One of them turned out to be an optimist.' }, {
    start: [
      say('Two thermometers hang in the same water on the same nail. One says thirty-one. The other says thirty-four.'),
      line('ch5-saffron', 'Mine is thirty-four. Mine is right.'),
      line('ch5-juniper', 'The other instrument rounds up. It has always rounded up. So has its owner.'),
      say('{a} reads one. {b} reads the other. You both read them again, louder, as if that might help.'),
      line('ch5-saffron', 'It says what it feels like. That is a kind of accuracy.'),
      check('read', 'wits', 1, { setback: 'middle', mixed: 'dial', clean: 'thirty', flourish: 'pair' }),
    ],
    middle: outcome('You average the two, very scientifically, and get the temperature of the nail. It is written up in both houses as a finding.', spare),
    dial: outcome('One rounds up, one rounds down, and it is thirty-two. The spare dial is hung on {b} as far as the next stop. It says Mild.', glass),
    thirty: outcome('One was set to hope and one was set to worry. You turn each a little toward the other. Thirty-two and a half. Twice.', clean),
    pair: outcome('On the back of each is half a maker\'s stamp. Together they say: "Read both. The bath is somewhere in between."', flourish(15)),
    end: [line('ch5-juniper', 'Thirty-two and a half. One can live with that. One does not have to say so to anybody.')],
  }),

  scene('ch5-n-steam-room', 'Unattended Boiler', { ...meta, alt: 'A large boiler, a small fire, and a sign saying Back Shortly.',
    yarn: 'The boiler was unattended, and then it was attended a great deal.' }, {
    start: [
      say('The old steam room. A boiler the size of a cottage has a sign on it: "Back Shortly." The sign has moss on it.'),
      say('It is still going, just. The needle trembles at the bottom of the dial, like somebody trying not to cry at a party.'),
      line('ch5-ash', 'It is meant to take two. One on the bellows and one on the wheel. I have tried being both. I got very fit.'),
      say('{a} rolls up a sleeve that is not there. {b} finds the wheel.'),
      line('fray', '(Fray wraps itself round a leaking pipe and gives a small, damp thumbs up.)'),
      check('stoke', 'brawn', 1, { setback: 'whistle', mixed: 'kindling', clean: 'steam', flourish: 'roar' }),
    ],
    whistle: outcome('It gets going all at once and whistles. It has one note, and it has been saving it. Dogs arrive. There are no dogs on this island.', spare),
    kindling: outcome('It needed one more armful. Then one more. By the time the needle lifts it has had all of your kindling and a ladle.',
      { ...glass, flags: { 'short-kindling': 1 } }),
    steam: outcome('Bellows, wheel, bellows, wheel. The needle comes up off the peg. The windows go white, one after another, down the whole Row.', clean),
    roar: outcome('It settles into a purr you can feel in your teeth. Somebody next door says "Oh!", and then somebody opposite says "Oh!"', flourish(16)),
    end: [line('ch5-ash', 'I will take the sign down. I will put up one that says "Back".')],
  }),

  scene('ch5-n-the-queue', 'Alternate Days', { ...meta, alt: 'An elderly newt on a bridge with a towel, looking both ways.',
    yarn: 'Basil bathes at one house, then the other. It is a very good system until you look at it.' }, {
    start: [
      line('ch5-basil', 'I am in a bit of a pickle. I have been to the Simmer on even days and the Steep on odd days for forty years.'),
      line('ch5-basil', 'And last month had thirty-one days in it. So it was odd, and then it was odd again.'),
      say('Basil has been standing on the bridge since the first. There is a queue at both ends, being tactful about it.'),
      line('ch5-basil', 'If I go to the same house twice, I have picked. I have never picked. It is the only thing I am known for.'),
      say('{a} has a pencil. {b} has the calendar. It is upside down, and that is not even the difficult part.'),
      check('count', 'wits', 2, { setback: 'both', mixed: 'token', clean: 'half', flourish: 'forty' }),
    ],
    both: outcome('Your answer is perfect and comes out at a day that does not exist. Basil goes home and waits for it, quite cheerfully.', spare),
    token: outcome('Mornings here, evenings there. Basil is so relieved that {a} is given the queue token, and has to answer to Number Six for the rest of the day.', glass),
    half: outcome('{b} turns the calendar over. "Start from the bridge. Whichever side you wake up facing." Basil shakes both your paws at once.', clean),
    forty: outcome('You find the first page of the calendar. It is forty years old, and tucked in it is a page of something else, signed H.', page('ch5-hh-5')),
    end: [line('ch5-basil', 'They were such good company, those two, when it was one bath. I thought, if I keep going to both, somebody ought to.')],
  }),

  scene('ch5-n-pumice', 'Light for Its Size', { ...meta, alt: 'A huge pale boulder blocking a steep path, with small feet marks around it.',
    yarn: 'There was a boulder. It was pumice, so it weighs nothing, except that it was very big nothing.' }, {
    start: [
      say('The path to the vents is blocked by a boulder as big as a bathhouse. It is pumice. It is mostly holes.'),
      line('ch5-basil', 'Light as anything, for its size. It is only that it has such a lot of size.'),
      say('Two sets of small scuff marks show where two people, on two different nights, each tried to shift it alone.'),
      spotlight('brawn', 3, '{hero} pats it, the way you would pat a horse, and finds the side it leans on.'),
      say('{a} gets a shoulder under the left. {b} gets a shoulder under the right.'),
      check('shift', 'brawn', 2, { setback: 'roll', mixed: 'dust', clean: 'aside', flourish: 'float' }),
    ],
    roll: outcome('It moves! It keeps moving! It goes all the way down and into the pool, where it floats, and is at once a very popular island.', spare),
    dust: outcome('You chock it with kindling, an armful at a time, and walk it round. It sits down on the whole pile. It looks very comfortable.',
      { ...glass, flags: { 'short-kindling': 1 } }),
    aside: outcome('One, two, and on three it goes, with a sound like a very large biscuit. The path is clear. There are warm stones under it.', clean),
    float: outcome('You get it onto one corner, and it turns, slow as a dancer, and sits down out of the way, facing the view.', flourish(16)),
    end: [line('ch5-basil', 'It only wanted asking from both sides. Most of the big ones do.')],
  }),

  scene('ch5-n-glass-eye', 'The Unsigned Bowl', { ...meta, alt: 'A half-finished blue bowl on a cooling rack between two workshops.',
    yarn: 'The heroes fetched a bowl in secret. I have written it here where nobody will look.' }, {
    start: [
      line('ch5-ash', 'There is a bowl on the cooling rack. It is blue. Nobody makes blue. I need it fetched before anybody sees who did.'),
      line('ch5-ash', 'I know who did. I sweep up. I do not say.'),
      say('The rack stands in the yard between the two workshops. There is a window on the left. There is a window on the right.'),
      say('Both windows have a newt in them, each pretending to dust. {a} could be interesting over there. {b} has quiet paws.'),
      line('fray', '(Fray offers to be interesting. Fray is already being interesting.)'),
      check('fetch', 'finesse', 1, { setback: 'clink', mixed: 'label', clean: 'gone', flourish: 'under' }),
    ],
    clink: outcome('Clink. Two curtains drop shut. Two voices say, too fast, "I never saw a bowl." There is nothing left to be secret about.', spare),
    label: outcome('Got it. Somebody\'s price ticket has jumped from the rack to {b}. It says Seconds. {b} gets two offers before the next stop.', glass),
    gone: outcome('{a} asks the left window about dusting, at length. When anybody next looks, there is a warm ring on the rack and no bowl.', clean),
    under: outcome('Underneath, before the glass set, somebody has scratched two initials. They are not both the same person\'s.', flourish(16)),
    end: [line('ch5-ash', 'It is only half done. I think it is waiting for whoever does the other half.')],
  }),
];
