import type { BanterSetDef, CampDef, PickListDef, QuestDef, SceneDef, TendingDef } from '@/kits/rpg-engine';
import { check, choice, give, goto, is, line, mats, opt, outcome, say, scene, set, unset } from '../shared/build';
import { inserts } from './beats';

const regionId = 'ledger-shoals';

export const camp: CampDef = {
  id: 'ch4-camp', regionId, banterSetId: 'ch4-banter', promptIds: ['ch4-k-one-word', 'ch4-k-lost-label', 'ch4-k-in-use'],
  vignettes: [
    { id: 'ch4-camp-1', text: 'A reading alcove, dry on three sides. The bedrolls have been shelved under B. You have been shelved next to them.' },
    { id: 'ch4-camp-2', text: 'You camp on the returns desk. In forty years nothing has been returned. The Kettle is put down on it, and the desk seems moved.' },
    { id: 'ch4-camp-3', text: 'A dry landing above the Wet Stacks. Fish come up to the edge of the light and read over your shoulder. They are faster than you.' },
    { id: 'ch4-camp-4', text: 'The salvage yard. Everything around the fire is doing a second job. The bench was a sign. The sign says No Sitting.' },
    { id: 'ch4-camp-5', text: 'Camp is a card drawer big enough to sleep in. Somebody has labeled it. Tenders, two.' },
    { id: 'ch4-camp-6', text: 'The roof. The whole archive is below you with its lights on, like a town that only reads.' },
    { id: 'ch4-camp-bracken', withGuest: 'ch4-bracken', text: 'Bracken has cataloged the fire as Fire, ours, and looks ready to defend it.' },
    { id: 'ch4-camp-teasel', withGuest: 'ch4-teasel', text: 'Teasel has valued the campsite. The log has nine goes in it. The view has not been priced. Teasel says you do not price a view.' },
    { id: 'ch4-camp-spoon', withGuest: 'ch4-spoon', text: 'The Spoon has taken the first watch. It is standing up in the sugar, facing the sea.' },
  ],
};

export const banterSet: BanterSetDef = { id: 'ch4-banter', exchanges: [
  { lines: [['a', 'The kettle has a label now. It says Kettle, ours.'], ['b', 'It is not wrong.'],
    ['a', 'It also labeled the tea. And the steam.'], ['b', 'What did it put on us?'], ['a', 'Tenders, two. See also: each other.']] },
  { a: 'wry', lines: [['a', 'The kettle has a label now. It says Kettle, ours.'], ['b', 'What did it put on us?'], ['a', 'Tenders, two. Handle with tea.']] },
  { lines: [['a', 'What would they file you under?'], ['b', 'Whatever is nearest the window.'], ['a', 'I would look there first.']] },
  { b: 'fussy', lines: [['a', 'You have alphabetized the biscuits.'], ['b', 'Only the ones that asked.'], ['a', 'Which ones asked?'], ['b', 'The ones out of order.']] },
  { a: 'curious', lines: [['a', 'I pulled a drawer marked Do Not Pull.'], ['b', 'And?'], ['a', 'It was full of handles.'], ['b', 'That does make sense, when you think about it.']] },
  { b: 'bold', lines: [['a', 'Quietly, now. It is a library.'], ['b', 'I am being quiet. This is how it comes out.'], ['a', 'Four people waved.'], ['b', 'See? Friendly.']] },
  { a: 'dreamy', b: 'steady', lines: [['a', 'Do you think the books talk when the lamps are out?'], ['b', 'I think they are already open.'], ['a', 'That is better than mine.'], ['b', 'Mind the step.']] },
  { a: 'gentle', lines: [['a', 'I told the signpost it makes a lovely hat stand.'], ['b', 'It is a signpost.'], ['a', 'It knows. It wanted to hear it, that is all.']] },
] };

