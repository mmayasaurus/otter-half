import { definePrompts } from '@/kits/rpg-content';
import type { BanterSetDef, CampDef } from '@/kits/rpg-engine';
import {
  both, bring, check, choice, exchange, give, goto, halves, hero, is, line, note, opt, quest, say, scene, settle, spotlight, tending as visits,
  visit, when,
} from '../_kit';

const region = 'greenhush';
const [clover, burdock] = ['ch1-clover-thimble', 'ch1-burdock-shackle'] as const;

export const camps: CampDef[] = [{
  id: 'ch1-camp', regionId: region, banterSetId: 'ch1-banter', promptIds: ['ch1-kp-leave-alone', 'ch1-kp-small-garden', 'ch1-kp-let-go'],
  vignettes: [
    { id: 'wrasse', text: 'Green light. A wrasse hangs just outside the lamp\'s reach, watching you make tea, finding fault.' },
    { id: 'label', text: 'Someone has labeled the kettle. "Kettle. Do not fuss it." Nobody will admit to this.' },
    { id: 'roof', text: 'The kelp has closed over the camp like a tent. It is the best tent you have ever had. You would still like to see out.' },
    { id: 'seedling', text: 'A seedling has come up between the two bedrolls since supper. You both lie very straight.' },
    { id: 'long-way', text: 'You are still finding labels in your bedding. "Prefers the edge," says one.', if: [when('long-way')] },
    { id: 'patrol', text: 'Every hour a gardener goes by with a lamp and says that everything is fine. It is, until they say it.' },
    { id: 'with-burdock', withGuest: 'burdock-shackle', text: 'Burdock has trimmed the wick, the firewood and one of your bootlaces. An apology is pinned to each.' },
    { id: 'with-wrasse', withGuest: 'the-wrasse', text: 'There is a bowl by the fire now. The bowl has been judged adequate.' },
    { id: 'with-clover', withGuest: 'clover-thimble', text: 'Clover has a list for the evening. "Sit" has been ticked. "Sit still" has not.' },
    // The Pebble Harbor lodgers come along too.
    { id: 'with-bramble', withGuest: 'bramble-cleat', text: 'Bramble has asked what the kelp costs by the yard. Nobody knew. Bramble has written that down as well.' },
    { id: 'with-fennel', withGuest: 'fennel-bowline', text: 'Fennel says there are forty greens here and has started a list. It is at green six and wants another look.' },
    { id: 'with-sock', withGuest: 'odd-sock', text: 'The Odd Sock has hung itself on a frond to be nearer the lamp. It looks like a very small flag.' },
  ],
}];

