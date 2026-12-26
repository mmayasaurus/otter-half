import type { BanterSetDef, CampDef, PickListDef, QuestDef, SceneDef, TendingDef } from '@/kits/rpg-engine';
import { check, choice, give, goto, is, line, mats, opt, outcome, say, scene, set, unset } from '../shared/build';
import { inserts } from './beats';

const regionId = 'the-becalm';

export const camp: CampDef = {
  id: 'ch6-camp', regionId, banterSetId: 'ch6-banter', promptIds: ['ch6-k-same-order', 'ch6-k-day-off', 'ch6-k-routine'],
  vignettes: [
    { id: 'ch6-camp-1', text: 'No wind. The fire burns straight up, like a drawing of a fire. The smoke goes to exactly one place and stays there.' },
    { id: 'ch6-camp-2', text: 'The same berth as last time. There were others. You both walked past them to this one without discussing it.' },
    { id: 'ch6-camp-3', text: 'A deck with forty years of deck chairs, each one worn to the shape of somebody. You try a few. Two of them fit.' },
    { id: 'ch6-camp-4', text: 'The bakery roof, warm from underneath. You will both smell of bread until about Thursday. Nobody is complaining.' },
    { id: 'ch6-camp-5', text: 'The outer ring. You sit with your feet over the edge and watch the water not moving. It is very good at it.' },
    { id: 'ch6-camp-6', text: 'The middle of it. Everything goes round you, slowly, at a polite distance. The Kettle boils, for once, without being looked at.' },
    { id: 'ch6-camp-day-off', if: is('stayed', 1), text: 'A whole day in which nothing happens. You have breakfast, and then some more of it. There is a nap. It is the best day of the trip.' },
    { id: 'ch6-camp-breeze', withGuest: 'ch6-breeze', text: 'Breeze is holding one wing out over the fire, to feel the warm air go up. "And that is not wind either," Breeze says. "It is a lot to keep track of."' },
    { id: 'ch6-camp-barley', withGuest: 'ch6-barley', text: 'Barley has baked at the edge of the fire. It is the same loaf. You had wondered whether it would be, out here. It is a great relief.' },
    { id: 'ch6-camp-figurehead', withGuest: 'ch6-figurehead', text: 'The Figurehead has been propped up facing the fire. "To the front: fire," it says, softly. "Small. Lively. I would watch it all night. I shall."' },
  ],
};

export const banterSet: BanterSetDef = { id: 'ch6-banter', exchanges: [
  { lines: [['a', 'What day is it?'], ['b', 'The nice one.'], ['a', 'That was yesterday.'], ['b', 'It was good yesterday, too.']] },
  { lines: [['a', 'You always take that side.'], ['b', 'You always take the other one.'], ['a', 'That is why it works.']] },
  { b: 'dreamy', lines: [['a', 'What are you looking at?'], ['b', 'Nothing. There is such a lot of it here.'], ['a', 'Budge up.']] },
  { a: 'curious', lines: [['a', 'Do you think we could walk all the way round?'], ['b', 'Round what?'], ['a', 'I was hoping to find out on the way.']] },
  { a: 'fussy', lines: [['a', 'You have put the cup back in the wrong place.'], ['b', 'There are two places.'], ['a', 'And yet.']] },
  { b: 'bold', lines: [['a', 'It is very calm.'], ['b', 'I could shout something.'], ['a', 'You could.'], ['b', 'No. I will save it.']] },
  { a: 'wry', b: 'sunny', lines: [['a', 'Bread again.'], ['b', 'Bread again!'], ['a', 'We said the same thing, and I would like it noted that yours was better.']] },
  { b: 'steady', lines: [['a', 'Have you got the thing?'], ['b', 'Yes.'], ['a', 'I did not say what thing.'], ['b', 'It was the thing.']] },
] };