export const errandScenes: SceneDef[] = [
  scene('ch4-q-spoon', 'The Spoon Who Would Be Boat', { regionId, kind: 'errand', est: 60,
    alt: 'A spoon with a paper sail, on the end of a jetty, facing the open sea.',
    yarn: 'I have been asked to enter the Spoon in the Yarn as a vessel. I have put "vessel (soup)".' }, {
    start: [
      line('ch4-spoon', 'Ahoy. I am to sail with the evening bowl. Tide. I said tide.'),
      say('It is standing on the end of the jetty with a paper sail and a crumb for ballast. The sea is quite a lot bigger than it is.'),
      line('ch4-spoon', 'Tell me true. Do I have the lines of a boat?'),
      line('hero-a', 'You have the lines of something.'),
      line('hero-b', 'Something with a handle.'),
      choice('which', 'alternate', [
        opt('sail', 'Help it to sea', 'sail', { set: [['spoon', 1]] }),
        opt('stay', 'Talk about soup', 'stay', { set: [['spoon', 2]] }),
      ]),
    ],
    sail: [
      say('A cork each side, a proper mast, a line on the stern in case. It goes out past the jetty slow ahead and perfectly level.'),
      line('ch4-spoon', 'I am a boat! I am a boat, and I am under way! Put that down!'),
      goto('end'),
    ],
    stay: [
      say('You talk about soup. How it needs somebody steady in it. How a bowl is only a harbor nobody has set out from yet.'),
      line('ch4-spoon', 'I had not thought of it as a command. Very well. I shall take the ladle\'s berth.'),
      goto('end'),
    ],
    end: [say('It salutes, as far as a spoon can. You salute back, which is further.')],
  }),

  scene('ch4-q-due-back', 'Due Back', { regionId, kind: 'errand', est: 60,
    alt: 'A very old library book on a very clean desk.',
    yarn: 'A book came back after sixty-one years. It has been given the week off.' }, {
    start: [
      line('ch4-clove', 'You asked me in writing once. So I will ask you in person. It is a delicate matter. It is a book.', is('trust', 1)),
      line('ch4-clove', 'You have a way with people who do not fill in forms. I have one of those. And a book.', is('trust', 2)),
      line('ch4-clove', 'You are new, and nobody has shouted at you yet. I have a book that wants returning by somebody like that.', unset('trust')),
      say('It was borrowed sixty-one years ago by an elderly limpet, who has sent it back by you, with a note that says: Nearly finished.'),
      line('hero-a', 'It did say nearly.'),
      line('hero-b', 'It is a very thick book.'),
      line('ch4-clove', 'The fine would be the archive, the rocks it stands on, and me. I would like to arrive at a different number.'),
      check('terms', 'wits', 1, { setback: 'again', mixed: 'stamp', clean: 'terms', flourish: 'chapter' }),
    ],
    again: outcome('You negotiate superbly, for the wrong side. The archive now owes the limpet a biscuit a year, back to the beginning.', { mats: { 'weathered-plank': 1 } }),
    stamp: outcome('Settled, at one biscuit. Clove stamps the book, the note, and, warming to it, {a}. It says Returned until the next stop.', { mats: { 'tumbled-glass': 1 } }),
    terms: outcome('You point out the slip says "due back", and that it is, at this moment, back. Clove reads it four times and has to sit down.', { mats: { 'tumbled-glass': 1 } }),
    chapter: outcome('You read the limpet\'s bookmark: one chapter to go. You arrange for the last chapter to be read aloud, on the rocks, on Sunday.', { mats: { 'tumbled-glass': 2 } }),
    end: [line('ch4-clove', 'I will put it down as Loan, long. It is not a real category. I am finding that some of the best ones are not.')],
  }),

  scene('ch4-q-see-also', 'See Also: Lamp', { regionId, kind: 'errand', est: 60,
    alt: 'A corridor with a wet shelf on one side and a wall of card drawers on the other.',
    yarn: 'One lamp and one card, in two different rooms, not knowing. I nearly could not write it.' }, {
    start: [
      line('ch4-clove', 'Somewhere in the Wet Stacks there is a lamp that thinks it is a jar. Somewhere in the Card Room there is its card.'),
      line('ch4-clove', 'They want finding by two different people. If one of you does both, they arrive as luggage.'),
      goto('card-left', is('see-also', 1)),
      goto('lamp-left', is('see-also', 2)),
      say('So there are two halves to this. Whichever one you take, the other Tender gets the one left over.'),
      choice('half', 'either', [
        opt('lamp', 'Look for the lamp', 'lamp', { set: [['see-also', 1]] }), opt('card', 'Look for its card', 'card', { set: [['see-also', 2]] }),
      ]),
    ],
    // The half that is left once the other Tender has been: nothing to choose, and it says why.
    'lamp-left': [line('ch4-clove', 'Its card has come in already. It has asked me twice whether the lamp is eating.'), goto('lamp')],
    'card-left': [line('ch4-clove', 'The lamp has come in already. It is on my desk, being a jar at me. That leaves the card.'), goto('card')],
    lamp: [
      say('Third shelf, under the pickles: a jar with a wick. It is trying very hard to hold jam.'),
      say('You do not say anything. You hold it at the height a lamp likes to be held, and it goes a little quiet.'),
      goto('end'),
    ],
    card: [
      say('Drawer L is stuck. Drawer J is not. Between Jam and Jar, filed by somebody in a hurry, is a card that says: Lamp, one.'),
      say('Underneath it says: See also, whoever is still up.'),
      goto('end'),
    ],
    end: [say('That is one half of it. It goes in your pack, wrapped in a sock, and seems to be listening.')],
  }),

  scene('ch4-q-see-also-match', 'Introductions', { regionId, kind: 'errand', est: 45,
    alt: 'A jar with a wick, and a card propped up in front of it.',
    yarn: 'I was there for the lamp. I had something in my eye. It was light.' }, {
    start: [
      say('The jar goes on the table. The card goes in front of it. Clove straightens both, and then straightens them again.'),
      line('ch4-clove', 'One of you had better read it out. It ought to come from someone it has met.'),
      choice('reader', 'alternate', [opt('plain', 'Read it plainly', 'plain'), opt('slow', 'Read it slowly', 'slow')]),
    ],
    plain: [line('hero-a', 'Lamp, one. See also, whoever is still up.'), goto('end')],
    slow: [line('hero-b', 'Lamp. One. See also: whoever is still up.'), goto('end')],
    end: [
      say('The card is read aloud. The jar stands up straighter, clears its throat, and is a lamp.'),
      line('ch4-clove', 'There. I will find it somewhere to be on.'),
    ],
  }),

  scene('ch4-q-shelf-help', 'Shelf Help', { regionId, kind: 'errand', est: 60,
    alt: 'Half a shelf in a salvage yard. Half a chair in an archive.',
    yarn: 'The Pickings have a shelf now. They keep standing in front of it with their wings folded.' }, {
    start: [
      line('ch4-thrift', 'Your form was very handsome, so here is one back. It says: Shelf, please. I did the border myself.', is('trust', 1)),
      line('ch4-thrift', 'You did me a favor, so I will let you do me another. We want a shelf. Do not tell the Tidy why.', is('trust', 2)),
      line('ch4-thrift', 'It is for things we are going to use later. I know what that is called. Do not say it.'),
      say('At the archive, Clove has a reading chair with three legs, and has written "needs nothing" on it in a shaky hand.'),
      line('ch4-clove', 'If somebody who mended things were to be passing. I would not object. I would be out.'),
      line('hero-a', 'We could be passing.'),
      line('hero-b', 'We often are.'),
      check('trade', 'brawn', 1, { setback: 'both', mixed: 'level', clean: 'swap', flourish: 'fifth' }),
    ],
    both: outcome('You deliver the shelf to the archive and the chair to the yard. Each side unwraps it, says nothing, and keeps it.', { mats: { 'weathered-plank': 1 } }),
    level: outcome('Shelf up, chair mended. {b} was holding the shelf when Teasel chalked round it, and is marked Level for the rest of the day.', { mats: { 'tumbled-glass': 1 } }),
    swap: outcome('A shelf goes one way through the tunnel that is not there. Half an hour later a chair leg goes the other.', { mats: { 'tumbled-glass': 1 } }),
    fifth: outcome('Four legs, all level, and a fifth in the packing, "for after". The shelf has a small carved gull on it. Nobody has admitted to that.', { mats: { 'tumbled-glass': 2 } }),
    end: [line('ch4-thrift', 'It is not hoarding if you visit it. I have been in to visit it twice.')],
  }),

  scene('ch4-q-lost-property', 'Lost Property, Self', { regionId, kind: 'errand', est: 60,
    alt: 'A small crab in a tray marked Lost Property, looking up.',
    yarn: 'Bracken was lost for an hour, and was found in the first place anybody looked.' }, {
    start: [
      say('There is a crab in the Lost Property tray, between an umbrella and a glove, sitting very straight.'),
      line('ch4-bracken', 'Good morning. My label has come off. I have handed myself in, to be on the safe side.'),
      line('ch4-bracken', 'I believe I was something to do with drawers. It felt important. Would you happen to know?'),
      line('hero-b', 'We might.'),
      line('hero-a', 'It is a friend of ours.'),
      choice('remind', 'alternate', [
        opt('tell', 'Say who it is', 'tell'), opt('ask', 'Ask what it likes', 'ask'), opt('drawer', 'Fetch the drawer', 'drawer'),
      ]),
    ],
    tell: [say('You say it: Bracken Rowlock, junior archivist. Then you say the rest, about the pencil, and the fine, and how nobody else laughs at the cards.'), goto('end')],
    ask: [say('Bracken likes things that do not match. Things with one of something. Things nobody has a word for. Bracken goes pink, hearing the list.'), goto('end')],
    drawer: [say('You put the drawer down in front of the tray. Two hundred small objects lean, very slightly, toward Bracken.'), goto('end')],
    end: [
      line('ch4-bracken', 'Oh. Miscellaneous. That is me. That is the best one.'),
      say('A new label is written. Bracken asks for it to be tied on, not glued, so there is room to add to it.'),
    ],
  }),
];

