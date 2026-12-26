import { definePrompts } from '@/kits/rpg-content';
import type { BanterSetDef, CampDef } from '@/kits/rpg-engine';
import {
  both, check, choice, exchange, give, goto, hero, is, line, note, opt, quest, say, scene, settle, spotlight, tending as visits, visit, when,
} from '../_kit';

const region = 'the-mutterings';
const [mallow, sedge, tansy, gulls] = ['ch2-mallow-grommet', 'ch2-sedge-halyard', 'ch2-tansy-fender', 'ch2-the-gullible'] as const;

export const camps: CampDef[] = [{
  id: 'ch2-camp', regionId: region, banterSetId: 'ch2-banter', promptIds: ['ch2-kp-lyric', 'ch2-kp-rumor', 'ch2-kp-sentence'],
  vignettes: [
    { id: 'whistle', text: 'Fog so thick the fire looks like a rumor of a fire. The kettle whistles and something in the reeds whistles back, flat.' },
    { id: 'sleep', text: 'One of you says good night. The fog says it again, twice, in the voice of someone who means it.' },
    { id: 'stilts', text: 'The camp is on stilts. Every time somebody turns over, the whole evening leans a little to the left.' },
    { id: 'gull', text: 'A gull has joined you. It has told the next gull that there is soup. There is no soup. There are now nine gulls.' },
    { id: 'plugs', text: 'The earplugs are being used to stop the kettle rattling. It is the best work they have done.', if: [is('plugs', 1)] },
    { id: 'lamps', text: 'Far off along the causeway a lamp comes on, and then the next, and then the next, like someone thinking.' },
    { id: 'with-mallow', withGuest: 'mallow-grommet', text: 'Mallow has made supper and is watching the spoons. All of the spoons. At once.' },
    { id: 'with-sedge', withGuest: 'sedge-halyard', text: 'Sedge said "nice fire" an hour ago. The fire has been trying to live up to it.' },
    { id: 'with-gull', withGuest: 'a-gull', text: 'The Gull has told the tent that it is a castle. It has never looked so upright.' },
    // Lodgers from the first two islands come along too.
    { id: 'with-bramble', withGuest: 'bramble-cleat', text: 'Bramble lent the market a hook. There is a slip. The slip has the day, the hour and the weather on it.' },
    { id: 'with-fennel', withGuest: 'fennel-bowline', text: 'Fennel is painting the fog. It keeps moving. Fennel says that is no different from the ferry.' },
    { id: 'with-sock', withGuest: 'odd-sock', text: 'The Odd Sock is asleep in one of your boots. You had wondered why the boot looked pleased.' },
    { id: 'with-burdock', withGuest: 'burdock-shackle', text: 'Burdock trimmed the reeds round the camp and said sorry. The reeds said, "Sorry, and well done."' },
    { id: 'with-wrasse', withGuest: 'the-wrasse', text: 'The wrasse has had its bowl turned to face the fog. They are staring each other out. The fog is losing.' },
    { id: 'with-clover', withGuest: 'clover-thimble', text: 'Clover has labeled the stilts. One says "Leans. Let it."' },
  ],
}];

