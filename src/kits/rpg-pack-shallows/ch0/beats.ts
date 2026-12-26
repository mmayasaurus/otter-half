import {
  banter, check, choice, fork, give, goto, is, line, note, opt, pick, say, scene, spotlight, star, thePull, toast, when,
} from '../_kit';
import { rungs } from './items';

const region = 'pebble-harbor';
const [bramble, fennel] = ['ch0-bramble-cleat', 'ch0-fennel-bowline'] as const;

const swornIn = scene('ch0-sworn-in', 'Sworn In', {
  est: 110, region,
  alt: 'The Ropewalk at dawn. A heron in an apron holds a clipboard among coils of rope.',
  yarn: 'Day 1. Two new Tenders were sworn in. The oath is one line long. They each got a different half of it right.',
}, {
  start: [
    say('The Ropewalk, early. Coils on every hook. One biscuit tin, empty.'),
    line('marigold-bilge', 'You are the new pair. You are late, or I am early. Either way, sign.'),
    line('marigold-bilge', 'Form 7-C. Notice of Intent to Be Brave. Two signatures required.'),
    choice('sign', 'alternate', [
      opt('neat', 'Sign neatly', 'oath', { set: [['signed', 1]] }),
      opt('big', 'Sign very large', 'oath', { set: [['signed', 2]] }),
      opt('read', 'Read it first', 'small-print'),
    ]),
  ],
  'small-print': [
    say('The small print reads: "The Order accepts no liability for weather, knots, or feelings."'),
    line('marigold-bilge', 'Nobody reads that. I wrote that.'),
    choice('sign-after', 'alternate', [
      opt('neat2', 'Sign neatly', 'oath', { set: [['signed', 1]] }),
      opt('big2', 'Sign very large', 'oath', { set: [['signed', 2]] }),
    ]),
  ],
  oath: [
    line('marigold-bilge', 'The oath. Repeat after me. A line has two ends.'),
    say('{a} says it. {b} says it. Not quite together.'),
    line('marigold-bilge', 'That will do.'),
    spotlight('heart', 2, '{hero} notices a third mug on the shelf, clean, and a fourth. Marigold moves in front of them.'),
    say('A frayed rope end, no longer than a hand, has hooked itself onto a pack strap.'),
    line('marigold-bilge', 'That is not regulation.'),
    say('It holds on harder. It seems delighted.'),
    line('marigold-bilge', 'Neither are you two. Keep it. Now. The harbor tied itself into a ball last night. The ferry is inside.'),
    give({ mats: { 'spare-line': 2 } }),
    line('marigold-bilge', 'Off you go. There are no biscuits.'),
  ],
});

const quay = scene('ch0-quay', 'Where the Ferry Was', {
  est: 20, region,
  alt: 'A quay at low light. A ball of rope the size of a house. A pelican addresses it.',
  yarn: 'The ferry is inside a ball of rope. The captain is outside it. Usually it is the other way about.',
}, {
  start: [
    say('Where the ferry was, there is rope.'),
    line('oona-tack', 'Captain Oona Tack is perfectly calm! So is the ferry! Nobody has asked the ferry!'),
    spotlight('wits', 2, '{hero} counts the rope. There is more of it than yesterday.'),
    say('Two loose threads slide out of the net loft and tie themselves to each other. Then they look at you.'),
  ],
});

const chandlery = scene('ch0-chandlery', 'Eleven Empty Hooks', {
  est: 90, region,
  alt: 'A chandlery full of empty hooks. An oystercatcher counts them with a pencil.',
  yarn: 'All the rope in the shop walked out overnight. The chandler has written down which way, and how rudely.',
}, {
  start: [
    say('The chandlery sells rope. Today it sells hooks.'),
    line(bramble, 'Eleven coils. Out the door, in the night, on their own. I have written it down.'),
    banter('ch0-banter'),
    say('There are drag marks on the boards. A great many, all crossing.'),
    check('marks', 'wits', 0),
  ],
  setback: [
    say('The trail goes into the fish crates. So do you.'),
    say('It comes out the other side, damp, and runs straight down the slip to the Knot.'),
    note('damp'),
    goto('after'),
  ],
  mixed: [
    say('The trail runs down the slip to the Knot. It also runs under a tray of cleats, which was on a shelf, and is now not.'),
    line(bramble, 'Forty cleats. I will put it on the Ropewalk\'s tab. Marigold will enjoy that.'),
    note('tab'),
    goto('after'),
  ],
  clean: [
    say('Eleven trails, and every one of them bends toward the slip, as if something down there had called.'),
    line(bramble, 'Hm. Boathooks. One each. I am lending them, against all judgment. There is a label. Read the label.'),
    give({ items: [rungs.boathook] }),
    goto('after'),
  ],
  after: [
    line(bramble, 'So it all went to the Knot. It would. I am not short of a ladder, by the way.'),
    say('Nobody had mentioned a ladder.'),
    line(bramble, 'I have not been short of a ladder for twenty years.'),
    note('met', 1),
  ],
});

