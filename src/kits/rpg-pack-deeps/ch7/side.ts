// Chapter 7, off the main road: side errands, visits after the story, the camp, odd jobs and timed errands.
import type { CampDef, ErrandDef, QuestDef, SceneDef, TendingDef } from '@/kits/rpg-engine';
import { at, by, choice, goto, halfway, is, jobs, note, opt, say, scene, set, unset } from '../_kit';

const errand = scene('winterline', 'errand'), visit = scene('winterline', 'tending');
const rowan = by('ch7-rowan'), aster = by('ch7-aster'), hazel = by('ch7-hazel'), snowdrop = by('ch7-snowdrop'), fray = by('fray');

export const errandScenes: SceneDef[] = [
  errand('ch7-q-stranger', 'Lantern for a Stranger', { est: 45,
    alt: 'A small empty floe a little way out from the village.',
    yarn: 'We left a lantern out for nobody in particular. I have been wondering about them ever since.' },
  at('start',
    'There is a small floe a little way out that nobody lives on. Boats go past it in the dark. Nobody knows whose they are.',
    goto('light', set('stranger')),
    'You have a lantern, and a place to stand it. It wants filling, and it wants finding a spot where the wind will leave it alone. Lighting it is a job for the other pair of paws.',
    choice('place', [opt('hollow', 'In the hollow'), opt('rise', 'Up on the rise')], 'either')),
  at('hollow', 'You set it down in a hollow, where it will burn for days. Then you build a small wall of snow on one side, and take it down again, because it was in the way of the view.', goto('leave')),
  at('rise', 'You set it up on the rise, where it can be seen from anywhere. You put three stones round its foot. Then, after a bit of thought, a biscuit.', goto('leave')),
  at('leave', 'It stands there, full and dark and ready. You leave the matches underneath it, in the dry.', ...halfway('stranger', 'light')),
  at('light',
    say('As it happens, the other pair of paws is about today. There does not seem to be any reason to wait.', unset('stranger')),
    say('The lantern is here already, filled, with its back to the wind. There are matches underneath it, in the dry. Somebody has thought about this.', is('stranger', 1)),
    say('The lantern has burned right down, as lanterns do. Somebody has filled it again, and put fresh matches underneath it, in the dry.', is('stranger', 2)),
    choice('match', [opt('one', 'Use one match'), opt('wait', 'Wait for dark')], 'either')),
  at('one', 'One match does it. You had been ready to use the whole box, and you feel that this calls for sitting down and looking at it for a while.', goto('lit')),
  at('wait', 'You wait until it is properly dark, so as to do it justice. Then it is so dark that you cannot find the matches. Then you can.', goto('lit')),
  at('lit', note('stranger', 2), 'A long way out something small turns, and comes on a little nearer to the land, and goes by. It does not stop. It did not need to.')),

  errand('ch7-q-spare-change', 'Spare Change', { est: 50,
    alt: 'A brass till on one counter and a wooden drawer of coins on another.',
    yarn: 'I have learned to say "keep the change" in seal. It is also a kind of cough.' },
  at('start',
    'The south half of the lamp shop has a drawer in it, full of small change. Nobody on this side has been able to pay for anything in months. They have only been able to be given change.',
    aster('Take it. The drawer as well. It sticks. You have to lift, and then say something nice.'),
    'You row it over. It is a heavy drawer, and it rattles, and it does not like the waves.',
    choice('say', [opt('lift', 'Lift, then praise'), opt('kind', 'Praise, then lift')])),
  at('lift', 'On the north side it goes into the till with a clunk. You tell it that it has a lovely finish. It slides open by itself.', goto('end')),
  at('kind', 'You tell it that nobody has ever been so glad to see a drawer. It opens before you have got the lid off the till.', goto('end')),
  at('end',
    rowan('It wants a nice word. I had been swearing at the till all winter. That will have been why.'),
    'Rowan pays off the entire wall, a coin at a time. At the bottom of the drawer is a folded slip. It says "IOU one wick, R." It is very old.',
    rowan('Oh. Well. I had better take that over myself, some time.'))),
];