export const banter: BanterSetDef[] = [{ id: 'ch2-banter', exchanges: [
  ...exchange('ch2-b-reeds', [
    hero('a', 'Did you say left at the reeds?'),
    hero('b', 'I said nothing. I have said nothing for an hour.'),
    hero('a', 'Then who have I been agreeing with?', { wry: 'Then I owe the fog an apology. We had plans.' }),
  ]),
  ...exchange('ch2-b-hand', [
    hero('a', 'Is that your hand?'),
    hero('b', 'Is it cold?', { curious: 'How many fingers?', fussy: 'Is it clean?' }),
    hero('a', 'It is a railing.'),
    hero('b', 'Then no.', { bold: 'Then no. Mine is the one waving.', gentle: 'Then no. Here. This one is mine.' }),
  ]),
  ...exchange('ch2-b-loud', [
    hero('a', 'You are shouting.'),
    hero('b', 'I am being clear.', { bold: 'I AM BEING CLEAR.', gentle: 'Sorry. I was shouting at the fog. You were nearer.' }),
    hero('a', 'You were being clear about pancakes.', { dreamy: 'It was a beautiful thing to shout about pancakes, though.' }),
  ]),
  ...exchange('ch2-b-heard', [
    hero('a', 'What is the worst thing you ever misheard?'),
    hero('b', '"Bring a boat." I brought a goat.', { sunny: '"Bring a boat." I brought a goat! Everyone loved the goat!', steady: '"Bring a boat." I brought a goat. It worked out.' }),
    hero('a', 'Did it float?', { curious: 'Did it float? How long for? Whose goat?' }),
    hero('b', 'It had more sense.'),
  ]),
  ...exchange('ch2-b-code', [
    hero('a', 'We need a word for "stop, there is a step".', { steady: 'One word for "stop, there is a step". Short. Hard to mishear.' }),
    hero('b', 'Step.', { dreamy: 'Marmalade.', fussy: 'We have one. It is "step". You were not listening.' }),
    hero('a', 'That will do.', { wry: 'It has a certain something.' }),
  ]),
  ...exchange('ch2-b-soup', [
    hero('a', 'Was the soup good?'),
    hero('b', 'Very.', { sunny: 'It was the best soup of the week! We have only had two!', wry: 'I was too frightened to notice.' }),
    hero('a', 'Did you say so?'),
    hero('b', 'I am going back to say so.', { bold: 'From the bridge. With both hands.' }),
  ]),
  ...exchange('ch2-b-second', [
    hero('a', 'You always say "fine" in two ways.', { gentle: 'You have two kinds of "fine". I like the second one better.' }),
    hero('b', 'Which was that?', { curious: 'Do I? Which was that? Do the other one.' }),
    hero('a', 'The good one, I think.', { steady: 'The good one. The other has a full stop in it.' }),
  ]),
  ...exchange('ch2-b-leaflet', [
    hero('a', 'You kept the leaflet.'),
    hero('b', 'It makes a good hat.', { fussy: 'It was the only dry thing on the island.', sunny: 'It makes a very good hat! Look! It has a little boat on it!' }),
    hero('a', 'It says "mind without".', { dreamy: 'It says "mind", and then the fold. I like it better folded.' }),
  ]),
] }];

export const prompts = definePrompts([
  { id: 'ch2-kp-lyric', text: 'Which song lyric did you have wrong for years?', tags: [region] },
  { id: 'ch2-kp-rumor', text: 'What small, harmless rumor would you like to start about yourself?', tags: [region] },
  { id: 'ch2-kp-sentence', text: 'What is a sentence somebody said to you that you still like?', depth: 'embers', tags: [region] },
]);

export const quests = [
  quest('ch2-q-quiet-shift', 'Quiet Shift', sedge, 'Forty wicks want trimming before dark. Sedge has asked for help, by pointing.', 15, [
    visit('trim', 'Trim the wicks. Say nothing.', 'ch2-q-quiet-shift'),
  ]),
  quest('ch2-q-soup-of-record', 'Soup of Record', mallow, 'You owe a jar of dill. Mallow would rather have a word. One each.', 30, [
    both('word', 'Each of you picks one word for tonight\'s soup.', 'ch2-q-soup-of-record'),
  ], { needs: 'favor-soup' }),
  quest('ch2-q-proofs', 'Proofs', tansy, 'The new leaflet goes to the printer tonight. Tansy has found one mistake and suspects friends.', 15, [
    visit('read', 'Read the proofs.', 'ch2-q-proofs'),
  ]),
  quest('ch2-q-lantern-round', 'Lantern Round', sedge, 'The big lantern has not been up since the whispers got into the winch.', 20, [
    settle('whispers', 'Settle 3 Hearsays out of the winch.', 'hearsay', 3),
    visit('hoist', 'Hoist the big lantern.', 'ch2-q-lantern-round'),
  ]),
  quest('ch2-q-told-the-gulls', 'Told the Gulls', gulls, 'The Gullible are short of news. They would like some from each of you, separately, at once.', 30, [
    both('tell', 'Each of you tells the gulls one thing.', 'ch2-q-told-the-gulls'),
  ]),
];

