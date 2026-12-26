import { definePrompts } from '@/kits/rpg-content';
import type { BanterSetDef, CampDef } from '@/kits/rpg-engine';
import {
  both, check, choice, exchange, give, goto, halves, hero, is, line, note, opt, quest, say, scene, settle, spotlight, tending as visits,
  visit, when,
} from '../_kit';

const region = 'tin-whistle-cliffs';
const hawser = 'postmaster-hawser', yarrow = 'ch3-yarrow-lanyard', briar = 'ch3-briar-capstan';

export const camps: CampDef[] = [{
  id: 'ch3-camp', regionId: region, banterSetId: 'ch3-banter', promptIds: ['ch3-kp-post-yourself', 'ch3-kp-stamp', 'ch3-kp-letter'],
  vignettes: [
    { id: 'snow', text: 'Letters drift past the ledge like slow snow. One lands by the fire, addressed to somebody else, and waits politely.' },
    { id: 'pegs', text: 'The tent is pegged down with nine pegs, two rocks, and one of each of you.' },
    { id: 'lamp', text: 'Across the water a single lamp is lit on the Far Stack. On this side, up a small stair, so is another.' },
    { id: 'kettle', text: 'The wind blows the whistle back into the kettle. It takes three goes to get it out again.' },
    { id: 'tuesday', text: 'A puffin goes over, practicing turns where it thinks nobody can see. You both look hard at the fire.', if: [when('tuesday')] },
    { id: 'form', text: 'Somebody has left you a form for going to sleep. It is short. You both sign it.' },
    { id: 'with-yarrow', withGuest: 'yarrow-lanyard', text: 'Yarrow has sorted the firewood by destination. All of it is going to the fire. It took an hour.' },
    { id: 'with-briar', withGuest: 'briar-capstan', text: 'Briar has set a lamp on the far side of the camp, for the look of it, and answers it now and then.' },
    { id: 'with-parcel', withGuest: 'unclaimed-parcel', text: 'The Parcel has been given the warm spot. It is ticking a little slower. You think it may be asleep.' },
    // Lodgers from the first three islands come along too.
    { id: 'with-bramble', withGuest: 'bramble-cleat', text: 'Bramble is watching four hundred steps go up a cliff, and has begun, quietly, to price the handrail.' },
    { id: 'with-fennel', withGuest: 'fennel-bowline', text: 'Fennel would like it known that the bunting was once one color, and could be again.' },
    { id: 'with-sock', withGuest: 'odd-sock', text: 'The Odd Sock is pegged on the guy rope and has filled with wind. It is, for tonight, a whole leg.' },
    { id: 'with-burdock', withGuest: 'burdock-shackle', text: 'Burdock found one weed on the whole cliff and is sitting next to it so that it is not on its own.' },
    { id: 'with-wrasse', withGuest: 'the-wrasse', text: 'The wrasse has seen the view. It has turned the bowl round. It will let you know.' },
    { id: 'with-clover', withGuest: 'clover-thimble', text: 'Clover is writing in the notebook with one hand and holding it shut with the other, because of the wind.' },
    { id: 'with-mallow', withGuest: 'mallow-grommet', text: 'The wind has taken the lid off the soup. Mallow says that is the wind asking for the recipe.' },
    { id: 'with-sedge', withGuest: 'sedge-halyard', text: 'The lamp has gone out twice. The third time, Sedge gave it a look, and it has burned straight up ever since.' },
    { id: 'with-gull', withGuest: 'a-gull', text: 'The Gull has read an envelope aloud to everyone. It was the address. It got a good laugh.' },
  ],
}];