export const banter: BanterSetDef[] = [{ id: 'ch1-banter', exchanges: [
  ...exchange('ch1-b-tidy', [
    hero('a', 'You tidied that frond very carefully.', { wry: 'You said sorry to that frond. Twice.' }),
    hero('b', 'It was the right amount.', { steady: 'It was the right amount. I measured.', bold: 'I could have taken twice as much off.' }),
    hero('a', 'The fish is still watching.'),
    hero('b', 'Let it watch.', { curious: 'What do you think it is writing down?' }),
  ]),
  ...exchange('ch1-b-noon', [
    hero('a', 'What time is it?'),
    hero('b', 'Noon.', { wry: 'Noon. It has been noon for eleven years.', dreamy: 'Green o\'clock.' }),
    hero('a', 'It cannot still be noon.', { fussy: 'It was noon at breakfast. I made a note.' }),
  ]),
  ...exchange('ch1-b-plants', [
    hero('a', 'Have you ever kept a plant?'),
    hero('b', 'One. It kept itself, mostly.', { gentle: 'One. I named it. That was where I went wrong.', bold: 'One. It lived. I will not be taking questions.' }),
    hero('a', 'What was it?', { curious: 'What was it? Where is it now? Does it write?' }),
    hero('b', 'Tall, by the end.', { sunny: 'Tall! So tall! We had to move the shelf!' }),
  ]),
  ...exchange('ch1-b-label', [
    hero('a', 'If you had a label, what would it say?'),
    hero('b', 'Keep out of drafts.', { steady: 'Water twice a week. Otherwise fine.', fussy: 'This way up.' }),
    hero('a', 'Mine would say "prefers company".', { wry: 'Mine would say "see other label".', dreamy: 'Mine would be blank, with a nice border.' }),
  ]),
  ...exchange('ch1-b-hush', [
    hero('a', 'It is so quiet I can hear it growing.', { gentle: 'Listen. That creak is a leaf making up its mind.' }),
    hero('b', 'That is my stomach.', { sunny: 'That is my stomach! Hello, stomach!' }),
    hero('a', 'It is thriving.'),
  ]),
  ...exchange('ch1-b-lamp', [
    hero('a', 'You have the lamp on the wrong side.'),
    hero('b', 'I have it on your side.', { gentle: 'I have it on your side. You keep finding the roots with your feet.', steady: 'Your side has the roots.' }),
    hero('a', 'Oh.', { wry: 'Oh. Well. Up a bit, then.' }),
  ]),
  ...exchange('ch1-b-string', [
    hero('a', 'We could tie string to the way in.'),
    hero('b', 'I did. Fray ate it.', { bold: 'I did. Fray tied it to the wrong tree and is standing by the decision.', curious: 'I did. The string has come back on its own. How?' }),
    hero('a', 'It looks pleased.', { sunny: 'It looks so pleased, though.' }),
  ]),
  ...exchange('ch1-b-vote', [
    hero('a', 'Five to five, every time.'),
    hero('b', 'We are only two. We would be one to one.', { fussy: 'With two you cannot even have a majority. I have looked into it.', dreamy: 'Two is a very small circle. More of a line.' }),
    hero('a', 'We could take turns.', { steady: 'So we take turns. That is all that is.' }),
  ]),
] }];

export const prompts = definePrompts([
  { id: 'ch1-kp-leave-alone', text: 'What grows best when you leave it alone? What does not?', tags: [region] },
  { id: 'ch1-kp-small-garden', text: 'You get a garden the size of a tablecloth. What goes in it?', tags: [region] },
  { id: 'ch1-kp-let-go', text: 'What is something you are glad you let go of?', depth: 'embers', tags: [region] },
]);

export const quests = [
  quest('ch1-q-second-opinion', 'A Second Opinion', burdock, 'Burdock would like to know which frond the wrasse dislikes. Two readings would be more scientific.', 30, [
    both('mark', 'Each of you marks the frond you think it dislikes.', 'ch1-q-second-opinion'),
  ]),
  quest('ch1-q-night-shears', 'Tool Shed', burdock, 'The tool shed is stuck shut. Something small and round is doing the sticking.', 20, [
    settle('limpets', 'Settle 3 Limpets off the shed door.', 'limpet', 3),
    visit('door', 'Now the door itself.', 'ch1-q-night-shears'),
  ]),
  quest('ch1-q-form-3-g', 'Form 3-G', clover, 'Permission to Compost, again. The Circle has composted the last form.', 15, [
    visit('sign', 'Talk three spines into signing.', 'ch1-q-form-3-g'),
  ]),
  quest('ch1-q-lamp-round', 'Lamp Round', undefined, 'The lamplighter owes you a round, and has two poles.', 30, [
    both('row', 'Each of you lights one side of the row.', 'ch1-q-lamp-round'),
  ], { needs: 'favor-lamp' }),
  quest('ch1-q-cuttings', 'Cuttings for the Ropewalk', 'bosun-thistle', 'Cuttings: wanted, three. Line to tie them: wanted, three. Reason: morale.', 15, [
    bring('line', 'Bring 3 spare line. Cuttings: three. Thanks: one.', 'spare-line', 3),
  ]),
];