const ferryQueue = scene('ch0-ferry-queue', 'The Queue for a Ball', {
  est: 90, region,
  alt: 'A long queue on a quay, facing a huge ball of rope. A turtle in it holds a paint pot.',
  yarn: 'There was a queue for the ferry although there was no ferry. I joined it for a while. It was well run.',
}, {
  start: [
    line('oona-tack', 'The queue will remain in a queue! Captain Oona Tack will board you the moment there is a ferry to board!'),
    say('The queue has been here since six. It has opinions about itself.'),
    line(fennel, 'I am only here to do the funnel. It wants one more coat.'),
    banter('ch0-banter'),
    say('Somebody near the front says a word about somebody near the back.'),
    check('queue', 'heart', 0),
  ],
  setback: [
    say('It settles. It settles into two queues, and you are holding a ticket for each.'),
    say('Both shuffle forward into the fish crates. You go too, out of politeness.'),
    note('damp'),
    goto('after'),
  ],
  mixed: [
    say('It settles, because you promised Tuesday.'),
    line('oona-tack', 'TUESDAY! You heard them! Captain Oona Tack is putting that promise on the Ropewalk\'s tab!'),
    note('tab'),
    goto('after'),
  ],
  clean: [
    say('You ask each of them where they are going. Most of them are going to see each other.'),
    say('Somebody hands you a coil of line. It had been following them.'),
    give({ mats: { 'spare-line': 1 } }),
    goto('after'),
  ],
  after: [
    line(fennel, 'There is a ladder I use, for the high part. Well. It is not mine, strictly.'),
    say('Fennel looks at the Knot, and then into the paint.'),
    line(fennel, 'I have been meaning to mention it.'),
    note('met', 2),
  ],
});