const run = (defId: string) => ({ k: 'run' as const, kind: 'scene' as const, defId });
export const quests: QuestDef[] = [
  { id: 'ch7-q-stranger', chapterId: 'ch7', title: 'Lantern for a Stranger', giver: 'ch7-rowan', requires: set('favor-oil'),
    blurb: 'Rowan has a lantern to spare, and an empty floe, and would rather not say what for. It is a job in two halves.',
    steps: [{ id: 'halves', text: 'One of you sets the lantern out. The other one lights it. Any day will do.', by: 'each', goal: { k: 'both', act: 'ch7-q-stranger' } }],
    give: { xp: 30, mats: { 'ember-salt': 1 } } },
  { id: 'ch7-q-spare-change', chapterId: 'ch7', title: 'Spare Change', giver: 'ch7-aster', requires: set('side'),
    blurb: 'The north has a till. The south has the change. There is a perfectly good boat.',
    steps: [{ id: 'row', text: 'Row the change drawer over to the other half of the shop.', by: 'either', goal: run('ch7-q-spare-change') }],
    give: { xp: 15, mats: { 'tumbled-glass': 3 } } },
  { id: 'ch7-q-nine-chimneys', chapterId: 'ch7', title: 'Nine Chimneys', giver: 'ch7-snowdrop', requires: set('side'),
    blurb: 'Snowdrop has nine chimneys written down. On clear nights there is a tenth. It moves about, and it has a very clean deck.',
    steps: [
      { id: 'look', text: 'Take a turn at Snowdrop\'s telescope.', by: 'either', goal: run('ch7-s-chimneys') },
      { id: 'coal', text: 'The tenth chimney has gone out. Find 2 ember salt to leave on its step. Do not knock.', goal: { k: 'collect', materialId: 'ember-salt', n: 2 } },
    ],
    give: { xp: 20, mats: { 'weathered-plank': 4 } } },
];

export const tendingScenes: SceneDef[] = [
  visit('ch7-tend-lantern', 'The One You Hung', { est: 40,
    alt: 'A lit lantern on the ice with fresh snow swept from around it.',
    yarn: 'Our lantern is still lit. Someone has knitted it a hat. It is a very small hat.' },
  at('start',
    say('The two big lanterns are out on their hooks. Someone has moved them a little closer together since the last time.', is('way', 1)),
    say('The small lights still go all the way along both edges. There are a few more jars than there were. One of them has jam in it.', is('way', 2)),
    'One of the lanterns is yours. You can tell, because it has a tag on it that says "THEIRS", with an arrow, in case anybody wonders.',
    say('There is a second tag. "To whoever left a light on the empty floe. We came in by it. We were only passing. Thank you."', is('stranger', 2)),
    choice('tend', [opt('trim', 'Trim the wick'), opt('polish', 'Polish the glass')])),
  at('trim', 'You trim it, and hold it up, and trim it a bit more. Two seals watch you from a window. They hold up a card. It says "9".', goto('end')),
  at('polish', 'You polish the side that faces the water. Then you do the other side too, since there are people on both sides of it now.', goto('end')),
  at('end', aster('It did not need it. But it likes to be asked.'))),

  visit('ch7-tend-one-shop', 'Bowline and Cleat', { est: 40,
    alt: 'A lamp shop with a long counter that has a small step in the middle.',
    yarn: 'The shop has one door again. They have both kept their own bell on it.' },
  at('start',
    'The counter has been put back. There is a step in the middle of it, about as high as a biscuit. Everybody who comes in runs a paw along it as far as the step, and then smiles.',
    rowan('We could plane that down.'),
    aster('We could.'),
    'The plane is hanging on the wall. It has a cobweb on it. The cobweb is being looked after.',
    choice('buy', [opt('lamp', 'Buy a small lamp'), opt('nothing', 'Just look around')])),
  at('lamp', 'Rowan rings it up. Aster hands you the change. It takes both of them, and rather longer than it needs to, and there is a short argument about string.', goto('end')),
  at('nothing', 'You just look around. Nobody minds. There is a stool with two cushions, and one of them is always warm.', goto('end')),
  at('end', fray('(Fray lies down along the step in the counter. It is exactly Fray\'s size.)'))),

  visit('ch7-tend-roll-call', 'No Pauses', { est: 40,
    alt: 'A large ring of seals round an ice hole at sundown, all talking at once.',
    yarn: 'I went to the roll call. It took half as long as it used to, and then everybody stayed for two hours.' },
  at('start',
    'It is sundown, and the Club is calling the roll. It is the same long list. It goes much faster now.',
    hazel('Aster Bowline.'),
    aster('Here. You can see that I am here. I am holding your cup.'),
    'It goes round the ring without a gap in it. At the end Hazel Fathom, asleep, turns over the paper. There are two names on the back in fresh ink. They are yours.',
    choice('answer', [opt('here', 'Say "here"'), opt('each', 'For each other')])),
  at('here', 'You say it at the same time. The whole ring stamps its feet twice, which is what they do. The ice says something back.', goto('end')),
  at('each', 'Each of you says that the other one is here. There is a pause, while the Club thinks that over. Then it is written down as correct.', goto('end')),
  at('end', snowdrop('Eighty-five!', set('count')), snowdrop('That is everyone. I am going to need a bigger notebook.', unset('count')))),
];
export const tending: TendingDef[] = tendingScenes.map((s) => ({ id: s.id, chapterId: 'ch7', sceneId: s.id, weight: 10 }));

