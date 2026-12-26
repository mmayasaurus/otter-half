// Chapter 8, off the main road: side errands, visits after the story, the camp, odd jobs and timed errands.
import type { CampDef, ErrandDef, QuestDef, SceneDef, TendingDef } from '@/kits/rpg-engine';
import { at, by, choice, goto, halfway, is, jobs, note, opt, say, scene, set, unsaid, unset } from '../_kit';

const errand = scene('belowdecks', 'errand'), visit = scene('belowdecks', 'tending');
const comfrey = by('ch8-comfrey'), nettle = by('ch8-nettle'), dill = by('ch8-dill'), fray = by('fray');

export const errandScenes: SceneDef[] = [
  errand('ch8-q-unclaimed', 'Unclaimed', { est: 55,
    alt: 'A large shape under a dust sheet, with one small key hanging from it.',
    yarn: 'There was a thing under a sheet. They each knew half of what it was. I guessed "horse".' },
  at('start',
    'There is something large under a dust sheet at the back of aisle nineteen. It has a small key on a string, and a label with nothing on it but a question mark.',
    goto('second', set('unclaimed')),
    nettle('I want a description from two people, separately. It is the only fair way. You are the first. No looking under the sheet.'),
    choice('clue', [opt('nose', 'Use your nose'), opt('ears', 'Use your ears')], 'either')),
  at('nose', 'You put your nose up to the sheet. Rope. Apples. A garden, the evening after rain. It has been somewhere with a tree.', goto('leave')),
  at('ears', 'You put an ear to it, and give it the least little push. It creaks as it goes, and then it creaks again, higher, as it comes back.', goto('leave')),
  at('leave', 'Nettle writes it all down, in ink, and puts it in an envelope for whoever comes next, and will not say if you are getting warm.', ...halfway('unclaimed', 'second')),
  at('second',
    nettle('You are both about. Next is now. Here is the first description. It is good.', unset('unclaimed')),
    nettle('You are the second. Here is the first description. It is good. Do not let it sway you.', is('unclaimed', 1)),
    nettle('I have one description that has been made to do for two. I would like yours as well. It is the only fair way. Do not let it sway you.', is('unclaimed', 2)),
    'You read it over. Then you put a paw flat on the thing, through the sheet. It is a plank. It has been worn smooth in two places, right next to each other.',
    choice('name', [opt('swing', 'It is a swing'), opt('bench', 'It is a bench')], 'either')),
  at('swing', note('unclaimed', 2), nettle('A garden swing, for two. Correct. I have had it down as "bench, nervous" for eleven years.'), goto('end')),
  at('bench', note('unclaimed', 2), 'You sit down on it to be sure. It goes gently backward. "Ah," you say. "Swing," writes Nettle, who is holding on to the other end.', goto('end')),
  at('end', 'Nobody ever comes for it. But the next day somebody has hung it up at the end of aisle nineteen, and oiled only one of the creaks.')),

  errand('ch8-q-fray-picks', 'Fray Picks the Way', { est: 55,
    alt: 'A frayed rope end striding ahead down an aisle, pulling two heroes along.',
    yarn: 'Fray went first today. I have drawn a map of where we went. It looks like a plate of noodles.' },
  at('start',
    comfrey('Your friend there has been in the same pigeonhole for a very long time. It would be nice for it to see the rest of the building.'),
    fray('(Fray stands up very straight.)'),
    'You each take hold, and Fray goes in front. Fray goes left, and left, and under something. Fray stops to look at a doorknob for quite a while.',
    'Then there is a place where the aisle splits. Fray leans one way. Then Fray leans the other way. Then Fray looks at you.',
    choice('way', [opt('tidy', 'The tidy one'), opt('odd', 'The odd one'), opt('fray', 'You pick, Fray')])),
  at('tidy', 'It is all string down here, in balls, by size. Fray goes along the row, and nods to each of them, as one does to distant cousins.', goto('end')),
  at('odd', 'It is a shelf of bells with no clappers. Fray knocks against each one as it goes by. They make no sound. Fray appears to think that this was a success.', goto('end')),
  at('fray', 'Nobody has asked Fray that before. Fray considers it. Then Fray sits down exactly where it is, and you all have your sandwiches there, and it is a good spot.', goto('end')),
  at('end',
    'You end up back where you started, at the old pigeonhole. Fray looks in. Fray pulls out one long gray thread that it had left there, and ties it round your wrist, and yours.',
    fray('(It is not a very good knot. Fray checks it several times.)'))),
];

