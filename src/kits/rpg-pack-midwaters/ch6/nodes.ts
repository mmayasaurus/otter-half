import type { Bundle, SceneDef } from '@/kits/rpg-engine';
import { check, choice, line, opt, outcome, say, scene, spotlight } from '../shared/build';

const meta = { regionId: 'the-becalm', kind: 'node', est: 60 };
const plank = { mats: { 'weathered-plank': 1 } };
const spare = { mats: { 'spare-line': 1 } };
const clean = { mats: { 'spare-line': 2 } };
/** A flourish: the clean reward and one roll of the region's cache table. */
const flourish = (level: number): Bundle => ({ ...clean, loot: [{ tableId: 'ch6-loot-cache', level }] });
/** The other kind: the clean reward and a page of the old logbook. */
const page = (id: string): Bundle => ({ ...clean, codex: [{ kind: 'legend', id }] });

export const nodes: SceneDef[] = [
  scene('ch6-n-tuesday', 'It Is Tuesday Again', { ...meta, alt: 'Two chairs with ribbons on them, in front of a small band.',
    yarn: 'The heroes judged the concert. There was one entry. It was very close.' }, {
    start: [
      line('ch6-gale', 'It is Tuesday, so there is a concert, and a concert needs judges. You have not done it before. That is a great help.'),
      say('There are two chairs with ribbons on. There is one band. There has only ever been one band.'),
      say('They play the first song, and the second song, and the third song. Then they look at you, and nobody breathes.'),
      line('ch6-barley', 'They took it very hard the year they came second.'),
      say('{a} has the card with the numbers on. {b} has the pencil. The drummer has shut both eyes.'),
      check('verdict', 'heart', 1, { setback: 'seven', mixed: 'ribbon', clean: 'good', flourish: 'verse' }),
    ],
    seven: outcome('You hold up the card. It is upside down, so the nine is a six. There is a gasp. There has never been a six. They ask you to sign it.', plank),
    ribbon: outcome('First place. In the excitement the ribbon is pinned on {b}, and the pin is stuck. {b} is Best Band, and has to wave to people all afternoon.', spare),
    good: outcome('{a} says which part of the second song was the good part. The fiddler has thought so, too, for years, and never liked to say.', clean),
    verse: outcome('You ask for it again. Nobody has ever asked for it again. They have to go off and talk about whether they know it.', flourish(17)),
    end: [line('ch6-gale', 'Same time next week. I say that every week. It has always been true.')],
  }),

  scene('ch6-n-the-usual', 'The Usual', { ...meta, alt: 'A bakery counter with one loaf on it and a short, patient queue.',
    yarn: 'The heroes ordered something else. I had to sit down to write it.' }, {
    start: [
      say('Barley\'s bakery is in the galley of the third ship along. There is a menu. It has one line on it.'),
      line('ch6-barley', 'The usual?'),
      line('hero-a', 'What else is there?'),
      say('The queue stops talking. A spoon is put down.'),
      line('ch6-barley', 'Nobody has asked that. Hang on. I am not upset. I am finding out if I am upset.'),
      check('order', 'wits', 0, { setback: 'usual', mixed: 'crumb', clean: 'heel', flourish: 'toast' }),
    ],
    usual: outcome('You explain at such length that by the end you have ordered the usual, twice, and thanked everyone. Barley says it was a lovely chat.', plank),
    crumb: outcome('"The usual, but sliced the other way." It is a sensation. {b} is dusted with flour in the rush, and stays Slightly Crusty until the next stop.', spare),
    heel: outcome('"What do you have?" says {b}. Barley has the heel, warm, with salt. Barley has never told anyone. By noon there is a queue for heels.', clean),
    toast: outcome('You hold a slice over the lamp. The whole queue leans in. Barley looks at the brown side for a long while. "Well," says Barley.', flourish(17)),
    end: [line('ch6-barley', 'It is still the same loaf, mind.'), line('hero-a', 'It is a very good loaf.'), line('hero-b', 'Same again tomorrow, please.')],
  }),

  scene('ch6-n-rowing-club', 'The Rowing Club', { ...meta, alt: 'Six boats rowing in a neat ring around a buoy with a flag.',
    yarn: 'They row in a circle on purpose. It is quite a different thing from rowing in a circle.' }, {
    start: [
      say('Six boats are rowing round a buoy in a perfect ring. On the seventh lap they wave. On the eighth they have saved you a place.'),
      line('ch6-breeze', 'It is the rowing club. They do forty laps and then they have soup. Nobody has ever won. I asked.'),
      say('It is one oar each. If you pull even, you hold the curve. If you do not, you visit the other boats.'),
      say('{a} takes port. {b} takes starboard. The boat in front calls the stroke in a very gentle voice.'),
      spotlight('brawn', 3, '{hero} finds the rhythm so fast that two boats drop in alongside, to be near it.'),
      check('row', 'brawn', 1, { setback: 'middle', mixed: 'oar', clean: 'forty', flourish: 'wave' }),
    ],
    middle: outcome('You spiral gracefully inward and arrive at the buoy. Nobody has ever reached the buoy. There is a small brass plaque on it. It says "Well done".', plank),
    oar: outcome('Forty laps! On the last of them one of your oars gives a sigh and drifts off to join the club full time. It looks happy.',
      { ...spare, flags: { 'short-oar': 1 } }),
    forty: outcome('Forty laps, and you could not say afterward which of you was steering. The soup is leek.', clean),
    wave: outcome('Somewhere around lap thirty the seven boats make one long wave between them, and it rolls out across the flat. The whole town comes to look at it.', flourish(17)),
    end: [line('ch6-breeze', 'Next week they are going round the other way. People have been quite brave about it.')],
  }),

  scene('ch6-n-weather-report', 'Weather Report', { ...meta, alt: 'A young tern with a notebook, looking doubtfully at the sky.',
    yarn: 'Breeze does not believe in wind. The heroes tried to show some. I felt for them. It is hard to point at.' }, {
    start: [
      line('ch6-breeze', 'So it is air. But it goes. Goes where?'),
      line('hero-b', 'Along.'),
      line('ch6-breeze', 'And you cannot see it, and it pushes you over, and people go out in it on purpose. You do hear how that sounds.'),
      line('hero-a', 'It is better when you are in it.'),
      say('You have a kitbag, a flat sea, and a very fair-minded audience of one.'),
      say('{a} has found a towel. {b} has found the lid of the kettle. You look at each other. It is worth a try.'),
      line('fray', '(Fray volunteers to be blown about, and has to do most of it itself.)'),
      check('show', 'wits', 2, { setback: 'soup', mixed: 'sail', clean: 'hat', flourish: 'feather' }),
    ],
    soup: outcome('You flap everything you own. A gull asks if you need help. Breeze writes: "Wind is when two people are very keen." It is not far off.', plank),
    sail: outcome('It works! For a second! Breeze wants to look at it properly, and goes off with your jar, in case some is still in there. You have the lid.',
      { ...spare, flags: { 'short-jar': 1 } }),
    hat: outcome('One big slow sweep with the towel, together. Breeze\'s notebook turns a page. All three of you look at it. It turns another.', clean),
    feather: outcome('You blow, both of you, softly, from each side. One loose feather lifts off Breeze\'s wing, and turns in the air, and stays there.', flourish(18)),
    end: [line('ch6-breeze', 'I am not saying I believe you. I am saying that I have put a question mark.')],
  }),

  scene('ch6-n-one-way-wheel', 'The One Way Wheel', { ...meta, alt: 'A big ship\'s wheel, worn smooth all along one side of every spoke.',
    yarn: 'There was a wheel that only went left. It is very well traveled, in its way.' }, {
    start: [
      say('In the oldest ship there is a wheel that only turns to port. Every spoke is worn smooth on the one side and like new on the other.'),
      line('ch6-gale', 'It was stiff to starboard, so they went to port. It is quicker to go all the way round than to have the argument.'),
      line('ch6-gale', 'It has done that for so long that it thinks it is the direction.'),
      say('There is a pin in the hub. {a} could ease it. {b} could keep the wheel talking, so to speak, a spoke at a time.'),
      spotlight('finesse', 3, '{hero} lays an ear against the hub and nods, slowly, as if being told something.'),
      check('ease', 'finesse', 2, { setback: 'left', mixed: 'grease', clean: 'click', flourish: 'hub' }),
    ],
    left: outcome('You ease it perfectly. It now goes to port twice as fast. {b} goes with it for a turn and a half, and gets off looking thoughtful.', plank),
    grease: outcome('One click to starboard! And a great deal of old grease. {a} leaves a paw print on everything from here to the next stop.', spare),
    click: outcome('A turn to port, a breath, and half a spoke back. Click. It holds. It does it again without being asked.', clean),
    hub: outcome('The hub comes open like a locket. There is a folded page in it, out of a logbook, in a hand you know.', page('ch6-hh-6')),
    end: [line('ch6-gale', 'Starboard. Well. I will need to have the sign repainted. It only has the one arrow.')],
  }),

  scene('ch6-n-figurehead', 'The Other Horizon', { ...meta, alt: 'A carved heron on the bow of an old ship, staring out to sea.',
    yarn: 'We showed the Figurehead the other horizon. It narrated for an hour. I have only put the highlights.' }, {
    start: [
      line('ch6-figurehead', 'To the west: sea. To the west of that: more. I say so every hour. Somebody ought to.'),
      line('ch6-figurehead', 'I am told there is an east. I do not like to make a fuss. I only wondered if it had anything in it.'),
      say('It is carved out of one tree and bolted to a ship. The bolts are old. The Figurehead has had its chin up for forty years.'),
      say('{a} takes the base. {b} gets a shoulder in under the wing. It will want turning as if it were asleep.'),
      line('fray', '(Fray ties itself on as a safety line, and then as a scarf.)'),
      check('turn', 'brawn', 2, { setback: 'round', mixed: 'varnish', clean: 'east', flourish: 'wing' }),
    ],
    round: outcome('You turn it so carefully that you go all the way round. "Ah!" says the Figurehead. "The east! It is just like the west!" You try again.', plank),
    varnish: outcome('East! You lever the last inch with an oar. The Figurehead has not held anything in forty years, and does not give the oar back.',
      { ...spare, flags: { 'short-oar': 1 } }),
    east: outcome('A quarter turn, a rest, a quarter turn. The Figurehead does not say anything for a whole minute. "There is a town in it," it says.', clean),
    wing: outcome('As it comes round, a small hatch opens under one wing. Two people once kept a page there, out of the wet.', page('ch6-hh-7')),
    end: [line('ch6-figurehead', 'To the east: washing. A cat. Somebody waving. I am going to need a longer hour.')],
  }),

  scene('ch6-n-sitting-out', 'Sitting One Out', { ...meta, alt: 'A row of deck chairs, two of them empty, and a sleepy snarl of rope on the gangway.',
    yarn: 'There was something in the way. The heroes sat down until it was not. I have never been so proud.' }, {
    start: [
      say('A small Rerun has got itself wound round the gangway. It goes left, it goes right, it goes left. There is no getting past.'),
      line('ch6-barley', 'It does that. It stops on its own, round about when you have finished minding.'),
      say('There are two empty deck chairs. They have been put out facing the water, a hand\'s width apart.'),
      line('hero-a', 'We could talk to it.'),
      line('hero-b', 'We could sit down.'),
      choice('wait', 'either', [opt('sit', 'Sit and wait', 'sat'), opt('talk', 'Have a word', 'talk')]),
    ],
    talk: [
      say('You crouch down, one on each side of it. It goes left. {a} is there. It goes right. {b} is there. It looks from one to the other.'),
      check('word', 'heart', 1, { setback: 'dance', mixed: 'hum', clean: 'sat', flourish: 'nap' }),
    ],
    dance: outcome('Left, right, left. After a while all three of you are doing it. Somebody on the next ship starts clapping. It is, you are told, a good one.', plank),
    hum: outcome('It lets you by. It has hummed at {a} the entire time, though, and at the next stop {a} is still humming it. There are harmonies now.', spare),
    sat: outcome('Nobody is counting. The water does nothing, beautifully. When you next look round, the gangway is clear, and there is a biscuit on it.', clean),
    nap: outcome('You run out of things to say to it, and that turns out to be what it wanted. It falls asleep on both your feet at once.', flourish(18)),
    end: [line('ch6-barley', 'There you are. Keep the chairs. I will put them out again tomorrow, the same way round.')],
  }),

  scene('ch6-n-kite', 'One Small Breeze', { ...meta, alt: 'A bright patched kite lying on a deck beside an empty jar.',
    yarn: 'The kite went up. It went up nine feet. It was the highest thing I have ever seen.' }, {
    start: [
      line('ch6-breeze', 'This is not a kite. It is a flat bird. I found it. All right. It is a kite. I made it. Do not tell anyone, in case it is silly.'),
      say('It is patched out of old signal flags. If you know the code, it says "Yes" and "Lunch" and "Come alongside".'),
      say('You have one jar, and in the jar there is one small breeze, saved from the crossing. It is about enough for a sneeze.'),
      say('{a} takes the string. {b} takes the lid. You will get exactly one go.'),
      line('ch6-breeze', 'If it does not work, I would like us to say that it was meant to do that.'),
      check('launch', 'finesse', 1, { setback: 'soup', mixed: 'jar', clean: 'up', flourish: 'higher' }),
    ],
    soup: outcome('The lid comes off early. The breeze goes up {b}\'s sleeve, round the back, and out at the collar. It is a small, private triumph.', plank),
    jar: outcome('Up it goes! The jar rolls the other way, over the side, with a plop. You are left with the lid, and a tern who cannot speak.',
      { ...spare, flags: { 'short-jar': 1 } }),
    up: outcome('Lid, string, now. It lifts, and shakes itself, and stands on the air over the deck. "Yes", it says. "Lunch." "Come alongside."', clean),
    higher: outcome('It goes up, and then a bit more air comes from somewhere. It was not in the jar. All three of you turn round to see where it came from.', flourish(18)),
    end: [line('ch6-breeze', 'It was meant to do that. It was! It was meant to do exactly that!')],
  }),
];