const turn = scene('ch0-turn', 'Low Tide', {
  est: 150, region, together: true,
  alt: 'Low tide. Two ladder feet stick out of a giant knot. A duckling points a pencil at them.',
  yarn: 'The harbor was tied up by a ladder. I mean around a ladder. The ladder did not do it on purpose.',
}, {
  start: [
    say('The tide goes out. It goes out from under the Knot, too, and the Knot has feet.'),
    line('dabble', 'Those are ladder feet. I have drawn it four, to be safe.'),
    say('One rung is branded: "B. CLEAT, CHANDLER".'),
    line('dabble', 'There is a slip caught in the rope. A lending slip! It is stuck.'),
    check('slip', 'finesse', 0),
  ],
  setback: [
    say('You get half. It says "Back Tues".'),
    say('The other half waves at you from inside the Knot. "F. Bowline", it says.'),
    goto('slip'),
  ],
  mixed: [
    say('It comes out whole. Your glove does not come out at all.'),
    say('"Lent to F. Bowline. One ladder. Back Tues." The Knot closes over the glove, satisfied.'),
    note('scuff'),
    goto('slip'),
  ],
  clean: [
    say('It slides out whole, and dry, as if waiting to be asked nicely.'),
    say('"Lent to F. Bowline. One ladder. Back Tues." On the back, in pencil, is a sum. It has been added up many times.'),
    give({ mats: { 'spare-line': 1 } }),
    goto('slip'),
  ],
  slip: [
    line('dabble', 'Which Tuesday?'),
    say('You think of Bramble, and a ladder nobody had mentioned.', is('met', 1)),
    say('You think of Fennel, looking into the paint.', is('met', 2)),
    say('The date on the slip is twenty years old.'),
    say('Bramble Cleat owns the ladder. Fennel Bowline borrowed it. Neither has spoken to the other since. The Knot wants pulling from both sides.'),
    say('You could tell them why. Or you could just ask for a hand.'),
    fork('tell-or-ask', 'way',
      { id: 'tell', label: 'Tell them straight', trait: 'wits', traitId: 'invoice', traitLabel: 'Talk invoices' },
      { id: 'ask', label: 'Just ask for help', trait: 'heart', traitId: 'funnel', traitLabel: 'Mention the funnel' }),
  ],
  'pre-invoice': [
    say('Bramble does the sum on a slate. "A shell a week, twenty years. I will fetch my good pencil."'),
    goto('way-a'),
  ],
  'pre-funnel': [
    say('Fennel: "Nearly done. It only wants one more coat." A pause. "Nobody has asked in a while."'),
    goto('way-b'),
  ],
  'way-a': [
    line(bramble, 'My ladder. In that.'),
    line(bramble, 'I will come. I will stand on the left. I will not be spoken to.'),
    spotlight('brawn', 2, '{hero} has brought a rung along. It speaks for itself.'),
    line(fennel, 'Oh. It is still there, then.'),
    spotlight('finesse', 2, '{hero} leaves the lending slip where Bramble looks. Bramble looks.'),
    line(fennel, 'I will bring the paint.'),
    goto('both-come'),
  ],
  'way-b': [
    line(bramble, 'You are Tenders and you want a chandler for a knot.'),
    line(bramble, 'Fine. Which side.'),
    spotlight('brawn', 2, '{hero} has brought a rung along. It speaks for itself.'),
    line(fennel, 'I am quite busy. With the funnel.'),
    spotlight('finesse', 2, '{hero} leaves the lending slip where Bramble looks. Bramble looks.'),
    line(fennel, 'Which side is Bramble on? No reason.'),
    goto('both-come'),
  ],
  'both-come': [
    say('They arrive at the same time, from opposite ends of the quay, each annoyed that the other is punctual.'),
  ],
});

const tieup = scene('ch0-tieup', 'The Reasonable Hurry', {
  est: 240, region, kind: 'tieup', together: true,
  alt: 'A quay with a long ladder across it. An oystercatcher and a turtle hold one end each.',
  yarn: 'The heroes untied the whole harbor with a ladder. I may have that the wrong way round.',
}, {
  start: [
    say('What is left of the Knot is loose rope with a ladder through the middle. Bramble stands left. Fennel stands right.'),
    line(bramble, 'You said Tuesday.'),
    line(fennel, 'It was going to be Tuesday. Then it was a bit past Tuesday. Then it seemed like a lot to walk in with.'),
    line(bramble, 'It is a ladder, Fennel. You walk in with it.'),
    line(fennel, 'The funnel is not finished.'),
    line(bramble, 'Then you will be needing it a while longer.'),
    thePull('ch0-pull'),
    say('Out past the last buoy, a line in the water begins to glow. It runs in and ties itself to the quay.'),
    say('It is a simple knot. It holds.'),
    // The festival. Everything from here can be left and come back to.
    line('oona-tack', 'The Reasonable Hurry sails at noon! Or shortly after! Captain Oona Tack makes no promises quietly!'),
    line(bramble, 'They told me straight. I respect that. I did not enjoy it.', { if: [is('way', 1)] }),
    line(bramble, 'A stubborn knot, they said. I have been called worse.', { if: [is('way', 2)] }),
    say('Bramble produces a glove from the wreckage. And, after a look, the other one.', when('scuff')),
    say('Bramble keeps glancing at the two of you, as if at a tool that worked.', when('styled')),
    line('marigold-bilge', 'I have filed your form. It was very neat. I found that suspicious.', { if: [is('signed', 1)] }),
    line('marigold-bilge', 'I have filed your form. The signatures ran onto the next one. You are also now a jetty.', { if: [is('signed', 2)] }),
    toast(), star(), pick('ch0-bunk'),
    line(bramble, 'Here. One rung each. I have cut two new ones. Those were tired.'),
    give(rungs.pair),
    line('dabble', 'I have written that the heroes untied the whole harbor with a ladder. It may have been the other way round.'),
    line('dabble', 'The biscuits have not arrived.'),
  ],
});

export const beats = [swornIn, quay, chandlery, ferryQueue, turn, tieup];
