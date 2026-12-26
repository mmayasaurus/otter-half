import type { BanterSetDef, CampDef, PickListDef, QuestDef, SceneDef, TendingDef } from '@/kits/rpg-engine';
import { check, choice, goto, is, line, mats, opt, outcome, say, scene, set, unset } from '../shared/build';
import { inserts } from './beats';

const regionId = 'emberglass-springs';

export const camp: CampDef = {
  id: 'ch5-camp', regionId, banterSetId: 'ch5-banter', promptIds: ['ch5-k-one-degree', 'ch5-k-slippers', 'ch5-k-warmed-up'],
  vignettes: [
    { id: 'ch5-camp-1', text: 'Camp is a rock pool. You are both in it up to the chin. It is nearly warm. If nobody moves, it is very nearly warm.' },
    { id: 'ch5-camp-2', text: 'The glass kilns, banked for the night. They tick as they cool. The Kettle ticks back, to be sociable.' },
    { id: 'ch5-camp-3', text: 'A black-sand beach under the stars. The Kettle has heard there are hot springs here that do its job for nothing. It is sulking.' },
    { id: 'ch5-camp-4', text: 'The Simmer\'s back room. {a} has been given the good chair and a score of nine. {b} has been given a stool and the benefit of the doubt.' },
    { id: 'ch5-camp-5', text: 'The Steep\'s back room. {b} has the seat by the stove. {a} may sit too, provided nobody mentions the establishment opposite.' },
    { id: 'ch5-camp-6', text: 'Up at the vents it is actually hot. You toast bread on a rock. Neither of you says that you could just live here. It is noted anyway.' },
    { id: 'ch5-camp-basil', withGuest: 'ch5-basil', text: 'Basil has warmed one side by the fire, and is turning over now, to be fair to the other.' },
    { id: 'ch5-camp-ash', withGuest: 'ch5-ash', text: 'Ash made two cups for tonight. They are bottles. You drink your tea out of bottles. It tastes of tea and effort.' },
    { id: 'ch5-camp-front', withGuest: 'ch5-le-lukewarm-front', text: 'The small warm front has settled over the bedrolls like an extra blanket. It asks, by getting slightly foggy, whether that is all right.' },
  ],
};

export const banterSet: BanterSetDef = { id: 'ch5-banter', exchanges: [
  { lines: [['a', 'Is it warm to you?'], ['b', 'It is not cold to me.'], ['a', 'That is not what I asked.'], ['b', 'No. I noticed that, as I said it.']] },
  { a: 'sunny', lines: [['a', 'It is getting warmer!'], ['b', 'We got out ten minutes ago.'], ['a', 'It is getting warmer out here, too!']] },
  { lines: [['a', 'You have my slippers.'], ['b', 'You have mine.'], ['a', 'Shall we swap?'], ['b', 'I have only just got them how I like them.']] },
  { b: 'wry', lines: [['a', 'What did your house say about my house?'], ['b', 'Nothing. For an hour and a half.']] },
  { a: 'steady', lines: [['a', 'I brought two towels.'], ['b', 'Whose?'], ['a', 'Mine. Both of them. I have been caught out before.']] },
  { b: 'curious', lines: [['a', 'Do not put your head under.'], ['b', 'There is a fish down there with a little towel.'], ['a', 'Is there?'], ['b', 'There could be. I would like to go back and check.']] },
  { a: 'fussy', b: 'gentle', lines: [['a', 'They have hung those towels in no order at all.'], ['b', 'They are in order of who was here first.'], ['a', 'How can you tell?'], ['b', 'I asked the towels\' owner. We had a nice chat.']] },
  { a: 'bold', lines: [['a', 'I am going in. All at once.'], ['b', 'It is ankle deep.'], ['a', 'Then I am going in all at once twice.']] },
] };

