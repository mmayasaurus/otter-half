import { definePrompts } from '@/kits/rpg-content';
import type { BanterSetDef, CampDef } from '@/kits/rpg-engine';
import { both, check, choice, exchange, give, goto, halves, hero, is, line, note, opt, quest, say, scene, spotlight, tending as visits, untangle, visit, when } from '../_kit';
import { rungs } from './items';

const region = 'pebble-harbor';

export const camps: CampDef[] = [{
  id: 'ch0-camp', regionId: region, banterSetId: 'ch0-banter', promptIds: ['ch0-kp-borrowed', 'ch0-kp-first-day'],
  vignettes: [
    { id: 'bedrolls', text: 'First night out. The bedrolls are tied together with a knot that is clearly wrong. It holds.' },
    { id: 'kettle', text: 'Marigold has sent the Kettle along. It is dented on every side, like something with opinions.' },
    { id: 'crates', text: 'One of you still smells of the fish crates. The fire is doing what it can.', if: [when('damp')] },
    { id: 'harbor', text: 'From up here the Knot looks almost comfortable. The ferry bell goes clonk in its sleep.' },
    { id: 'with-bramble', withGuest: 'bramble-cleat', text: 'Bramble has counted the firewood, and the fire, and written both down.' },
    { id: 'with-fennel', withGuest: 'fennel-bowline', text: 'Fennel has brought a brush and is considering the kettle. The kettle has so far escaped.' },
    { id: 'with-sock', withGuest: 'odd-sock', text: 'The Odd Sock is drying by the fire. It was not wet. It just likes the company.' },
  ],
}];

export const banter: BanterSetDef[] = [{ id: 'ch0-banter', exchanges: [
  ...exchange('ch0-b-badge', [
    hero('a', 'Do we get a badge?'),
    hero('b', 'We got a form.', { bold: 'We got a form. I signed it very large.' }),
    hero('a', 'Is the form the badge?', { curious: 'Do you think the form is the badge?' }),
    hero('b', 'I think the rope is the badge.', { wry: 'The form is the badge, the pay and the pension.', gentle: 'I think you are meant to keep the rope.' }),
  ]),
  ...exchange('ch0-b-knots', [
    hero('a', 'How many knots do you know?', { sunny: 'I know four knots! How many do you know?' }),
    hero('b', 'Three. One of them is a mistake.', { fussy: 'Three, properly. I do not count the one that slips.', steady: 'Three. I use the one that works.' }),
    hero('a', 'Which one is holding the bag?', { gentle: 'Which one is holding the bag? It is all right if it is that one.' }),
    hero('b', 'We will find out.', { bold: 'The mistake. It is my best one.' }),
  ]),
  ...exchange('ch0-b-rope', [
    hero('a', 'The rope end has not let go since this morning.', { dreamy: 'The rope end hums, I think. Very low. Put your ear to it.' }),
    hero('b', 'Does it want something?', { curious: 'Does it eat? Do we feed it? What does rope eat?' }),
    hero('a', 'I think this was the thing it wanted.', { wry: 'A quiet life, I expect. It has picked badly.' }),
  ]),
  ...exchange('ch0-b-oath', [
    hero('a', 'You said "a line has two ends" and I said "a line has two friends".', { steady: 'We said the oath at two different speeds.' }),
    hero('b', 'I thought that was the rope talking.', { fussy: 'It is one line long. I had practiced it.', sunny: 'I liked yours! Yours was better!' }),
    hero('a', 'Nobody corrected us.', { dreamy: 'Maybe both of them are the oath.' }),
  ]),
] }];

export const prompts = definePrompts([
  { id: 'ch0-kp-borrowed', text: 'What is something you have borrowed for far too long?', tags: [region] },
  { id: 'ch0-kp-first-day', text: 'What do you remember best about a first day somewhere?', tags: [region] },
]);