const arrived = set('arrived');
const run = (defId: string) => ({ k: 'run' as const, kind: 'scene' as const, defId });
export const quests: QuestDef[] = [
  { id: 'ch4-q-spoon', chapterId: 'ch4', title: 'The Spoon Who Would Be Boat', giver: 'ch4-spoon', requires: arrived,
    blurb: 'It has a sail, a crumb and a dream. It would like a second opinion on all three.',
    steps: [{ id: 'jetty', text: 'Meet the Spoon at the end of the jetty.', goal: run('ch4-q-spoon') }],
    give: { xp: 15, mats: { 'tumbled-glass': 2 } } },
  { id: 'ch4-q-due-back', chapterId: 'ch4', title: 'Due Back', giver: 'ch4-clove', requires: arrived,
    blurb: 'A book is sixty-one years late. It would rather not come in by itself.',
    steps: [{ id: 'desk', text: 'Return the book, and talk terms.', goal: run('ch4-q-due-back') }],
    give: { xp: 15, mats: { 'weathered-plank': 2 } } },
  { id: 'ch4-q-see-also', chapterId: 'ch4', title: 'See Also', giver: 'ch4-clove', requires: arrived,
    blurb: 'A lamp has lost its card, and the card has lost its lamp. One each.',
    steps: [
      { id: 'find', text: 'One of you finds the lamp that thinks it is a jar. One of you finds its card.', goal: { k: 'both', act: 'ch4-q-see-also' } },
      { id: 'match', text: 'Introduce them.', by: 'either', goal: run('ch4-q-see-also-match') },
    ],
    give: { xp: 30, mats: { 'tumbled-glass': 3 } } },
  { id: 'ch4-q-shelf-help', chapterId: 'ch4', title: 'Shelf Help', giver: 'ch4-thrift', requires: set('trust'),
    blurb: 'The Pickings want a shelf. The Tidy want a thing mended. Neither wants it known.',
    steps: [
      { id: 'planks', text: 'Find 2 weathered planks for the shelf.', goal: { k: 'collect', materialId: 'weathered-plank', n: 2 } },
      { id: 'trade', text: 'Trade the favors.', goal: run('ch4-q-shelf-help') },
    ],
    give: { xp: 20, mats: { 'tumbled-glass': 3 } } },
  { id: 'ch4-q-lost-property', chapterId: 'ch4', title: 'Lost Property, Self', giver: 'ch4-bracken', requires: set('trust'),
    blurb: 'Bracken\'s own label has come off. Bracken is no longer certain about Bracken.',
    steps: [{ id: 'tray', text: 'Ask at the Lost Property tray.', goal: run('ch4-q-lost-property') }],
    give: { xp: 15, mats: { 'weathered-plank': 2 } } },
];