export const errandScenes: SceneDef[] = [
  scene('ch5-q-warm-regards', 'Warm Regards', { regionId, kind: 'errand', est: 60,
    alt: 'A folded blanket on a bridge, exactly halfway across.',
    yarn: 'A blanket went back and forth six times. It has now traveled further than I have.' }, {
    start: [
      say('A knitted blanket was left on the Simmer\'s step, with a note: "Yours, I think." Saffron sends you across with it: "Theirs, I think."'),
      say('Juniper sends you back with it. Then Saffron does. By the fourth crossing, the blanket is warmer than the pool.'),
      line('ch5-juniper', 'It is a perfectly good blanket. One simply has no idea who made it. Out of green wool. In the winter. For somebody.'),
      line('ch5-saffron', 'Ten out of ten, whoever it was. I have just remembered I never said thank you. To whoever it was.'),
      say('You are both on the bridge, holding a corner each. It is getting late. Somebody could be helped to say something.'),
      line('hero-a', 'We could just tell them.'),
      line('hero-b', 'They know. That is not the trouble.'),
      choice('own', 'alternate', [
        opt('saffron', 'Nudge Saffron', 'saffron', { set: [['blanket', 1]] }),
        opt('juniper', 'Nudge Juniper', 'juniper', { set: [['blanket', 2]] }),
        opt('both', 'Drop it and see', 'both', { set: [['blanket', 3]] }),
      ]),
    ],
    saffron: [line('ch5-saffron', 'It was mine. It was given to me and I sent it back in a temper, and I have been cold ever since. There. Out of ten? Two.'), goto('end')],
    juniper: [line('ch5-juniper', 'I made it. It took a winter. The establishment oppo... Saffron. Saffron feels the cold.'), goto('end')],
    both: [say('It falls toward the water. There are two splashes. They come up with an end each, and neither of them lets go first.'), goto('end')],
    end: [say('The blanket stays on the bridge that night. In the morning it is hanging over the middle of the rail, to dry, on nobody\'s side.')],
  }),

  scene('ch5-q-leaflet-drop', 'Leaflet Drop', { regionId, kind: 'errand', est: 60,
    alt: 'A sea lion with a stack of leaflets and a red pencil, standing very straight.',
    yarn: 'I checked the Company\'s leaflets for spelling. I found nine mistakes. Then I was told which nine were not.' }, {
    start: [
      line('sorrel-quay', 'You were good enough to hear me out. I have a favor to ask that is, I am afraid, about commas.', is('heard-sorrel', 1)),
      line('sorrel-quay', 'You declined very nicely. I thought: there are two people who read to the end. I have a favor to ask.', is('heard-sorrel', 2)),
      line('sorrel-quay', 'We have not talked properly yet. I find proofreading is a good way to start. One learns a great deal.', unset('heard-sorrel')),
      say('The leaflet says: "Tired of mooring? Cut lose." Then: "No strings, no knots, no bother, no won waiting up."'),
      line('hero-a', 'It is very persuasive.'),
      line('hero-b', 'It is very nearly spelled.'),
      line('sorrel-quay', 'Two thousand of them. I wrote it in one evening. I would be obliged if you did not say it shows.'),
      check('proof', 'wits', 1, { setback: 'worse', mixed: 'ink', clean: 'neat', flourish: 'margin' }),
    ],
    worse: outcome('You fix "lose". You fix "won". You fix a third thing, and it now says "Cut loose. No one, no bother." Sorrel reads it for a long time.', { mats: { 'spare-line': 1 } }),
    ink: outcome('All corrected, and the ink is not dry, and {a} leaned on it. Read backward, {a} says "No Strings" until somebody finds the soap.', { mats: { 'tumbled-glass': 1 } }),
    neat: outcome('Two words, one comma, done. Sorrel checks it, and thanks you, and squares the stack so its edges line up exactly.', { mats: { 'tumbled-glass': 1 } }),
    margin: outcome('You put a small pencil mark by "no one waiting up", and no comment. When the leaflets go out, that line is not on them.', { mats: { 'tumbled-glass': 2 } }),
    end: [line('sorrel-quay', 'One does miss having somebody read a thing over. Well. Mind the step. It is damp.')],
  }),

  scene('ch5-q-half-a-recipe', 'Half a Recipe', { regionId, kind: 'errand', est: 60,
    alt: 'Two recipe cards torn from one page, in two different kitchens.',
    yarn: 'The bath salts recipe is in two halves. I tasted one. It was the half with the soap.' }, {
    start: [
      line('ch5-basil', 'The old bath salts. You came out of them feeling as if somebody had ironed you. The recipe is torn in half. You will guess where the halves are.'),
      line('ch5-basil', 'They will not give both to one person. That would be showing trust.'),
      goto('steep-left', is('half-recipe', 1)),
      goto('simmer-left', is('half-recipe', 2)),
      say('One Tender, one kitchen, one half. Whichever kitchen you take, the other Tender gets the one that is left.'),
      choice('kitchen', 'either', [
        opt('simmer', 'The Simmer kitchen', 'simmer', { set: [['half-recipe', 1]] }),
        opt('steep', 'The Steep kitchen', 'steep', { set: [['half-recipe', 2]] }),
      ]),
    ],
    // The half that is left once the other Tender has been: nothing to choose, and it says why.
    'simmer-left': [line('ch5-basil', 'The Steep half is in. It says for how long. It does not say how long of what. That will be the Simmer kitchen.'), goto('simmer')],
    'steep-left': [line('ch5-basil', 'The Simmer half is in. It says what goes in, and then it is torn. That will be the Steep kitchen.'), goto('steep')],
    simmer: [
      line('ch5-saffron', 'I only have the top half. It says what goes in. It is no use at all without how long. I have kept it dry, mind you. Ten out of ten dry.'),
      goto('end'),
    ],
    steep: [
      line('ch5-juniper', 'One has merely the lower half. How long, how hot, which way to stir. It has been of no use for years. It is in the good drawer.'),
      goto('end'),
    ],
    end: [say('The torn edge has been trimmed at some point, very carefully, so that it would not fray.')],
  }),

  scene('ch5-q-half-a-recipe-mix', 'The Other Half', { regionId, kind: 'errand', est: 45,
    alt: 'Two halves of one recipe side by side on a wet table.',
    yarn: 'We did the recipe. The pool smelled of lemons and nobody said a word about it, on purpose.' }, {
    start: [
      say('The two halves go down on Basil\'s table. The tear matches. So does the handwriting, more than either house would like.'),
      say('It says: one of you pours, one of you stirs, change over when your arm hurts.'),
      choice('role', 'alternate', [opt('pour', 'Pour', 'pour'), opt('stir', 'Stir', 'stir')]),
    ],
    pour: [line('hero-a', 'Tell me when.'), line('hero-b', 'When. No. When.'), goto('end')],
    stir: [line('hero-b', 'My arm hurts.'), line('hero-a', 'Change over.'), goto('end')],
    end: [
      say('It goes in the pool a little after dark. By morning both houses have the smell of it in the curtains, and both have left them open.'),
      line('ch5-basil', 'Ironed. That is it. That is exactly it.'),
    ],
  }),

  scene('ch5-q-lost-steam', 'Lost Steam', { regionId, kind: 'errand', est: 60,
    alt: 'A very small gray cloud wedged under a bench.',
    yarn: 'We found a cloud somewhere to be cross in private. It has asked not to be visited, and to be visited.' }, {
    start: [
      say('There is a very small cloud under the bench outside the Simmer. It is raining on its own feet.'),
      line('ch5-ash', 'It wants to sulk. But every time it gets going, somebody asks if it is all right.'),
      line('hero-b', 'Are you all right?'),
      say('It rains harder.'),
      line('ch5-ash', 'You see? It only wants somewhere with a door. For an afternoon.'),
      line('hero-a', 'We never saw a cloud.'),
      choice('place', 'alternate', [
        opt('kiln', 'The cold kiln', 'kiln'), opt('cupboard', 'The towel cupboard', 'cupboard'), opt('bottle', 'One of the bottles', 'bottle'),
      ]),
    ],
    kiln: [say('Dark, round, with a good echo for sighing in. You close the little door most of the way. Not all of it.'), goto('end')],
    cupboard: [say('Forty towels, floor to ceiling. It goes in between the hand towels and the bath sheets, and sinks out of sight.'), goto('end')],
    bottle: [say('Ash holds the biggest bottle still. The cloud pours itself in, and turns round twice, and pulls the cork in after it.'), goto('end')],
    end: [
      say('In the evening it comes out by itself, pinker, and rains on both of you, very lightly, for luck.'),
      line('ch5-ash', 'That is the nicest anyone has ever rained on me.'),
    ],
  }),

  scene('ch5-q-second-opinion', 'Second Opinion', { regionId, kind: 'errand', est: 60,
    alt: 'A shelf of glass bottles in every color, and one nervous newt.',
    yarn: 'Ash asked for an honest word. The heroes found one. It took them a minute.' }, {
    start: [
      line('ch5-ash', 'You would tell me, would you not? If they were bad?'),
      say('There are sixty bottles. Ash was making, in order: a plate, a lamp, a bird, a window, another bird.'),
      line('ch5-ash', 'Everybody says "how lovely", very fast, and then they talk about the weather. I would like a slow one.'),
      line('hero-a', 'We can be slow.'),
      line('hero-b', 'Which one was the plate?'),
      say('You look properly. You take your time. Ash stands on one foot, and then on the other.'),
      check('word', 'heart', 1, { setback: 'pause', mixed: 'ticket', clean: 'bird', flourish: 'light' }),
    ],
    pause: outcome('"They are very..." says {a}, and there is a long, long pause. Ash laughs first. It is the best review they have had.', { mats: { 'spare-line': 1 } }),
    ticket: outcome('"I do not see a plate," {b} says. "I would buy that, though." Ash ties a ticket on {b}: Customer, First. It would be rude to take it off yet.', { mats: { 'tumbled-glass': 1 } }),
    bird: outcome('"This one is not a bird," {a} says. "But something sat on it and thought about flying." Ash writes that down.', { mats: { 'tumbled-glass': 1 } }),
    light: outcome('{b} moves one bottle six inches, into the window. The whole wall goes green and gold. Nobody says "how lovely" for quite a while.', { mats: { 'tumbled-glass': 2 } }),
    end: [line('ch5-ash', 'So they are bottles. I am somebody who makes bottles. Say it again? No. No, I have got it.')],
  }),
];