export const banter: BanterSetDef[] = [{ id: 'ch3-banter', exchanges: [
  ...exchange('ch3-b-one-line', [
    hero('a', 'One long letter a year, or one line every day?'),
    hero('b', 'One line. Every day.', { bold: 'Both. Send both.', wry: 'One line. I have seen your handwriting.' }),
    hero('a', 'What would the line say?'),
    hero('b', 'Ask me tomorrow.', { gentle: 'Depends on the day. Ask me tomorrow.' }),
  ]),
  ...exchange('ch3-b-hat', [
    hero('a', 'Your hat has gone.'),
    hero('b', 'It will be back.', { sunny: 'It will be back! Look at it go!', dreamy: 'It was never really mine. We were just seeing a lot of each other.' }),
    hero('a', 'It has turned left.', { steady: 'It has turned left. Everything turns left. Give it a minute.' }),
  ]),
  ...exchange('ch3-b-steps', [
    hero('a', 'How many steps is that?', { fussy: 'That is three hundred and twelve. I would like it checked.' }),
    hero('b', 'I stopped counting at the gull.', { curious: 'Do you count the landing? Is a landing a step?', bold: 'Not enough. Race you to the bell.' }),
    hero('a', 'There was a gull?'),
  ]),
  ...exchange('ch3-b-post', [
    hero('a', 'What is the best thing you ever got in the post?'),
    hero('b', 'A box with a smaller box in it.', { curious: 'A map with one corner torn off. I still wonder.', sunny: 'A postcard that only said "HELLO"! In crayon!' }),
    hero('a', 'What was in the smaller box?', { dreamy: 'Do not tell me what was in it. I am enjoying the box.' }),
    hero('b', 'String. It was very good string.'),
  ]),
  ...exchange('ch3-b-form', [
    hero('a', 'If you had a form, what would it be for?'),
    hero('b', 'Permission to sit down.', { fussy: 'Correct Folding of Maps. Three pages. With pictures.', wry: 'Notice of Intent to Have a Nap.' }),
    hero('a', 'Granted.', { gentle: 'Granted. Here, there is room on this step.' }),
  ]),
  ...exchange('ch3-b-wind', [
    hero('a', 'It is only wind.'),
    hero('b', 'It is personal.', { steady: 'It is only wind. It will get tired before we do.', bold: 'Good. I have things to say to it.' }),
    hero('a', 'It just said something back.', { wry: 'It has just taken your sandwich. So, yes. A bit personal.' }),
  ]),
  ...exchange('ch3-b-dart', [
    hero('a', 'I threw that dart away from us.'),
    hero('b', 'It has come back with a better nose.', { dreamy: 'Maybe it saw the sea and did not think much of it.', steady: 'It has come back. Keep it. That is a good dart.' }),
    hero('a', 'Did you fold that corner?'),
  ]),
  ...exchange('ch3-b-window', [
    hero('a', 'Which window did you go to?'),
    hero('b', 'All of them.', { gentle: 'The one with the smallest queue. The puffin looked tired.', fussy: 'The one marked "Start Here". It was not where you started.' }),
    hero('a', 'What did you get?', { sunny: 'Did you get a stamp? I got a stamp! It is on my elbow!' }),
    hero('b', 'A hat.'),
  ]),
] }];

export const prompts = definePrompts([
  { id: 'ch3-kp-post-yourself', text: 'What would you post to yourself, to arrive in a month?', tags: [region] },
  { id: 'ch3-kp-stamp', text: 'You get your own postage stamp. What is the picture?', tags: [region] },
  { id: 'ch3-kp-letter', text: 'Which letter, note or message have you kept, and where do you keep it?', depth: 'embers', tags: [region] },
]);

export const quests = [
  quest('ch3-q-second-wind', 'Second Wind', yarrow, 'It is Tuesday. Yarrow is on the ledge, not flying, in a very prepared way.', 20, [
    visit('line', 'Hold the other end of a kite line.', 'ch3-q-second-wind'),
  ], { needs: 'tuesday' }),
  quest('ch3-q-triplicate', 'Triplicate', hawser, 'One form, three windows. The windows have never met.', 15, [
    visit('stamp', 'Get one form stamped three times.', 'ch3-q-triplicate'),
  ]),
  quest('ch3-q-insufficient-address', 'Insufficient Address', undefined, '"To the one who waves from the ferry." You signed for it. The Shelf of Maybe is hopeful.', 30, [
    both('ask', 'One of you asks at the quay. One of you asks on the ferry.', 'ch3-q-insufficient-address'),
  ], { needs: 'favor-shelf' }),
  quest('ch3-q-unclaimed-hours', 'Unclaimed Hours', yarrow, 'Ten letters nobody has claimed. Try again, or let rest. Five each, says Yarrow, so it is fair on the letters.', 30, [
    both('sort', 'Each of you sorts five letters.', 'ch3-q-unclaimed-hours'),
  ]),
  quest('ch3-q-parcel-of-wind', 'Parcel of Wind', 'barnaby-crank', 'Barnaby has sold a parcel of wind. It wants delivering. It wants to go the other way.', 20, [
    settle('sulks', 'Settle 2 Sulks out of the wrapping.', 'sulk', 2),
    visit('haul', 'Take the parcel to the quay.', 'ch3-q-parcel-of-wind'),
  ]),
];

const secondWind = scene('ch3-q-second-wind', 'On a Tuesday', {
  est: 60, region,
  alt: 'A puffin at the edge of a ledge with a kite line round its middle, looking straight ahead.',
  yarn: 'Something happened on a Tuesday. I was asked to put that it was nothing. It was nothing for eleven whole minutes.',
}, {
  start: [
    line(yarrow, 'You hold that end. You do not need to pull it. You do not need to do anything. Just have it.'),
    say('You have it. Yarrow walks to the edge, walks back, checks the knot, and walks to the edge.'),
    line(yarrow, 'Say something. Not about cake.'),
    check('hold', 'heart', 1),
  ],
  setback: [
    say('You say, "Not about what?" Yarrow laughs so suddenly that it turns into a step, and there was no more ledge.'),
    goto('air'),
  ],
  mixed: [
    say('You tell a long story about a hat. Halfway through, Yarrow says "I will just go and check the weather" and is gone.'),
    goto('air'),
  ],
  clean: [
    say('You say, "We have got it." That is all. Yarrow nods, twice, and leans out on nothing at all.'),
    give({ mats: { 'weathered-plank': 1 } }),
    goto('air'),
  ],
  air: [
    say('The line runs out, and goes tight, and hums. It feels like being waved at.'),
    line(yarrow, 'IT IS ONLY A TUESDAY! LOOK AT IT! IT GOES ALL THE WAY DOWN!'),
  ],
});