const secondOpinion = scene('ch1-q-second-opinion', 'A Second Opinion', {
  est: 60, region,
  alt: 'A large fish regards two fronds. An urchin waits beside it with a pot of chalk.',
  yarn: 'The wrasse was asked for its opinion. It had several. None were about the kelp.',
}, {
  start: [
    line(burdock, 'It keeps looking at one of these two. I would like to know which it dislikes, so I can apologize to the right one.'),
    say('The wrasse looks at the left frond. It looks at the right frond. It has never been harder to read.'),
    say('It seems to know you, and to have thought it over since.', is('wrasse', 1)),
    say('It has not finished with you from last time.', is('wrasse', 2)),
    choice('frond', 'either', [opt('left', 'Mark the left one', 'marked'), opt('right', 'Mark the right one', 'marked')]),
  ],
  marked: [
    say('You put a chalk cross on it. The wrasse swims up to the cross, reads it, and looks at you for a good deal longer than it looked at the kelp.'),
    line(burdock, 'It will want a second opinion. Not a better one. Just another.', { if: [when('opinion', 'unset')] }),
    say('Two crosses now. The wrasse considers both, and both of you. It dislikes neither frond. That leaves two candidates.', when('opinion')),
    note('opinion'),
  ],
});

const shed = scene('ch1-q-night-shears', 'The Door Itself', {
  est: 60, region,
  alt: 'A shed door swollen into its frame. An urchin holds the handle, which has come off.',
  yarn: 'The shed is open. It is full of shears. There were enough for everybody the whole time.',
}, {
  start: [
    say('The Limpets have gone. The door has not noticed. It has been shut so long that it believes it is a wall.'),
    line(burdock, 'I have the handle. I have had the handle since Tuesday. The rest would not come.'),
    check('door', 'brawn', 1),
  ],
  setback: [
    say('The door stays. The wall comes off around it, politely, in one piece.'),
    goto('open'),
  ],
  mixed: [
    say('It opens, with a noise that wakes the row. Eleven lamps come on. You wave until they go off again.'),
    goto('open'),
  ],
  clean: [
    say('One shove, low down, near the hinge. It swings as if it had been oiled this morning.'),
    give({ mats: { 'weathered-plank': 1 } }),
    goto('open'),
  ],
  open: [
    say('Inside, on hooks: twenty pairs of shears, sharp and never used. Each has a gardener\'s name on the handle.'),
    line(burdock, 'Samphire made us one each. Nobody said. Did everybody know? I am going to go and ask everybody.'),
  ],
});