export const errandScenes: SceneDef[] = [
  scene('ch6-q-a-good-story', 'Half a Story', { regionId, kind: 'errand', est: 60,
    alt: 'A hermit crab in a ship\'s bell, holding an oar and looking expectant.',
    yarn: 'Barnaby wanted to be paid in story. I offered one of mine. Barnaby said it was all right, thank you.' }, {
    start: [
      line('barnaby-crank', 'I have an oar. Lovely oar. The price is one good story. I have had it with everybody\'s money and it never lasts.'),
      line('barnaby-crank', 'You two only have half each, by the look of you. That is how it goes with pairs. I will take it in two parts.'),
      goto('last-left', is('half-story', 1)),
      goto('first-left', is('half-story', 2)),
      say('One of you tells the start and one of you tells the finish. Whichever you pick, the other Tender gets the one that is left.'),
      choice('half', 'either', [
        opt('first', 'Tell the start', 'first', { set: [['half-story', 1]] }), opt('last', 'Tell the finish', 'last', { set: [['half-story', 2]] }),
      ]),
    ],
    // The half that is left once the other Tender has been: nothing to choose, and it says why.
    'first-left': [line('barnaby-crank', 'I have had the finish off the other one. Everybody got biscuits. Who is everybody? Start at the start.'), goto('first')],
    'last-left': [line('barnaby-crank', 'I have had the start off the other one. It stopped at the good part. I have not slept. Go on.'), goto('last')],
    first: [
      say('You tell the start. There is a wet dog of a morning, and a rope, and somebody you did not know very well yet. You stop at the good part.'),
      line('barnaby-crank', 'You cannot stop there. Oh, you can. That is horrible. Go on, be off, and send me the other one.', is('half-story', 1)),
      line('barnaby-crank', 'So that is who had the rope! And that is where the dog came from! It is a different story now. It is better.', is('half-story', 2)),
      goto('end'),
    ],
    last: [
      say('You tell the finish. How it came out all right, more or less, and who had the biscuits. You say nothing at all about how it began.'),
      line('barnaby-crank', 'So they had it with them the entire time? Had what? No. Do not tell me. I want it from the other one.', is('half-story', 2)),
      line('barnaby-crank', 'So they had it with them the entire time! All the way from the start! I will sleep tonight, thank you.', is('half-story', 1)),
      goto('end'),
    ],
    end: [say('Barnaby writes a chit for half an oar. It says which half. It is not the half you would have picked.')],
  }),

  scene('ch6-q-a-good-story-both', 'The Whole Story', { regionId, kind: 'errand', est: 45,
    alt: 'Three stools pulled up round a ship\'s bell, and an oar leaning on it.',
    yarn: 'The two halves did not match. Everyone agreed that this was the best part.' }, {
    start: [
      line('barnaby-crank', 'I have put them end to end. In the first half it is raining. In the second half it has been sunny for a week.'),
      say('You look at each other. It was raining. It was also, now you think of it, rather sunny.'),
      choice('settle', 'alternate', [opt('rain', 'It was raining', 'rain'), opt('sun', 'It was sunny', 'sun')]),
    ],
    rain: [line('hero-a', 'It was raining. You had your hood up.'), line('hero-b', 'I had my hood up because of the sun.'), goto('end')],
    sun: [line('hero-b', 'It was sunny. You said so at the time.'), line('hero-a', 'I was being nice about the rain.'), goto('end')],
    end: [
      line('barnaby-crank', 'Stop, stop. That is it. That is the good bit. Paid in full. Here is your oar.'),
      say('It is a very good oar. It has a small dent in it. Barnaby says that is a different story, and costs more.'),
    ],
  }),

  // Choice only, no check, full reward: nothing happens in it, on purpose (spec 6.3).
  scene('ch6-q-long-way-round', 'The Long Way Round', { regionId, kind: 'errand', est: 60,
    alt: 'Two paths along a row of moored ships. One of them is much longer.',
    yarn: 'The heroes took the long way round. Nothing happened. I have given it a whole page.' }, {
    start: [
      line('ch6-gale', 'Would you take this to the bakery? It is a note. It says "Thank you for the bread". There is no hurry.'),
      say('The bakery is three ships along. It is also, if you go the other way, thirty-seven ships along.'),
      line('ch6-gale', 'I do not mind which. The bread has been thanked before.'),
      say('It is a mild, bright, unremarkable afternoon.'),
      choice('way', 'alternate', [opt('hulls', 'Along the hulls', 'hulls'), opt('rails', 'Along the rails', 'rails')]),
    ],
    hulls: [
      say('You go along at the waterline. There are thirty-seven names painted on thirty-seven bows. You read them to each other. One is called Nearly There.'),
      goto('end'),
    ],
    rails: [
      say('You go along the top, deck to deck. Someone is mending a chair. Someone is asleep with a hat on. Someone gives you each a plum.'),
      goto('end'),
    ],
    end: [
      say('Neither of you says anything in particular. After a while you notice you have been in step since about the tenth ship.'),
      line('ch6-barley', 'Oh, that is kind. Tell Gale it was no trouble. Take your time.'),
      line('hero-a', 'Which way back?'),
      line('hero-b', 'The long one.'),
    ],
  }),

  scene('ch6-q-second-verse', 'Second Verse', { regionId, kind: 'errand', est: 60,
    alt: 'Four musicians and one empty music stand.',
    yarn: 'The band has four songs now. I asked if they were nervous. They said, in what order?' }, {
    start: [
      line('ch6-barley', 'The band would like a fourth song. They have wanted one since before I was here. They just did not want to seem as if they were asking.'),
      say('Four musicians look at you, and at the floor, and at you. The fiddler has brought a cushion for whoever is going to teach them.'),
      line('hero-b', 'We only know the one we hum.'),
      line('hero-a', 'We hum one?'),
      line('hero-b', 'While we are doing the dishes.'),
      choice('how', 'alternate', [opt('slow', 'Teach it slowly', 'slow'), opt('loud', 'Teach it loudly', 'loud')]),
    ],
    slow: [say('You go a line at a time. By the third line the accordion has shut both eyes. By the fifth, somebody has had to go and stand outside.'), goto('end')],
    loud: [say('You start in two different keys, and the band, being polite, learns both. It turns out that is what it had always needed.'), goto('end')],
    end: [
      give({ flags: { 'fourth-song': 1 } }),
      say('They play it through once, all of it, without stopping. Then they put down the instruments very carefully, as if they might spill.'),
      line('ch6-barley', 'What is it called? No, do not. Let me have it without a name for a bit.'),
    ],
  }),

  scene('ch6-q-wind-small-one', 'Wind, Small, One', { regionId, kind: 'errand', est: 60,
    alt: 'A jar on a string, held out over still water on a long pole.',
    yarn: 'We went out to catch a breeze. We took a jar. I had thought it would need a bigger jar.' }, {
    start: [
      line('ch6-breeze', 'If there is such a thing, then it can go in a jar, and I can look at it. That is only fair.'),
      line('ch6-gale', 'You had that extra day with us, so you will know where it is quiet. A breeze likes it quiet.', is('stayed', 1)),
      line('ch6-gale', 'You went and looked at the current, so you will know where the edge is. A breeze likes an edge.', is('stayed', 2)),
      say('At the very edge of the calm there is a place where the water has a crease in it. Something small is going back and forth there, like a cat.'),
      say('{a} holds the pole. {b} has the lid. It comes up to the jar, and has a look, and goes away, and comes back.'),
      check('catch', 'finesse', 1, { setback: 'hat', mixed: 'hair', clean: 'lid', flourish: 'two' }),
    ],
    hat: outcome('It gets in the jar. It gets out of the jar. It takes both your hats for a walk, and brings them back on the wrong heads. Then it gets in the jar.', { mats: { 'weathered-plank': 1 } }),
    hair: outcome('Got it! It ruffled {a} on the way in, though, every which way, and that is how {a} will be looking until the next stop.', { mats: { 'spare-line': 1 } }),
    lid: outcome('You hold still, both of you, until it forgets to be shy. It curls up in the bottom of the jar. {b} puts the lid on like tucking somebody in.', { mats: { 'spare-line': 1 } }),
    two: outcome('It gets in. Then another one, smaller, comes running up and gets in, too. You had not thought of there being two. You make holes in the lid.', { mats: { 'spare-line': 2 } }),
    end: [line('ch6-breeze', 'It is in there? It is just going round and round. Oh. It is like us. Can I let it out? I have looked at it now.')],
  }),

  scene('ch6-q-departures-one', 'Departures: One', { regionId, kind: 'errand', est: 60,
    alt: 'A very small dinghy with its painter tied in a great many knots.',
    yarn: 'A dinghy went out and came back. It took eleven minutes. There was bunting.' }, {
    start: [
      line('ch6-gale', 'There is a dinghy who would like to go. Not far. And come back. It is the "and come back" that it wants to be sure of.', is('stayed', 1)),
      line('ch6-gale', 'You are people who go and look. There is a dinghy who would like to be one. Not far. And then come back.', is('stayed', 2)),
      say('It is a very small dinghy. It has tied itself to the pier with nine separate knots. It is shaking, which makes little rings.'),
      line('hero-a', 'What would help?'),
      say('It nudges a bit nearer, and bumps your foot, and backs away, and waits.'),
      choice('help', 'alternate', [
        opt('line', 'A long, long line', 'rope'), opt('along', 'Row alongside', 'along'), opt('lamp', 'Leave a lamp lit', 'lamp'),
      ]),
    ],
    rope: [say('You tie on every bit of line you have. It goes out as far as that. It gives a small tug. You give one back. It stays out there quite a while.'), goto('end')],
    along: [say('You row beside it, not too close. After a bit you drop back a length, and then two. It does not notice. Then it does, and keeps going.'), goto('end')],
    lamp: [say('You hang a lamp on the end of the pier, and sit down under it, and say you will be here. It looks back at the lamp nine times. Then eight.'), goto('end')],
    end: [
      say('It comes in too fast and bangs into the pier and is extremely pleased with itself. It wants to know if it can go again.'),
      line('hero-b', 'Go on, then. We are not going anywhere.'),
      line('ch6-gale', 'Departures: one. Arrivals: one. I have never had a day like it.'),
    ],
  }),
];

