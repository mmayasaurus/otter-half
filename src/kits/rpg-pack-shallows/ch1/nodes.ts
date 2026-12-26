import { banter, check, choice, give, goto, line, note, opt, say, scene, spotlight } from '../_kit';
import { packet } from './items';

const region = 'greenhush';
const [clover, burdock] = ['ch1-clover-thimble', 'ch1-burdock-shackle'] as const;

const window = scene('ch1-s-window', 'The Tiny Window', {
  est: 75, region,
  alt: 'A gap in the kelp the size of a plate. A gardener\'s arm is reaching through it.',
  yarn: 'There is a window in the kelp. It is the size of a plate. It is the best view in town and there is a waiting list.',
}, {
  start: [
    say('There is a gap in the kelp the size of a plate. An arm comes out of it, feels about, and pats you on the nose.'),
    line('narrator', '"Trowel," says a voice on the far side. "It fell. It is on your side. Everything falls on your side."'),
    banter('ch1-banter'),
    say('The trowel is there. It is standing in the mud between two seedlings that are, by their labels, sensitive.'),
    check('trowel', 'finesse', 1),
  ],
  setback: [
    say('You have the trowel. You also have the window. It came off in your hand, frame and all, and there is now a door.'),
    say('"Oh," says the voice. "Well. That is where the door used to be."'),
  ],
  mixed: [
    say('Out it comes, clean. One seedling leans on your wrist and goes to sleep there. It is some time before you can leave.'),
    say('"Take your time," says the voice, passing you a cup of something green. "They used to have a door to sleep against."'),
  ],
  clean: [
    say('Two fingers, no leaves. The arm takes the trowel, vanishes, and comes back with a plank.'),
    say('"From the door," says the voice. "There was a door here, before all this. We do not need the wood."'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
});

const wrasse = scene('ch1-s-wrasse', 'The Wrasse', {
  est: 75, region,
  alt: 'A large, solemn fish blocks a kelp path, looking directly at two travelers.',
  yarn: 'A fish looked at us. I have written four pages about it and crossed out three.',
}, {
  start: [
    say('A fish is in the path. It is a large fish. It has the expression of someone reading a menu outside a restaurant.'),
    say('It looks at {a}. It takes its time. It looks at {b}. It takes the same amount of time, exactly.'),
    banter('ch1-banter'),
    say('There is no way round. There does not appear to be a question, either.'),
    check('be-looked-at', 'heart', 1),
  ],
  setback: [
    say('You smile at it. This is a mistake. It backs up two lengths and starts again from the beginning.'),
    say('In the end it moves over, and goes ahead along the row toward the oldest bed, in case you needed showing.'),
    note('wrasse', 2),
  ],
  mixed: [
    say('It moves aside by exactly one Tender. The other one goes through sideways, holding a hat, breathing in.'),
    say('It lingers by the oldest bed, looking up at the tallest frond, and then at you, and then up.'),
    note('wrasse', 2),
  ],
  clean: [
    say('You let yourselves be looked at. It is not so bad, once you stop holding your face.'),
    say('The fish goes to the oldest bed and looks up at the tallest frond for a long while. It has opinions. It leaves you a coil of line it was not using.'),
    note('wrasse', 1),
    give({ mats: { 'spare-line': 1 } }),
  ],
});

const labels = scene('ch1-s-labels', 'Every Frond Has a Label', {
  est: 90, region,
  alt: 'Hundreds of paper labels on kelp stems, all written in one slanting hand.',
  yarn: 'I copied out the labels. There are hundreds. The person who wrote them never once ran out of things to say to a plant.',
}, {
  start: [
    say('"Planted in the wet year. Do not fuss it." "Moved twice. Sulks." "This one is only pretending."'),
    say('Hundreds of them, one handwriting. The oldest is here somewhere, under all the others.'),
    banter('ch1-banter'),
    say('None of them has a date. They only mention each other.'),
    check('oldest', 'wits', 1),
  ],
  setback: [
    say('You narrow it to three. A gardener going by with a full barrow taps the fourth one, kindly, and does not stop.'),
    goto('found'),
  ],
  mixed: [
    say('You find it, by going from label to label like stepping stones. You are now ankle deep in somebody\'s seed bed.'),
    say('You put the seed bed back. You are fairly sure that is how it was.'),
    goto('found'),
  ],
  clean: [
    say('The one everyone else is planted "next to", "left of" or "away from". It is the middle of the whole garden.'),
    say('There is a seed packet pinned under it, with nothing written on it at all.'),
    give({ items: [packet] }),
    goto('found'),
  ],
  found: [
    say('The first label says: "First one. If it takes, there will be too many. Good."'),
    choice('read-on', 'alternate', [opt('more', 'Read on', 'more'), opt('leave', 'Leave them be', 'leave')]),
  ],
  more: [
    say('You read until the lamp burns down. By the end you would know that slant anywhere.'),
    note('labels'),
  ],
  leave: [
    say('You straighten the pin and leave it. Still, you have the slant of it now, the way you have a tune.'),
    note('labels'),
  ],
});

const nightShears = scene('ch1-s-night-shears', 'Night Shears', {
  est: 85, region,
  alt: 'A small urchin with shears freezes in the dark. A lamp is coming down the row.',
  yarn: 'Someone has been pruning at night. I will not say who. It rhymes with Murdock.',
}, {
  start: [
    say('Snip. A pause. "Sorry." Snip. A pause. "Sorry."'),
    line(burdock, 'Oh no. It is you. It is me. I only do the ones nobody is looking at.'),
    line(burdock, 'It wants it. It stands up straighter, after. I have a little chart.'),
    banter('ch1-banter'),
    say('A lamp turns the corner. Under it, a wide hat. Clover is coming down the row.'),
    check('cover', 'wits', 2),
  ],
  setback: [
    say('You say you are looking for a glove. You are wearing both gloves. Clover looks at the gloves.'),
    line(burdock, 'It was me. All of it. Since spring. Also the frond in the spring before that.'),
    note('burdock', 2),
    goto('after'),
  ],
  mixed: [
    say('You say the snipping was a crab. Clover says there are no crabs in Greenhush. A crab, passing, stops to listen.'),
    line(burdock, 'It was me. I cannot do this to the crab.'),
    note('burdock', 2),
    goto('after'),
  ],
  clean: [
    say('You ask Clover a question about feeding. Clover answers it for ten minutes. Burdock leaves on tiptoe, on a great many toes.'),
    note('burdock', 1),
    goto('after'),
  ],
  after: [
    say('Where Burdock has been cutting there is a patch the size of a tablecloth. It is the only part of the row that is growing.'),
    line(clover, 'That bit has always done well. I could not tell you why.'),
  ],
});

const compost = scene('ch1-s-compost', 'The Compost Question', {
  est: 75, region,
  alt: 'A steaming compost heap with a pair of small boots sticking out of it.',
  yarn: 'A form needed three names. The third name was asleep. We dug it out and it signed itself.',
}, {
  start: [
    say('Two gardeners stand by a heap with a clipboard. The heap is warm. The heap is snoring.'),
    line('narrator', '"Form 3-G," says one. "Permission to Compost. Three signatures. We have two."'),
    line('narrator', '"The third is in there," says the other. "We cannot move the heap without the form."'),
    banter('ch1-banter'),
    say('The boots are visible. The rest is, everyone agrees, a matter of digging.'),
    check('dig', 'brawn', 1),
  ],
  setback: [
    say('The heap comes to you. All of it, at once, warmly, like a very large dog.'),
    say('The third signatory sits up beside you, yawns, signs your sleeve, and goes back to sleep. They accept the sleeve.'),
  ],
  mixed: [
    say('You get the boots. Then, separately, the gardener. The boots are signed for. The gardener takes a little longer.'),
    say('It turns out all the cuttings from eleven years would fit in here. There have not been any cuttings.'),
  ],
  clean: [
    say('One lift, and out comes a gardener, upright, pen in hand, only a little steamed, mid-sentence.'),
    say('"...because a garden you never cut has nothing to feed it," says the gardener. "Good morning. Where do I sign?"'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
});

const lampOil = scene('ch1-s-lamp-oil', 'Lamps at Noon', {
  est: 70, region,
  alt: 'Half a row of lit lamps, half a row of dark ones, and a lamplighter with an empty can.',
  yarn: 'The lamplighter works all day because it is always night. I asked when the day off is. We both had to sit down.',
}, {
  start: [
    say('Half the row is lit. The other half is a lamplighter, sitting on an empty can, in the dark.'),
    line('narrator', '"I used to do dusk," the lamplighter says. "Just dusk. It was a nice little job."'),
    banter('ch1-banter'),
    say('The oil store is at the far end, down a great many steps. Your own lamp is full.'),
    choice('oil', 'alternate', [opt('lend', 'Lend our oil', 'lend'), opt('haul', 'Haul the cans', 'haul')]),
  ],
  lend: [
    say('It is just enough. The row comes up gold, one lamp at a time, all the way to the bend.'),
    line('narrator', '"I owe you a round," says the lamplighter. "I mean lamps. Come and do one with me. It is better with two."'),
    note('favor-lamp'),
  ],
  haul: [
    say('Down the steps, up the steps. One can each, one between you. The lamplighter counts them in, and then, to be safe, counts you in.'),
    line('narrator', '"Nobody has been down there in years," says the lamplighter. "Take a plank. The stairs are mostly spare."'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
});

const oldBed = scene('ch1-s-old-bed', 'The First Bed', {
  est: 80, region, tags: ['quiet'],
  alt: 'An old garden bed in deep shade. An urchin sits beside it without any tools.',
  yarn: 'We found Clover sitting down. I did not write anything for a bit. Then I wrote that.',
}, {
  start: [
    say('The oldest bed is at the bottom of the garden. There is a kneeler beside it with two dents worn into the cork.'),
    say('Clover is sitting on the edge. No hat, no lamp, no list.'),
    line(clover, 'This was the first one. I was here for it. I held the string.'),
    banter('ch1-banter'),
    line(clover, 'Samphire said, plant it as if you will not be here. I thought that was a strange thing to say to an apprentice.'),
    say('Under all that growth, the bed is quite bare. Nothing down here has had any light for years.'),
    spotlight('heart', 2, '{hero} sits down on the edge too, and does not ask anything. After a while Clover moves the hat over to make room.'),
    line(clover, 'I come down to check on it. There is nothing to check. I check anyway.'),
    say('The current moves overhead. For a second there is a coin of sun on the bare soil. All of you look at it until it goes.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
});

const barnabyPot = scene('ch1-s-barnaby-pot', 'A Flowerpot With Legs', {
  est: 70, region,
  alt: 'A flowerpot with crab legs and a price list. A single glove hangs from the rim.',
  yarn: 'A flowerpot tried to sell us a glove. It was our glove. It was a fair price, considering.',
}, {
  start: [
    say('One of the flowerpots has a price list.'),
    line('barnaby-crank', 'Barnaby Crank. I am potted, not planted. There is a difference, and it is the rent.'),
    line('barnaby-crank', 'You look like people who are short one glove.'),
    say('You check. You are now short one glove.'),
    banter('ch1-banter'),
    spotlight('wits', 2, '{hero} asks to see the receipt. It is made out to "Glove, one, found, on a hand".'),
    choice('glove', 'alternate', [opt('story', 'Pay with a story', 'story'), opt('swap', 'Offer the other', 'swap')]),
  ],
  story: [
    say('You tell the one about the ladder. The flowerpot laughs so hard that soil comes out, and then a worm, laughing.'),
    line('barnaby-crank', 'Take it. Take some line as well. I will be telling that one as mine by Thursday.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
  swap: [
    line('barnaby-crank', 'The pair? You are offering me the pair? Then I would have two gloves and no customer.'),
    say('Barnaby thinks about it until the pot tips, gives you the glove and some line, and asks you to leave before you do it again.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
});

export const nodes = [window, wrasse, labels, nightShears, compost, lampOil, oldBed, barnabyPot];