const form3g = scene('ch1-q-form-3-g', 'Permission to Compost', {
  est: 60, region,
  alt: 'Three stern urchins on a bench, arms folded, beside a form and one pencil.',
  yarn: 'Form 3-G has been signed by three spines. One signed twice, from relief.',
}, {
  start: [
    line(clover, 'Three signatures. They are all on that bench. They have all read it. That is the difficulty.'),
    say('Three gardeners look at you over the tops of three identical pairs of spectacles.'),
    check('bench', 'heart', 1),
  ],
  setback: [
    say('You begin to explain compost. They explain it back to you, for some time, correcting your posture.'),
    say('Having explained it so well, they find they are in favor of it.'),
  ],
  mixed: [
    say('They will sign if you hold their knitting while they do it. All of it. It is all one piece.'),
    say('They sign. You are let out of the sleeve at sunset, or when sunset would be.'),
  ],
  clean: [
    say('You ask what they grew first. All three answer at once, and then to each other.'),
    say('The form goes along the bench and comes back signed.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
});

const lampRound = scene('ch1-q-lamp-round', 'Lamp Round', {
  est: 60, region,
  alt: 'A long row of dark lamps on both sides of a path, and one lit pole at the near end.',
  yarn: 'The lamps are lit on both sides now. From the far end it looks like a path. From this end it looks like two.',
}, {
  start: [
    say('The lamplighter hands you a pole with a small flame at the end and nods down the row. "Never look at the flame," the lamplighter says. "Look at the next lamp."'),
    ...halves(['lamps-left', 'left'], ['lamps-right', 'right'], 'done'),
    choice('side', 'either', [opt('left', 'The left side', 'left'), opt('right', 'The right side', 'right')]),
  ],
  left: [
    note('lamps-left'),
    say('The left side is the old side. The lamps lean. Each one takes a moment to remember, and then does.'),
    say('Across the path, the other row is already burning. The two lights meet in the middle and you can see your feet.', when('lamps-right')),
  ],
  right: [
    note('lamps-right'),
    say('The right side is all bends. You light a lamp and there is a snail, and it says good evening with its whole head.'),
    say('Across the path, the other row is already burning. The two lights meet in the middle and you can see your feet.', when('lamps-left')),
  ],
  done: [say('Both sides are lit. You walk down the middle and back, once, for no reason at all.')],
});

const yearTen = scene('ch1-t-year-ten', 'Year Ten', {
  est: 55, region,
  alt: 'An urchin at a sunlit bench with a new notebook, open at an empty first page.',
  yarn: 'Clover has a new notebook. I lent a pencil. It has not been needed yet and I would like it back.',
}, {
  start: [
    say('There is sun on the potting bench. Clover has a new notebook, open at the first page. It is blank.'),
    line(clover, 'It has been blank for a week. I have sharpened four pencils. I have written "Year ten" and rubbed it out.'),
    line(clover, 'You read me the list, out loud. It was easier to do than to write.', { if: [is('way', 1)] }),
    line(clover, 'You let me choose. Now I want to write down how I chose, and it is only "I looked".', { if: [is('way', 2)] }),
    say('Outside, somebody cuts a frond, and nobody winces.', is('first-cut', 1)),
    say('Outside, somebody asks why that frond, and somebody tells them.', is('first-cut', 2)),
    choice('page', 'either', [opt('date', 'Start with today', 'today'), opt('blank', 'Leave a page free', 'free')]),
  ],
  today: [
    say('Clover writes: "Sunny." Then looks at it for a while, and underlines it.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
  free: [
    say('Clover turns to the second page, and writes three lines without stopping.'),
    line(clover, 'The first can wait. Somebody may want to put something in front.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
});

const wrasseNotes = scene('ch1-t-wrasse-notes', 'The Wrasse Has Notes', {
  est: 50, region,
  alt: 'A large fish swims beside two travelers down a wide, sunny garden path.',
  yarn: 'The fish approves of one thing. We do not know which. It has been an exciting afternoon.',
}, {
  start: [
    say('The wrasse is waiting at the gate. It falls in beside you, like an inspector.'),
    say('It nods to you. It is a small nod. A gardener drops a pot.', is('wrasse', 1)),
    say('It looks you over again, from the beginning, in better light.', is('wrasse', 2)),
    say('It pauses at the first stump on the list, which is very straight, and moves on.', is('way', 1)),
    say('It pauses at the stump Clover chose, goes round it twice, and moves on.', is('way', 2)),
    spotlight('wits', 2, '{hero} works out that it slows down at every bench. It has been counting the seats.'),
    say('At the end of the row it stops, and looks at the two of you for a long moment, and appears to approve of one thing.'),
    say('It does not say which thing.'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
});

const firstBed = scene('ch1-t-first-bed', 'Burdock\'s First Bed', {
  est: 50, region,
  alt: 'Six tiny seedlings in a neat bed, each with a paper label almost as big as itself.',
  yarn: 'Burdock has planted six seedlings. Each label is longer than the plant. I helped with the commas.',
}, {
  start: [
    say('Six seedlings, in a line, in the sun. Six labels, in a careful round hand.'),
    say('"Sorry about the wind." "Sorry if this is too near the others." "Sorry in advance."'),
    line(burdock, 'I followed the book for the spacing. Then I said sorry to the book.', { if: [is('way', 1)] }),
    line(burdock, 'Clover said put them where I like. I do not know what I like. I like here, it turns out.', { if: [is('way', 2)] }),
    choice('label', 'either', [opt('read', 'Read the last one', 'last'), opt('water', 'Admire the row', 'row')]),
  ],
  last: [
    say('The last label says: "You are doing very well." Burdock says that one was a mistake and is leaving it in.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
  row: [
    line(burdock, 'They have leaned. All six. Toward the light, look. I did not even ask them.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
});

export const lifeScenes = [secondOpinion, shed, form3g, lampRound, yearTen, wrasseNotes, firstBed];
export const tending = visits('ch1', ['year-ten', 'wrasse-notes', 'first-bed']);