const quietShift = scene('ch2-q-quiet-shift', 'Quiet Shift', {
  est: 60, region,
  alt: 'A frog trims a lantern wick with tiny scissors, one finger raised for quiet.',
  yarn: 'I was not allowed to say anything on this shift. It is all in here instead.',
}, {
  start: [
    say('Forty lanterns, forty wicks, two pairs of very small scissors. Sedge holds up one finger, and then points at the first row.'),
    say('Then Sedge tilts the scissors and raises an eyebrow. It is a question about angles.'),
    choice('gesture', 'alternate', [opt('nod', 'Nod', 'snip'), opt('point', 'Point', 'snip'), opt('shrug', 'Shrug', 'snip')]),
  ],
  snip: [
    say('Sedge appears to find this a complete answer.'),
    check('trim', 'finesse', 1),
  ],
  setback: [
    say('You trim one a little short. It goes out. You both look at it. Sedge pats it, and then you, in the same way.'),
    say('Thirty-nine lanterns is still a great many lanterns.'),
  ],
  mixed: [
    say('All forty, a bit uneven.'),
    say('The row looks as if it is telling a joke, slowly, from left to right.'),
  ],
  clean: [
    say('Forty snips, like rain on a hat. When the row is lit, every flame is the same height.'),
    say('Sedge looks down the row for a long while. "Good," Sedge says. That was the one for tonight.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const soupOfRecord = scene('ch2-q-soup-of-record', 'Soup of Record', {
  est: 60, region,
  alt: 'A toad holds chalk to a soup board with two blank spaces on it.',
  yarn: 'Tonight\'s soup was named by the heroes, one word each. I had two bowls so as to have read it properly.',
}, {
  start: [
    line(mallow, 'The board has room for two words. I have always done both myself. Tonight I would like it done by people I can blame, warmly.'),
    choice('word', 'either', [opt('brave', 'Brave', 'written'), opt('warm', 'Warm', 'written'), opt('late', 'Late', 'written')]),
  ],
  written: [
    say('Mallow chalks it up, steps back, tilts the board, and adds a small flourish that was not discussed. The soup, for its part, bubbles once, like somebody clearing a throat.'),
    line(mallow, 'It wants another. I will leave the gap. People will think it is on purpose. People are very kind about chalk.', { if: [when('soup-word', 'unset')] }),
    say('With the second word up, it reads like something you would cross a marsh for. Mallow says it out loud, and nobody at all hears it wrong.', when('soup-word')),
    note('soup-word'),
  ],
});

const proofs = scene('ch2-q-proofs', 'Proofs', {
  est: 60, region,
  alt: 'A young seal with a red pencil bends over a leaflet, frowning kindly.',
  yarn: 'I was asked to check a leaflet for spelling. I found nothing wrong, and was thanked, and asked to stop.',
}, {
  start: [
    line(tansy, 'It goes to the printer tonight. I found "Clean Brake". I have a feeling it brought friends.'),
    say('You find them. "Say goodbye to rope buns." "No strings, no fuzz." And, right at the end, in large type: "We never let you know."'),
    say('Tansy reads the last one twice. "It was supposed to say \'let you go\'," says Tansy. "No. Hang on. \'Let you down.\'"'),
    choice('fix', 'alternate', [opt('all', 'Fix all three', 'all'), opt('leave', 'Leave the last one', 'leave')]),
  ],
  all: [
    say('Three small red loops. It is now a perfect leaflet, and somehow says less.'),
    line(tansy, 'Thank you. The Captain does notice. Here is some glass. We still have so much glass.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
  leave: [
    line(tansy, 'Leave it. It is the only line in there that sounds like a person.'),
    say('It goes to the printer. Nine hundred copies. The Captain is said to have read one, and kept it.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const lanternRound = scene('ch2-q-lantern-round', 'The Big Lantern', {
  est: 60, region,
  alt: 'An enormous lantern on the ground beside a tall mast, a frog at the winch.',
  yarn: 'The big lantern is up. You can see it from the ferry. You can see the ferry from it. They wave.',
}, {
  start: [
    say('With the whispers out of it, the winch turns. The lantern at the end of it is the size of a rowboat, and has not been asked to do this for years.'),
    line(sedge, 'Up.'),
    check('hoist', 'brawn', 1),
  ],
  setback: [
    say('Up go you. Down stays the lantern. Sedge walks out along the arm, sits on the lantern\'s side, and you swap places at a stately pace.'),
    goto('lit'),
  ],
  mixed: [
    say('It goes up in jerks, ringing on every rung of the mast. The whole market counts along. They get to thirty and cheer at thirty-one.'),
    goto('lit'),
  ],
  clean: [
    say('Hand over hand, no stops. It goes up like a moon with an appointment.'),
    give({ mats: { 'tumbled-glass': 1 } }),
    goto('lit'),
  ],
  lit: [
    say('It lights both sides of the market at once. People on the left look up and find that people on the right are also looking up.'),
  ],
});

const toldTheGulls = scene('ch2-q-told-the-gulls', 'One Thing Each', {
  est: 55, region,
  alt: 'Gulls packed along a railing, every head tilted at the same angle.',
  yarn: 'The gulls put two pieces of news together and made a third. I have filed all three under "weather".',
}, {
  start: [
    line(gulls, 'One thing! Each! A true one! We will look after it!'),
    choice('news', 'either', [opt('moon', 'The moon is up', 'told'), opt('bread', 'Bread is Tuesday', 'told'), opt('boots', 'My boots are wet', 'told')]),
  ],
  told: [
    say('Forty heads tilt, all one way. Forty beaks practice it, silently, twice, to be sure.'),
    say('It goes down the railing and round the back and is gone. You hear it once more, far off, over the reeds, wearing a different hat. The gull nearest you is trembling, all over, with responsibility.'),
    line(gulls, 'Half a news! We have half a news! Who has the other half? We will wait here! We will not say a word!', { if: [when('gull-half', 'unset')] }),
    line(gulls, 'The moon has wet bread and it is up to its boots on Tuesday! PASS IT ON!', { if: [when('gull-half')] }),
    note('gull-half'),
  ],
});

const twoStalls = scene('ch2-t-two-stalls', 'Soup for Two Stalls', {
  est: 55, region,
  alt: 'A soup stall and a lantern stall side by side, one long bench in front of both.',
  yarn: 'The two stalls have moved closer. There is one bench now. I sat in the middle and got soup and a tan.',
}, {
  start: [
    say('The stalls have moved. Neither will say who moved first. There is one bench now, in front of both.'),
    line(mallow, 'It is only for the light. I cannot see what I am stirring. I never could.'),
    line(sedge, 'It is warm here.'),
    say('Two notes hang over the counter, a little spotted with soup. Nobody has offered to clean them.', is('way', 1)),
    say('Sedge still says it, most nights, out loud, at the bench. Mallow still drops something.', is('way', 2)),
    choice('bench', 'either', [opt('soup', 'Have the soup', 'soup'), opt('lamp', 'Trim the lamp', 'lamp')]),
  ],
  soup: [
    line(mallow, 'Well? No. Take your time. Well?'),
    say('You say it is good. Mallow hears that you said it is good.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
  lamp: [
    say('You hold it steady while Sedge snips. The light comes up on two bowls, side by side, one already half eaten.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const gullNews = scene('ch2-t-gulls', 'What the Gulls Are Saying Now', {
  est: 50, region,
  alt: 'Gulls on a railing, much closer together than before, all talking.',
  yarn: 'The gulls are still saying it. It has drifted. I corrected them, and now it is about me.',
}, {
  start: [
    say('You can hear the railing before you can see it.'),
    line(gulls, 'The ferry was a lime! It has been squeezed! There is a queue!', { if: [is('gull-told', 1)] }),
    line(gulls, 'The soup is wood! You can build with it! There is a shed!', { if: [is('gull-told', 2)] }),
    line(gulls, 'The Tenders came to kelp! They kelped! Everyone is kelped!', { if: [is('gull-told', 3)] }),
    line(gulls, 'We made one up! It is the best one! Nobody can check!', { if: [when('gull-told', 'unset')] }),
    line(gulls, 'Somebody wrote a thing down! With a pencil! It stayed the same all week! We are very worried!', { if: [is('way', 1)] }),
    line(gulls, 'Two people said a thing at once! It came out right! We are looking into it!', { if: [is('way', 2)] }),
    choice('gulls', 'either', [opt('correct', 'Correct them', 'correct'), opt('add', 'Add a bit', 'add')]),
  ],
  correct: [
    say('They listen very carefully, and thank you, and pass it on. By the end of the railing it is what it was before.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
  add: [
    line(gulls, 'AND THERE WAS A HAT!'),
    say('You have never seen forty gulls so happy.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const clearNight = scene('ch2-t-clear-night', 'Clear Night', {
  est: 55, region,
  alt: 'The market under a clear sky full of stars, every lantern reflected in still water.',
  yarn: 'No fog tonight. You could hear everything. Somebody dropped a spoon and forty people said "sorry".',
}, {
  start: [
    say('No fog. You can hear everything: a spoon, a page, somebody three stalls down deciding against a second bun.'),
    say('The market finds this slightly alarming. People keep lowering their voices and then apologizing for whispering.'),
    line(tansy, 'I returned the stock. All of it. I said there was no call for it.'),
    say('A folded note goes hand to hand along the bench, from one end to the other. Nobody opens it. It arrives.', is('way', 1)),
    say('Somebody says "good evening" at one end of the row. It gets all the way to the other end, and comes back as "good evening".', is('way', 2)),
    say('The reeds are quiet. One of them bends to you as you go by.', when('reeds')),
    spotlight('heart', 3, '{hero} says something too quietly to be written down. It is heard the first time.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
});

export const lifeScenes = [quietShift, soupOfRecord, proofs, lanternRound, toldTheGulls, twoStalls, gullNews, clearNight];
export const tending = visits('ch2', ['two-stalls', 'gulls', 'clear-night']);