const arrived = set('arrived');
const run = (defId: string) => ({ k: 'run' as const, kind: 'scene' as const, defId });
export const quests: QuestDef[] = [
  { id: 'ch5-q-warm-regards', chapterId: 'ch5', title: 'Warm Regards', giver: 'ch5-saffron', requires: arrived,
    blurb: 'A blanket keeps being returned to the wrong house. There are two houses. Both are wrong.',
    steps: [{ id: 'bridge', text: 'Take the blanket back. And back.', goal: run('ch5-q-warm-regards') }],
    give: { xp: 15, mats: { 'spare-line': 3 } } },
  { id: 'ch5-q-leaflet-drop', chapterId: 'ch5', title: 'Leaflet Drop', giver: 'sorrel-quay', requires: arrived,
    blurb: 'The Company would like its commas looked at. It asks this rather stiffly.',
    steps: [{ id: 'proof', text: 'Read two thousand leaflets, or one, carefully.', goal: run('ch5-q-leaflet-drop') }],
    give: { xp: 15, mats: { 'tumbled-glass': 2 } } },
  { id: 'ch5-q-half-a-recipe', chapterId: 'ch5', title: 'Half a Recipe', giver: 'ch5-basil', requires: arrived,
    blurb: 'What goes in is in one kitchen. How long for is in the other.',
    steps: [
      { id: 'halves', text: 'Each of you collects half of the bath salts recipe.', goal: { k: 'both', act: 'ch5-q-half-a-recipe' } },
      { id: 'mix', text: 'Put the halves together.', by: 'either', goal: run('ch5-q-half-a-recipe-mix') },
    ],
    give: { xp: 30, mats: { 'tumbled-glass': 3 } } },
  { id: 'ch5-q-lost-steam', chapterId: 'ch5', title: 'Lost Steam', giver: 'ch5-ash', requires: set('heard-sorrel'),
    blurb: 'A small cloud would like to be left alone, by somebody who means it nicely.',
    steps: [{ id: 'place', text: 'Find the cloud somewhere to sulk.', goal: run('ch5-q-lost-steam') }],
    give: { xp: 15, mats: { 'spare-line': 3 } } },
  { id: 'ch5-q-second-opinion', chapterId: 'ch5', title: 'Second Opinion', giver: 'ch5-ash', requires: set('heard-sorrel'),
    blurb: 'Ash has made sixty of something and would like to be told what.',
    steps: [
      { id: 'glass', text: 'Bring 2 tumbled glass for the furnace.', goal: { k: 'collect', materialId: 'tumbled-glass', n: 2 } },
      { id: 'look', text: 'Give Ash an honest word.', goal: run('ch5-q-second-opinion') },
    ],
    give: { xp: 20, mats: { 'tumbled-glass': 3 } } },
];