const lost = set('form'); // the desk has been dealt with, one way or the other
export const quests: QuestDef[] = [
  { id: 'ch8-q-unclaimed', chapterId: 'ch8', title: 'Unclaimed', giver: 'ch8-nettle', requires: set('favor-label'),
    blurb: 'One object and two descriptions. Nettle will have them separately, please, and in full.',
    steps: [{ id: 'describe', text: 'Each of you describes what is under the sheet. Any day will do.', by: 'each', goal: { k: 'both', act: 'ch8-q-unclaimed' } }],
    give: { xp: 30, mats: { 'ember-salt': 1 } } },
  { id: 'ch8-q-fray-picks', chapterId: 'ch8', title: 'Fray Picks the Way', giver: 'ch8-comfrey', requires: lost,
    blurb: 'Fray would like to go for a walk, and would like, just this once, to be in front.',
    steps: [{ id: 'walk', text: 'Go wherever Fray is going.', by: 'either', goal: { k: 'run', kind: 'scene', defId: 'ch8-q-fray-picks' } }],
    give: { xp: 15, mats: { 'weathered-plank': 3 } } },
  { id: 'ch8-q-return-counter', chapterId: 'ch8', title: 'Return Counter', giver: 'ch8-comfrey', requires: lost,
    blurb: 'Three things to go back to three islands. Comfrey finds this very hard, and is being brave about it.',
    steps: [
      { id: 'socks', text: 'For Greenhush: a pair of socks. Settle 2 Odd Socks, and introduce them.', goal: { k: 'settle', looseEndId: 'le-odd-sock', n: 2 } },
      { id: 'key', text: 'For the Ledger Shoals: the key to the broom cupboard. Settle a Key to Nothing. It does open something.', goal: { k: 'settle', looseEndId: 'le-key-to-nothing', n: 1 } },
      { id: 'ticket', text: 'For Tin Whistle Cliffs: a claim ticket for a parcel that nobody there can shift. Bring 1.', goal: { k: 'collect', materialId: 'claim-ticket', n: 1 } },
    ],
    give: { xp: 30, mats: { 'tumbled-glass': 4 } } },
];

export const tendingScenes: SceneDef[] = [
  visit('ch8-tend-two-pages', 'Two Pages', { est: 40,
    alt: 'Small paper boats bobbing on a dark, still pool under a single lamp.',
    yarn: 'We went to see the paper boats. I counted nineteen. One of them was mine. It is about soup.' },
  at('start',
    'At the end of aisle forty there is a pool now, as still as a table, with paper boats on it. People come down and make one, and set it off, and go home.',
    'Comfrey has put up a small shelf beside it. It has a stack of clean paper on it, and two pencils, and a bench that is just long enough.',
    comfrey('We never read them. We only make sure they float.'),
    unsaid(),
    'The boats knock together, very lightly. It sounds like somebody setting out cups. One of them goes slowly round in the middle, showing off its stern.',
    nettle('That one is mine. It says "Dear C." I had some more to say, about the kettle.'),
    'Comfrey becomes very busy with the pencils.')),

  visit('ch8-tend-shelves', 'Aisle Nineteen', { est: 40,
    alt: 'A tidy lost property shelf with several empty, well-dusted spaces on it.',
    yarn: 'There are gaps on the shelves. Comfrey showed me every one of them. I said they were very nice gaps.' },
  at('start',
    'There are gaps on the shelves these days. Things have been going home. Comfrey dusts each gap, rather proudly.',
    say('Dill has the dark shelf now, officially. There is a sign. It says "Small lamps only, please."', set('dill')),
    say('Dill has got as far as the dark shelf with the broom, and likes it there.', unset('dill')),
    'Two things on the trolley are ready to be put away. Take one each. They have asked for a good spot.',
    choice('put', [opt('low', 'Low, by the lamp'), opt('high', 'High, with a view')])),
  at('low', 'They settle in, and the lamp comes up a little, to see who it is.', goto('end')),
  at('high', 'You lift each other up to reach. It is a very good view, of a wall, and a lamp.', goto('end')),
  at('end',
    say('The ladder from Pebble Harbor holds itself steady for you.', set('ladder')),
    say('The tiny life jacket has been hung on a tiny hook.', set('spoon')),
    say('In the old boot somebody has watered the plant.', set('boot')),
    'There is a card on the trolley, for signing. You sign it in both of the boxes.')),

  visit('ch8-tend-lift', 'Eleven Chapters Later', { est: 40,
    alt: 'A crab in a lift cage, holding a finished book and looking a little lost.',
    yarn: 'The crab has finished the book. I am not to tell you what happens. The lift goes up.' },
  at('start',
    'The lift is waiting with its door open. The crab has finished the book. It is on the stool, shut, with both claws on top of it.',
    'It was very good, says the crab. The crab does not know what to do now.',
    'You have come the whole way down with a bag, and there is a book in it, since one of you never goes anywhere without one, and the other one always says so.',
    choice('book', [opt('lend', 'Lend it'), opt('read', 'Read a page aloud')])),
  at('lend', 'The crab looks at the front, and the back, and the front again. It is about a mountain. There does not seem to be a lift in it at all. The crab sits down, slowly, to see how they manage.', goto('end')),
  at('read', 'You do the voices, turn and turn about. You go past your floor. You go past it again, on the way back up. Nobody rings the bell until the end of the chapter.', goto('end')),
  at('end', 'Mind the gap, says the crab, turning over a page.')),

  visit('ch8-tend-desk', 'Night Desk', { est: 40,
    alt: 'A tall desk with two lamps on it, two mugs, and a half-finished crossword.',
    yarn: 'The night desk has two chairs now. The crossword is going much faster. There is a lot more arguing.' },
  at('start',
    'There are two chairs at the night desk, and two mugs. The good kettle has been mended. It whistles flat.',
    comfrey('Nine letters. "Not said."'),
    nettle('It will be "overheard".'),
    comfrey('It begins with a K.'),
    say('From the end of aisle nineteen comes one slow creak. It is somebody\'s turn on the swing.', is('unclaimed', 2)),
    'They both turn round and look at you, over two pairs of glasses, as if you might be about to have a K.',
    choice('clue', [opt('kettle', 'Suggest "kettle"'), opt('count', 'Count the letters')])),
  at('kettle', 'That is six, says Nettle. Comfrey writes it in anyway, with two small drawings of a kettle to fill up the squares.', goto('end')),
  at('count', 'You count the squares. There are eight. There have been eight the entire time. Nobody speaks. Then Comfrey starts to laugh, and has to hold on to the desk.', goto('end')),
  at('end', dill('They have been on that one since Tuesday. I know what it is. I am not going to tell them.'))),
];
export const tending: TendingDef[] = tendingScenes.map((s) => ({ id: s.id, chapterId: 'ch8', sceneId: s.id, weight: 10 }));