const triplicate = scene('ch3-q-triplicate', 'One Form, Three Hats', {
  est: 60, region,
  alt: 'Three windows, three hats on pegs, and one puffin eyeing one form.',
  yarn: 'The heroes had a form stamped at all three windows. The puffin has asked for the day off. There is a form.',
}, {
  start: [
    line(hawser, 'No window will stamp it until one of the others has. It is a sound system.'),
    say('On the far side of the glass, one puffin rolls its shoulders and picks up the first hat.'),
    check('stamps', 'wits', 2),
  ],
  setback: [
    say('You get all three stamps. You get them on your forehead, because of an unlucky sneeze.'),
    line(hawser, 'I will file you, then. Stand still. No. You may go. I have made a tracing.'),
  ],
  mixed: [
    say('You keep asking until all three windows agree to say yes at the same time. The puffin throws all three hats in the air.'),
    line(hawser, 'Irregular. Legible, however. I will allow it.'),
  ],
  clean: [
    say('You fold it in three. Each window gets a third, and each third looks as though the others have been done.'),
    line(hawser, 'That is either fraud or origami.'),
    say('It goes up on the wall as an example, of what is not stated.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const insufficientAddress = scene('ch3-q-insufficient-address', 'To the One Who Waves', {
  est: 65, region,
  alt: 'A letter with a very short address, held up against a harbor with one ferry in it.',
  yarn: 'We found out who waves from the ferry. It was not who I had written down. I had written down "everyone".',
}, {
  start: [
    say('The envelope says: "To the one who waves from the ferry." The ink is nearly gone. Somebody pressed hard.'),
    ...halves(['asked-quay', 'quay'], ['asked-ferry', 'ferry'], 'done'),
    choice('where', 'either', [opt('quay', 'Ask at the quay', 'quay'), opt('ferry', 'Ask on the ferry', 'ferry')]),
  ],
  quay: [
    note('asked-quay'),
    say('An old net mender puts down the net. "I never knew the name. I only waved back. Twenty past nine, for years."'),
    say('You hold out the letter. "Oh no," says the net mender. "I wrote that. It is for the other end." You already know which bench.', when('asked-ferry')),
  ],
  ferry: [
    note('asked-ferry'),
    line('oona-tack', 'Third bench on the left! Every morning! Captain Oona Tack always waved back, and hit the jetty twice!'),
    say('The passenger on the third bench reads it twice. "I thought it was only me."'),
    say('At twenty past nine you both look at the quay. Somebody there has put down a net.', when('asked-quay')),
  ],
  done: [say('Twenty past nine. The ferry goes by the quay. Two people wave, and then, for the first time, one of them gets off.')],
});

const unclaimedHours = scene('ch3-q-unclaimed-hours', 'Unclaimed Hours', {
  est: 65, region,
  alt: 'Two trays on a table marked TRY AGAIN and LET REST, and a small stack of letters.',
  yarn: 'Ten letters were sorted into two piles. Yarrow put the piles side by side. Nobody counted them. I nearly did.',
}, {
  start: [
    say('Five letters. Nobody has come for them. A bill. A drawing of a horse. "Sorry I was short with you." A library card. A pressed flower.'),
    line(yarrow, 'There is no answer sheet. I looked. You just hold each one a minute, and then you sort of know.'),
    choice('last', 'either', [opt('try', 'Flower: try again', 'try'), opt('rest', 'Flower: let rest', 'rest')]),
  ],
  try: [
    say('You put it on the left. It might find somebody. It would not mind trying.'),
    goto('trays'),
  ],
  rest: [
    say('You put it on the right. It looks well there, by the window.'),
    goto('trays'),
  ],
  trays: [
    line(yarrow, 'That is your five. I will leave the lamp on for the others.', { if: [when('hours-sorted', 'unset')] }),
    say('Yarrow sets the two sortings side by side under the lamp. They are not the same. Neither of them looks wrong.', when('hours-sorted')),
    note('hours-sorted'),
  ],
});

const parcelOfWind = scene('ch3-q-parcel-of-wind', 'This Way Up', {
  est: 60, region,
  alt: 'A brown paper parcel, tied with string, straining toward the sky like a balloon.',
  yarn: 'A parcel of wind was delivered. The customer opened it at once. We are still collecting the furniture.',
}, {
  start: [
    line('barnaby-crank', 'One parcel of wind, second-hand, one careful owner. Down to the quay with it. It thinks it is going up.'),
    say('It is tied to an anvil. The anvil is not touching the ground.'),
    check('parcel', 'brawn', 1),
  ],
  setback: [
    say('It takes you to the quay by way of the bell tower, two chimneys, and somebody\'s breakfast. It is quicker, in fact.'),
    goto('there'),
  ],
  mixed: [
    say('You walk it down, leaning like people in a painting of a gale.'),
    goto('there'),
  ],
  clean: [
    say('One of you gets on top and one gets underneath, and it goes down the cliff like a polite elephant.'),
    give({ mats: { 'weathered-plank': 1 } }),
    goto('there'),
  ],
  there: [
    say('The customer is a very small boat with a very large sail. It has been waiting all week, looking up.'),
  ],
});

const replyPaid = scene('ch3-t-reply-paid', 'Reply Paid', {
  est: 55, region,
  alt: 'A puffin in a cap waits at the foot of a long stair, holding an envelope and a lamp.',
  yarn: 'One letter goes up every morning and one comes down every night. Both by hand. There is a perfectly good postal service.',
}, {
  start: [
    say('There is a hook at the bottom of the Far Stack stairs now, for a lamp, and another beside it, for a second lamp.'),
    line(hawser, 'One goes up each morning. One comes down each night. It is not Union business. I have not filled in anything.'),
    line(hawser, 'I am told the form you brought is still on the wall. I have not had it taken down.', { if: [is('way', 1)] }),
    line(hawser, 'I know the stairs now. The third landing is not so bad. You need only walk slowly, and in company.', { if: [is('way', 2)] }),
    choice('letter', 'either', [opt('post', 'Offer to take it', 'offer'), opt('stairs', 'Ask of the stairs', 'stairs')]),
  ],
  offer: [
    line(hawser, 'Thank you. No.'),
    say('Two steps up, Hawser turns round. "But thank you," says the Postmaster, with no number on it.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
  stairs: [
    line(briar, 'Two steps at a time, every morning. I can hear it from the top. You did not get that from me.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const tuesdayFlight = scene('ch3-t-tuesday-flight', 'Tuesday Flight', {
  est: 50, region,
  alt: 'A puffin high over the bay, wings wide. On the ledge, everyone pretends to be busy.',
  yarn: 'Yarrow flew today. Nobody mentioned what day it was. We mentioned it afterward, at some length, with cake.',
}, {
  start: [
    say('Everyone on the launch ledge is extremely busy, facing outward, with nothing in their hands.'),
    say('Up there, against the blue, is Yarrow Lanyard. In the air. On a Tuesday. Pretending it is nothing.'),
    say('Yarrow does a loop round the hall roof, over the frame with the 7-C in it, and salutes.', is('way', 1)),
    say('Yarrow goes along the Far Stack stairs, step by step, the way you walked it, and salutes.', is('way', 2)),
    spotlight('brawn', 3, '{hero} has gone and stood by the end of the kite line, just in case. It is not needed. It is noticed.'),
    line(yarrow, 'WHAT DAY IS IT? NO! DO NOT TELL ME!'),
    say('Nobody tells. Somebody, very quietly, puts a cake on the table.'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
});

const pinned = scene('ch3-t-pinned', 'Form 2-W in the Wild', {
  est: 55, region,
  alt: 'A long ledge wall fluttering with small pinned notes in many hands.',
  yarn: 'People are pinning notes to each other all along the ledge. I read every one. That is my job. I had to sit down.',
}, {
  start: [
    say('Form 2-W has caught on. The whole length of the ledge is pinned with small notes, flapping in the right direction.'),
    say('"Back by six." "You were right about the soup." "Look up." One is a recipe. One just says "This step is a nice one."'),
    say('A small stamped slip says: "Two signatures always welcome. H."', is('way', 1)),
    say('A small neat slip says: "Went by the stairs. Slowly. Recommended. H."', is('way', 2)),
    choice('note', 'either', [opt('read', 'Read the small one', 'small'), opt('fix', 'Fix a loose pin', 'pin')]),
  ],
  small: [
    say('It is down at knee height, in crayon. "I did it again," it says. There is a drawing of a mailbag with feet.'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
  pin: [
    say('It was hanging by a corner. You press it flat. It says, "Whoever fixes this: hello."'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
});

export const lifeScenes = [secondWind, triplicate, insufficientAddress, unclaimedHours, parcelOfWind, replyPaid, tuesdayFlight, pinned];
export const tending = visits('ch3', ['reply-paid', 'tuesday-flight', 'pinned']);