export const camp: CampDef = { id: 'ch7-camp', regionId: 'winterline', banterSetId: 'ch7-banter',
  promptIds: ['ch7-k-one-shop', 'ch7-k-small-signal', 'ch7-k-light-for'], vignettes: [
    { id: 'ch7-camp-1', text: 'Two lanterns on two floes. You have put your bedrolls exactly between them.' },
    { id: 'ch7-camp-2', text: 'Snow, coming straight down, in no hurry. The Kettle has a small round clearing all to itself, and so do you.' },
    { id: 'ch7-camp-3', text: 'You have dug a very good wall against the wind. The wind has gone round to the other side to admire it. You all move over.' },
    { id: 'ch7-camp-4', text: 'Somebody on the ice is singing a song with a gap in it. You hum in the gap. After a while so does the Kettle.' },
  ] };

export const oddJobs = jobs('ch7', 7, [
  ['three-wicks', 'Trim Three Wicks', 'Untie three Knots. Small scissors help.', { k: 'untie' }, 3],
  ['both-sides', 'Both Sides Reporting', 'Each of you plays a part in one untangling. Reports may differ.', { k: 'node', kind: 'untangle' }, 1, 'pair'],
  ['warm-the-cup', 'Warm the Cup First', 'Stop at a Kettle, and do it in the right order.', { k: 'kettle' }, 1],
  ['clear-the-step', 'Clear the Front Step', 'Settle two Squalls. Sweep outward.', { k: 'settle', family: 'squalls' }, 2],
  ['heard-you', 'Heard You the First Time', 'Settle two Reruns, and say thank you both times.', { k: 'settle', family: 'reruns' }, 2],
  ['same-hour', 'Lit at the Same Hour', 'Be In Sync once. Eight o\'clock is traditional.', { k: 'insync' }, 1, 'pair'],
]);

export const errands: ErrandDef[] = [
  { id: 'ch7-er-lanterns', name: 'Count the Lanterns', hours: 2, lootTableId: 'loot-errand-2h', rolls: 3, docket: [
    'Counted the lanterns. There were eighty-one. Counted again to be sure, and somebody had lit another one to be helpful.',
    'All lit. One was a very round window with a lamp in it, and the people in there gave me soup.',
    'Counted by walking along with a paw on each. My mitten now glows very slightly.',
    'One was out. It had a note on it: "Gone to bed." Left it as it was.',
    'Got to forty and met somebody counting from the other end. We agreed on a total and shook on it.',
  ], sendOffLines: [
    'Set off with a spare pair of mittens in the pocket. They were not mine. They were better.',
    'Somebody held up a lamp in the doorway until I was round the corner. I counted that one too.',
    'Was given a pencil with a string on it, so it could not get lost. It did not get lost.',
  ] },
  { id: 'ch7-er-soup', name: 'Take Soup North', hours: 8, lootTableId: 'loot-errand-8h', rolls: 8, docket: [
    'Took soup north. They had made soup to send south. Came home with exactly as much soup as I had set out with.',
    'The lid froze on. It arrived as a sort of bell. They have hung it up, and have asked for another.',
    'Delivered, still warm. The secret is to sing to it. The secret is actually a blanket, but I did also sing.',
    'Everyone had one spoonful and an opinion. The opinions were longer. There may be a committee.',
    'Stopped halfway for a rest, and a very small seal asked if I was the soup. I said yes. It seemed to matter a lot.',
  ], sendOffLines: [
    'The pot was wrapped in a good scarf before I left. The scarf had views about being lent. It came anyway.',
    'Was told to have some of it on the way. Did as I was told, at the first corner.',
    'There was a second spoon in the bag, just in case there was company. There was company.',
  ] },
];