export const camp: CampDef = { id: 'ch8-camp', regionId: 'belowdecks', banterSetId: 'ch8-banter',
  promptIds: ['ch8-k-by-smell', 'ch8-k-kind-about', 'ch8-k-pigeonhole'], vignettes: [
    { id: 'ch8-camp-1', text: 'The shelves glow. Somebody has already filed your kettle under Kettles, Visiting.' },
    { id: 'ch8-camp-2', text: 'You camp between two shelves of clocks. None of them agree. You have supper at all of the times.' },
    { id: 'ch8-camp-3', text: 'There is a pillow here for each of you, and they know it. They have come over by themselves, and are trying to look casual.' },
    { id: 'ch8-camp-4', text: 'One by one the lamps go down to a glimmer. One of them stays up, over the two of you, in case you wanted to go on talking.' },
  ] };

export const oddJobs = jobs('ch8', 8, [
  ['description', 'Description of Item', 'Have a go at one check. "It was a sort of brown" will do.', { k: 'check' }, 1],
  ['return-pigeonhole', 'Return to Pigeonhole', 'Settle two Left-Behinds. Look at the label first.', { k: 'settle', family: 'left-behinds' }, 2],
  ['two-signatures', 'Two Signatures', 'One Splice each. Sign on the line, and then on the other line.', { k: 'splice' }, 1, 'pair'],
  ['hold-this', 'Hold This a Moment', 'Stop at one Kettle. You may put it down now.', { k: 'kettle' }, 1],
  ['top-shelf', 'Something on the Top Shelf', 'Open one cache. Bring the ladder back.', { k: 'node', kind: 'cache' }, 1],
  ['both-claim', 'Claimed by Both Parties', 'Each of you plays through a scene. Neither of you has to share the pen.', { k: 'node', kind: 'scene' }, 1, 'pair'],
]);

export const errands: ErrandDef[] = [
  { id: 'ch8-er-night-desk', name: 'Sit With the Night Desk', hours: 4, lootTableId: 'loot-errand-4h', rolls: 5, docket: [
    'Sat with the night desk. We did not talk much. At about three we agreed that it was about three.',
    'Somebody came in for an umbrella and left with a different umbrella and a friend. A busy night.',
    'Learned to stamp. There is more to it than you would think. There is a wrist part.',
    'Four hours, two crossword clues, and one very long story about a filing cabinet. I would go again.',
    'A lost yawn got in. It went all the way down the queue and back. We have it in a jar now.',
  ], sendOffLines: [
    'Went with a cushion that somebody had warmed up first. The night desk has asked for the name of the cushion.',
    'Had a note in the thermos lid. It said "Halfway!" I found it halfway.',
    'Somebody had sharpened all of my pencils. They were very sharp. I was the talk of the desk.',
  ] },
  { id: 'ch8-er-buttons', name: 'Sort the Blue Buttons', hours: 4, lootTableId: 'loot-errand-4h', rolls: 5, docket: [
    'There were four hundred and six blue buttons. One was a small crab.',
    'Sorted them by blue. There are eleven blues. I have a favorite, and I am not going to say, because of the others.',
    'Finished. Sneezed. Started again. They looked better the second time.',
    'Found two that matched, at opposite ends of the tray. Sewed them on to the same coat. Nobody needs to know.',
    'One button was from my own coat. It had got here before I did. It seemed to have settled in.',
  ], sendOffLines: [
    'Was lent the good tweezers, which never leave the house. The good tweezers have now seen the world.',
    'Went with a jam jar, for any that rolled. None of them rolled. Came home with jam.',
    'Somebody checked my coat before I left, and sewed on a loose one. Blue. I kept it out of the count.',
  ] },
];