export const quests = [
  quest('ch0-q-sole-mates', 'Sole Mates', undefined, 'An Odd Sock has settled down, and would like to know who with.', 30, [
    untangle('socks', 'Settle the socks in the net loft.', 'ch0-enc-sock-drawer'),
    both('pair', 'One of you finds the other sock. One of you finds the feet.', 'ch0-q-sole-mates'),
  ]),
  quest('ch0-q-biscuit-run', 'Biscuit Run', 'marigold-bilge', 'A crate has come in on the quay. It says BISCUITS. Marigold has said nothing, twice.', 15, [
    visit('crate', 'Haul the crate up to the Ropewalk.', 'ch0-q-biscuit-run'),
  ], { give: { items: [rungs.tin] } }),
];

const soleMates = scene('ch0-q-sole-mates', 'Sole Mates', {
  est: 70, region,
  alt: 'A single striped sock sits on a bollard, looking out to sea.',
  yarn: 'The heroes reunited two socks. I am told this is not usually Tender work. It was the best thing all week.',
}, {
  start: [
    say('The Odd Sock from the net loft is sitting on a bollard. It has the look of someone on a platform.'),
    ...halves(['sole-sock', 'find-sock'], ['sole-owner', 'find-owner'], 'platform'),
    choice('half', 'either', [opt('sock', 'Find its pair', 'find-sock'), opt('owner', 'Find the feet', 'find-owner')]),
  ],
  'find-sock': [
    note('sole-sock'),
    say('Under the ferry bench, wedged, striped the other way round: a sock with the same idea and opposite stripes.'),
    say('They do not rush at each other. They sit down, a small distance apart, and then less.'),
    say('Two large webbed feet come along the quay, and stop, and wiggle.', when('sole-owner')),
  ],
  'find-owner': [
    note('sole-owner'),
    line('oona-tack', 'Captain Oona Tack has had cold feet since spring and has told no one. Until now. Loudly.'),
    say('The feet in question are large, webbed, and expecting company.'),
    say('Two socks look up from the bollard at the same moment.', when('sole-sock')),
  ],
  platform: [
    say('There are two of them on the bollard now, and a pair of feet asleep below. You leave them to it.'),
  ],
});

const biscuitRun = scene('ch0-q-biscuit-run', 'Biscuit Run', {
  est: 75, region,
  alt: 'A large crate marked BISCUITS on a steep quay stair. A heron watches from the top.',
  yarn: 'A crate of biscuits came. It was a crate. I have crossed out one word.',
}, {
  start: [
    say('The crate says BISCUITS on all six sides. The stair is steep and has an audience.'),
    line('marigold-bilge', 'I did not order that. Bring it up at once.'),
    check('haul', 'brawn', 0),
  ],
  setback: [
    say('The crate prefers down. It takes four bounces. You take five.'),
    say('Second try, with Fray as the rope. It arrives.'),
    goto('open'),
  ],
  mixed: [
    say('Up it goes. So does the handrail, which came along to help.'),
    line('marigold-bilge', 'That was a good handrail.'),
    goto('open'),
  ],
  clean: [
    say('One of you lifts, one of you says "left a bit". It goes up as if it weighed nothing at all.'),
    give({ mats: { 'weathered-plank': 1 } }),
    goto('open'),
  ],
  open: [
    say('Inside is a smaller tin, and inside that is the smell of biscuits.'),
    line('marigold-bilge', 'As I thought. Keep the tin. Somebody may as well.'),
  ],
});