const tendMeta = { regionId, kind: 'tending', est: 40 };
export const tendingScenes: SceneDef[] = [
  scene('ch4-tend-1', 'Reading Room Hours', { ...tendMeta, alt: 'A bright reading room with a tea urn and a queue.',
    yarn: 'The reading room has opening hours. Before this it only had closing ones.' }, {
    start: [
      ...inserts,
      say('The reading room has hours now. They are posted. Thrift is using the returns desk as a returns desk and looks faintly scandalized.'),
      line('ch4-clove', 'We had eleven people in. They touched things. It was awful. We are doing it again tomorrow.'),
      say('There is a tea urn. It is labeled Tea Urn, and underneath: See also, anyone who has come in from the rain.'),
      line('ch4-thrift', 'Somebody brought a book back early. I did not know what to do. I gave them another one.'),
      mats('tumbled-glass', 2),
    ],
  }),
  scene('ch4-tend-2', 'On Loan', { ...tendMeta, alt: 'A small desk under a lamp in the Card Room.',
    yarn: 'I went to look at the logbook\'s desk. I stayed for the lamp.' }, {
    start: [
      say('There is a small desk in the Card Room now, with a good lamp on it. The lamp used to be a jar.'),
      line('ch4-clove', 'The logbook is read every day. I had to put in a second chair. People come in twos.', is('logbook', 1)),
      line('ch4-clove', 'The desk is for the logbook. I know it is out. A thing can be out and still have a desk.', is('logbook', 2)),
      line('fray', '(Fray checks under the desk, on principle, and finds a bottle top. It is labeled.)'),
      line('ch4-clove', 'Somebody has started writing in the margins of the catalog. Uses. I have asked them to go on.'),
      mats('tumbled-glass', 1), mats('weathered-plank', 1),
    ],
  }),
  scene('ch4-tend-3', 'Small Craft Warning', { ...tendMeta, alt: 'The end of a jetty, with a very small mooring ring.',
    yarn: 'I have heard from the Spoon. It asks to be remembered to the bowls.' }, {
    start: [
      say('The jetty has a new mooring ring at the end of it, about the size of a teacup. It is polished daily.'),
      line('ch4-spoon', 'Home Thursdays. Otherwise at sea. I have met a fork. We do not see the ocean the same way.', is('spoon', 1)),
      line('ch4-spoon', 'I hold Thursdays aboard the big tureen. All are welcome. There is a rail.', is('spoon', 2)),
      line('ch4-spoon', 'Neither here nor there yet, thank you. I am still taking soundings. Mostly of soup.', unset('spoon')),
      say('The signpost has been put back up on the corner. Somebody has left it one hat.'),
      line('ch4-teasel', 'I priced that ring. Then I took the price off. Some things are just up.'),
      give({ mats: { 'weathered-plank': 2 } }),
    ],
  }),
];
export const tending: TendingDef[] = tendingScenes.map((s) => ({ id: s.id, chapterId: 'ch4', sceneId: s.id, weight: 1 }));

export const pickList: PickListDef = { id: 'ch4-bunk', title: 'The spare bunk', options: [
  { id: 'ch4-bracken', label: 'Bracken Rowlock', blurb: 'Will file your socks. Under what, nobody can say. They are never lost again.' },
  { id: 'ch4-teasel', label: 'Teasel Luff', blurb: 'Knows how many goes are left in everything. Mostly it is more than you thought.' },
  { id: 'ch4-spoon', label: 'The Spoon', blurb: 'Small. Seaworthy, it says. Extremely good with soup, which it calls a coincidence.' },
] };