const tendMeta = { regionId, kind: 'tending', est: 40 };
export const tendingScenes: SceneDef[] = [
  scene('ch5-tend-1', 'A Proper Soak', { ...tendMeta, alt: 'One long steaming pool under a clear sky, with a bridge across the middle.',
    yarn: 'I had a proper soak. I went in as a duckling and came out as a warm duckling.' }, {
    start: [
      ...inserts,
      say('It is hot. It is properly hot. You get in by inches, saying "ah", and then you do not say anything for some time.'),
      line('ch5-saffron', 'That blanket is on the bridge rail. I said it was mine, so I get to wash it. Those are the rules now.', is('blanket', 1)),
      line('ch5-juniper', 'You will have seen the blanket. I am making another one. The first has holes. I left them in, to be going on with.', is('blanket', 2)),
      say('The blanket is on the bridge rail with a corner over each side. It has shrunk. They have each blamed the water.', is('blanket', 3)),
      say('Somebody has hung a green blanket on the bridge rail. Nobody has said whose it is. It is brought in when it rains.', unset('blanket')),
      line('ch5-basil', 'Even days, odd days. I just get in at the middle now, and see where I drift.'),
      line('fray', '(Fray has gone to sleep in a soap dish.)'),
      line('hero-a', 'Are you getting out?'),
      line('hero-b', 'Out of what?'),
      mats('tumbled-glass', 2),
    ],
  }),
  scene('ch5-tend-2', 'Joint Venture', { ...tendMeta, alt: 'One long painted sign stretched over two front doors.',
    yarn: 'There is one sign over both doors. It has been repainted since I started this sentence.' }, {
    start: [
      say('There is one sign over both doors. It says The Simmer And Steep. Yesterday it said The Steep And Simmer.'),
      line('ch5-saffron', 'We take turns. Mine is even days.'),
      line('ch5-juniper', 'And I am odd. I have been told not to let you laugh at that.'),
      say('The paint is still wet. Two brushes stand in one pot, handles crossed. Somebody has drawn a very small newt in the ampersand.'),
      line('ch5-saffron', 'Sign: seven out of ten. Company: do not write this down.'),
      mats('tumbled-glass', 1), mats('spare-line', 1),
    ],
  }),
  scene('ch5-tend-3', 'Bottle Garden', { ...tendMeta, alt: 'Hundreds of colored bottles standing in black sand, catching the sun.',
    yarn: 'Ash sells bottles now, as bottles. There is a queue. I bought a bird.' }, {
    start: [
      say('Ash has a yard now. The bottles stand in the black sand in rows, neck down, neck up, and the sun goes through them like a slow parade.'),
      line('ch5-ash', 'Bottles! Nice bottles! That one was going to be a horse!'),
      say('A family of limpets is arguing pleasantly over a green one. Ash is letting them take as long as they like.'),
      line('ch5-ash', 'I made a cup last week. By accident. I have put it on the high shelf until I know what to do about it.'),
      line('fray', '(Fray pokes its end into a blue one, whistles down it, and is given it, wrapped.)'),
      mats('tumbled-glass', 2),
    ],
  }),
];
export const tending: TendingDef[] = tendingScenes.map((s) => ({ id: s.id, chapterId: 'ch5', sceneId: s.id, weight: 1 }));

export const pickList: PickListDef = { id: 'ch5-bunk', title: 'The spare bunk', options: [
  { id: 'ch5-basil', label: 'Basil Thimble', blurb: 'Will sleep at the head end on even days. Will never once take a side.' },
  { id: 'ch5-ash', label: 'Ash Ratline', blurb: 'Brings a pipe, an apron and a great many bottles. The windowsill will never be dull.' },
  { id: 'ch5-le-lukewarm-front', label: 'A small warm front', blurb: 'Settled. Keeps the bunkroom at a very pleasant temperature. Fogs up when praised.' },
] };