const ladder = scene('ch0-t-ladder', 'The Ladder Is Lent Again', {
  est: 55, region,
  alt: 'The chandlery. An empty hook where a ladder hangs, with a paper slip pinned to it.',
  yarn: 'The ladder is out on loan again. Everyone seems pleased about this, which I do not fully understand.',
}, {
  start: [
    say('The ladder is not at the chandlery. There is a new slip on the hook.'),
    line('ch0-bramble-cleat', 'Lent to F. Bowline. Back Tuesday. I wrote which Tuesday, this time.'),
    line('ch0-bramble-cleat', 'You told me straight, so I will tell you straight. I walked it over myself.', { if: [when('way', 'lt', 2)] }),
    line('ch0-bramble-cleat', 'A stubborn knot, you said. It was. I walked the ladder over myself, this time.', { if: [when('way', 'gte', 2)] }),
    choice('ask', 'either', [opt('funnel', 'About the funnel', 'funnel'), opt('hooks', 'Count the hooks', 'hooks')]),
  ],
  funnel: [
    line('ch0-bramble-cleat', 'One more coat, I am told. I have stopped asking of what.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
  hooks: [
    say('All present. One is new, and at ladder height.'),
    say('Fray counts the rungs from memory. It gets a different number each time and is happy with all of them.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
});

const secondCoat = scene('ch0-t-second-coat', 'Second Coat', {
  est: 55, region,
  alt: 'A sea turtle on a ladder beside a bright red ferry funnel, holding a dry brush.',
  yarn: 'The funnel is finished. I touched it to check. The funnel now has a wing print, which I am told is a feature.',
}, {
  start: [
    say('The funnel is one color. All of it. Fennel sits on the fourth rung, looking at it.'),
    line('ch0-fennel-bowline', 'It is done. I keep checking. It keeps being done.'),
    line('ch0-fennel-bowline', 'Nobody told me what you do after.'),
    line('ch0-fennel-bowline', 'You said it out loud, about the ladder. I have been trying that. I told the funnel it was finished.', { if: [is('way', 1)] }),
    line('ch0-fennel-bowline', 'You only asked for a hand. I have been trying that. Bramble held the pot.', { if: [is('way', 2)] }),
    spotlight('finesse', 2, '{hero} finds one bare spot, very small, near the rim. Fennel is so grateful it is hard to watch.'),
    choice('after', 'either', [opt('ferry', 'Admire the ferry', 'ferry'), opt('rest', 'Suggest the bell', 'bell')]),
  ],
  ferry: [
    line('oona-tack', 'Captain Oona Tack has the reddest funnel on this coast! There is one ferry on this coast! It stands!'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
  bell: [
    line('ch0-fennel-bowline', 'The bell. Oh, the bell is a disgrace. That could take years.'),
    say('Fennel is already down the ladder, looking for a smaller brush.'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
});

const biscuits = scene('ch0-t-biscuits', 'Biscuits Have Arrived', {
  est: 50, region,
  alt: 'The Ropewalk table. A heron stands beside a crate stamped BISCUITS, arms folded.',
  yarn: 'Biscuits have arrived. I wrote that before anyone opened the crate. I am learning.',
}, {
  start: [
    say('A crate has arrived. It is stamped BISCUITS. Dabble has made a small flag.'),
    line('marigold-bilge', 'Do not get attached.'),
    line('marigold-bilge', 'While you are here. There is a line on my tab that says "cleats, forty" or "one Tuesday". I have paid it.', { if: [when('tab')] }),
    line('marigold-bilge', 'You told those two the plain truth. It is a cheap way to do it. I approve of cheap.', { if: [is('way', 1)] }),
    line('marigold-bilge', 'You got two people to one rope by asking. Hm. I would have shouted.', { if: [is('way', 2)] }),
    choice('open', 'either', [opt('lid', 'Lift the lid', 'lid'), opt('leave', 'Leave it shut', 'shut')]),
  ],
  lid: [
    say('Rope. Good rope, neatly packed, with a card: "Sorry. We heard Ropewalk."'),
    line('marigold-bilge', 'Take some. I have some.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
  shut: [
    say('For as long as nobody lifts the lid, it is a crate of biscuits. You all stand round it for a while.'),
    line('marigold-bilge', 'Hm. Take some rope on your way out. I have some.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
});

export const lifeScenes = [soleMates, biscuitRun, ladder, secondCoat, biscuits];
export const tending = visits('ch0', ['ladder', 'second-coat', 'biscuits']);