const arrived = set('arrived');
const run = (defId: string) => ({ k: 'run' as const, kind: 'scene' as const, defId });
export const quests: QuestDef[] = [
  { id: 'ch6-q-a-good-story', chapterId: 'ch6', title: 'A Good Story', giver: 'barnaby-crank', requires: arrived,
    blurb: 'Barnaby has an oar, and will only take a story for it. You have half of one each.',
    steps: [
      { id: 'halves', text: 'Each of you tells Barnaby half of a story.', goal: { k: 'both', act: 'ch6-q-a-good-story' } },
      { id: 'whole', text: 'Hear how it went when it was put together.', by: 'either', goal: run('ch6-q-a-good-story-both') },
    ],
    give: { xp: 30, mats: { 'spare-line': 3 } } },
  { id: 'ch6-q-long-way-round', chapterId: 'ch6', title: 'The Long Way Round', giver: 'ch6-gale', requires: arrived,
    blurb: 'A note to deliver, three ships along. Or thirty-seven, if you turn left.',
    steps: [{ id: 'note', text: 'Take the note to the bakery, the slow way.', goal: run('ch6-q-long-way-round') }],
    give: { xp: 15, mats: { 'spare-line': 2 } } },
  { id: 'ch6-q-second-verse', chapterId: 'ch6', title: 'Second Verse', giver: 'ch6-barley', requires: arrived,
    blurb: 'The band knows three songs. It has been thinking about a fourth for some time.',
    steps: [{ id: 'teach', text: 'Teach the band a song.', goal: run('ch6-q-second-verse') }],
    give: { xp: 15, mats: { 'weathered-plank': 2 } } },
  { id: 'ch6-q-wind-small-one', chapterId: 'ch6', title: 'Wind, Small, One', giver: 'ch6-breeze', requires: set('stayed'),
    blurb: 'Breeze will believe in wind when it has been in a jar. This seems reasonable.',
    steps: [
      { id: 'line', text: 'Find 2 spare line to hang the jar from.', goal: { k: 'collect', materialId: 'spare-line', n: 2 } },
      { id: 'jar', text: 'Catch one small breeze.', goal: run('ch6-q-wind-small-one') },
    ],
    give: { xp: 20, mats: { 'weathered-plank': 3 } } },
  { id: 'ch6-q-departures-one', chapterId: 'ch6', title: 'Departures: One', giver: 'ch6-gale', requires: set('stayed'),
    blurb: 'A nervous dinghy would like to go somewhere, and would like it to be a round trip.',
    steps: [{ id: 'pier', text: 'See the dinghy off. And in again.', goal: run('ch6-q-departures-one') }],
    give: { xp: 15, mats: { 'spare-line': 2 } } },
];

const tendMeta = { regionId, kind: 'tending', est: 40 };
export const tendingScenes: SceneDef[] = [
  scene('ch6-tend-1', 'Arrivals', { ...tendMeta, alt: 'A turtle on a pier with a small flag, watching a sail come in.',
    yarn: 'A boat came to the Becalm. Gale was thrilled. You could tell, because Gale blinked.' }, {
    start: [
      ...inserts,
      say('A sail comes in on the new curl of the current. The whole town has found a reason to be on this side of it.'),
      line('ch6-gale', 'Arrivals: three. And one of them brought a cake. I have had to rule another column.'),
      line('ch6-gale', 'And you. Teatime, near enough. I had the kettle on.', is('pace', 1)),
      line('ch6-gale', 'And you. The berth has been aired. It was Friday, so I aired it.', is('pace', 2)),
      line('ch6-gale', 'And you. I asked the wind. It said "soon". It was quite right.', is('pace', 3)),
      say('The visitors ask how long they can stay. Gale opens the log, and thinks about it, and gives them the pen.'),
      mats('spare-line', 2),
    ],
  }),
  scene('ch6-tend-2', 'Fourth Song', { ...tendMeta, alt: 'A band on a hatch cover, with four sheets of music on the stand.',
    yarn: 'I have learned all the words. There are not any. I have learned all of them anyway.' }, {
    start: [
      say('The band is on the hatch. It is not even Tuesday.'),
      line('ch6-barley', 'They play yours last, so that people will have it on the way home. I heard the cat doing it.', set('fourth-song')),
      line('ch6-barley', 'They have a fourth one now. It is the second one, but backward. They are so proud. It is really not bad.', unset('fourth-song')),
      say('In the middle of it the drummer does something that is not in it, and looks up, horrified. Everyone else does it too.'),
      line('hero-b', 'Was that a mistake?'),
      line('hero-a', 'Not any more.'),
      line('fray', '(Fray has been given a very small triangle, and is waiting for its moment.)'),
      say('Fray\'s moment comes.'),
      mats('spare-line', 1), mats('weathered-plank', 1),
    ],
  }),
  scene('ch6-tend-3', 'The Other Loaf', { ...tendMeta, alt: 'Two loaves on a sill. One of them is a slightly surprising color.',
    yarn: 'Barley made the other loaf. I had a slice of each. I am not able to discuss it yet.' }, {
    start: [
      say('There are two loaves on the bakery sill. One is the loaf. The other one is a slightly surprising color, and has seeds on it.'),
      line('ch6-barley', 'I had the recipe in a drawer. I thought, what if it is not as good? And then I thought, well, there is the other one.'),
      say('It is not as good. It is quite different. You both reach for a second slice, to make certain, and bump paws.'),
      line('ch6-barley', 'So I will do this one on Thursdays. And that one on every day. Including Thursdays.'),
      say('On the wall, under the menu\'s one line, somebody has written a second line, in pencil. It says: "Ask".'),
      mats('weathered-plank', 2),
    ],
  }),
];
export const tending: TendingDef[] = tendingScenes.map((s) => ({ id: s.id, chapterId: 'ch6', sceneId: s.id, weight: 1 }));

export const pickList: PickListDef = { id: 'ch6-bunk', title: 'The spare bunk', options: [
  { id: 'ch6-breeze', label: 'Breeze Lanyard', blurb: 'Would like to see some weather. Any weather. Will be thrilled by the draft under the door.' },
  { id: 'ch6-barley', label: 'Barley Sheet', blurb: 'One loaf, every morning, on the sill. You will never once have to wonder.' },
  { id: 'ch6-figurehead', label: 'The Figurehead', blurb: 'Would like a window. Will tell you what is out of it, on the hour, in a lovely voice.' },
] };
