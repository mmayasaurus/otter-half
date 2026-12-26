import {
  banter, check, choice, fork, give, goto, hands, is, line, note, opt, pick, say, scene, spotlight, star, thePull, toast, when,
} from '../_kit';
import { grafts } from './items';

const region = 'greenhush';
const [clover, burdock, samphire] = ['ch1-clover-thimble', 'ch1-burdock-shackle', 'ch1-samphire-thole'] as const;

const arrive = scene('ch1-arrive', 'Lamps at Midday', {
  est: 110, region,
  alt: 'Kelp so tall it blocks the light. A small urchin holds a lamp among hundreds of labels.',
  yarn: 'Greenhush is a garden that won. I wore my hat with the lamp on it. It was noon.',
}, {
  start: [
    say('You go down into green. Then into darker green. Somewhere overhead it is noon, reportedly.'),
    say('Lamps are lit along the row. An urchin in a wide hat is polishing one with great firmness.'),
    line(clover, 'Clover Thimble. Acting head gardener. Eleven years, acting. Welcome to Greenhush. It is thriving.'),
    line(clover, 'That is the opposite of a problem.'),
    banter('ch1-banter'),
    say('Every frond has a paper label, in one old, slanting hand. The path between them is as wide as a letter.'),
    line(clover, 'Do come through. Do not snap anything.'),
    check('through', 'finesse', 1),
  ],
  setback: [
    say('One frond snaps. It is a very small snap. Ten gardeners, none of whom you had noticed, wince in unison.'),
    line(clover, 'You will want the long way round. We will want you to want it.'),
    note('long-way'),
    goto('inside'),
  ],
  mixed: [
    say('Nothing snaps. Eleven labels come with you, stuck to you, and have to be returned one at a time, with apologies.'),
    line(clover, '"Do not fuss it." That one goes back on the left.'),
    goto('inside'),
  ],
  clean: [
    say('You go through like a draft. Not a leaf turns.'),
    line(clover, 'Hm. You have been in a garden before. Take some twine.'),
    give({ mats: { 'spare-line': 1 } }),
    goto('inside'),
  ],
  inside: [
    say('Inside, the whole garden is leaning on itself. You could not fit a sunbeam in sideways.'),
    line(burdock, 'We do not cut it. Nobody cuts it. I have never cut it. I want that understood.'),
    say('Nobody had asked.'),
  ],
});

const settle = scene('ch1-settle', 'Five Spines to Five', {
  est: 140, region, together: true,
  alt: 'Ten urchins in a ring round one frond. The smallest holds shears and a very small piece of kelp.',
  yarn: 'The Pruning Circle met to vote on one frond. It was five to five. I voted, and was told I was a duck.',
}, {
  start: [
    say('The gardeners remember you. Someone has put a splint on the frond.', when('long-way')),
    say('The Pruning Circle is in session. In the middle stands Burdock Shackle, holding shears and a very small piece of kelp.'),
    line(burdock, 'I only took a little off the side. And then I apologized to it.'),
    line(clover, 'The Pruning Circle does not prune. It is a circle for people who feel strongly about pruning.'),
    banter('ch1-banter'),
    say('They vote on it, there and then. One frond, cut or not cut. Five spines go up. Then the other five.'),
    line(clover, 'It has been five to five since I got here. You two are not from here. That may be of use.'),
    say('You could cut one frond, here, with everyone watching. Or you could cut nothing yet, and find out why nobody will.'),
    fork('one-frond', 'first-cut',
      { label: 'Cut one, openly', trait: 'brawn', traitLabel: 'Hold it steady' },
      { label: 'Find out why not', trait: 'heart', traitLabel: 'Ask the favorite' }),
  ],
  'pre-brawn': [say('Burdock says thank you to the frond, the shears and you, in that order.'), goto('way-a')],
  'pre-heart': [say('Clover points before thinking. It is the tall one. It is the one shading all the others.'), goto('way-b')],
  'way-a': [
    say('Ten gardeners hold very still. The shears close. The frond comes away.'),
    say('Nobody faints. One of the five who voted against leans over to look at the gap.'),
    spotlight('finesse', 2, '{hero} takes one leaf, so neatly it looks tidied.'),
    line(burdock, 'It is lighter. Is it lighter? There is a bit of floor.'),
    spotlight('wits', 2, '{hero} asks who planted it, and when, and why here. Nobody has been asked in years.'),
    goto('after'),
  ],
  'way-b': [
    line(clover, 'Samphire Thole planted every frond you can see. Taught most of us. Retired to the far reef.'),
    say('You ask what Samphire said about cutting. There is a silence with a lot of shuffling in it.'),
    spotlight('finesse', 2, '{hero} takes one leaf, so neatly it looks tidied.'),
    line(burdock, 'We have read the labels. The labels say do not fuss it. We never read past the labels.'),
    spotlight('wits', 2, '{hero} asks who planted it, and when, and why here. Nobody has been asked in years.'),
    goto('after'),
  ],
  after: [
    line(clover, 'There was a notebook, once. It went into the potting shed. The potting shed went into the kelp.'),
    line(clover, 'We think it is still in there. We have been leaving it be.'),
  ],
});

const turn = scene('ch1-turn', 'Past the Labels', {
  est: 130, region,
  alt: 'A potting shed wrapped in roots. An urchin reads a notebook by lamplight, spines flat.',
  yarn: 'We found the old teacher\'s notebook. It says to cut the kelp. It has said so for eleven years. Nobody asked it.',
}, {
  start: [
    say('The door gives. Inside: flowerpots, a stool, a smell of old rain. On the bench, square to the edge, a notebook.'),
    say('You know that slanting hand. You read it on a hundred labels.', when('labels')),
    say('Clover has followed you in. Clover has not been in here for eleven years and says so, twice.'),
    line(clover, 'It will be planting notes. How much to feed them. Samphire was very particular about the feeding.'),
    say('Clover opens it. It is not planting notes. It is a pruning calendar, one page for every year, all filled in ahead of time.'),
    spotlight('wits', 2, '{hero} turns the pages. Every year has a list. Only the first three are ticked.'),
    line(clover, '"Year nine. Take the tall ones first. Do not be soft about it."'),
    say('Clover turns the page. The last one is short.'),
    line(clover, '"If I am not here, do it anyway. Especially then."'),
    line(clover, 'Year nine was eleven years ago.'),
    say('Outside, very faintly, there is a snip, and then an apology.', is('first-cut', 1)),
    say('Nobody had read past the labels. Somebody has now.', is('first-cut', 2)),
    line(clover, 'We thought we were looking after it.'),
    say('Clover shuts the notebook, and does not put it down.'),
  ],
});

const plan = scene('ch1-plan', 'The List', {
  est: 140, region, together: true,
  alt: 'A ring of urchins with lamps before a wall of kelp. One holds a notebook, one a pair of shears.',
  yarn: 'There was a meeting. Everyone agreed. It was so unusual that they voted again to make sure.',
}, {
  start: [
    say('The whole Circle has come, with lamps. In front of them the kelp goes up and does not stop. This is the Overgrowth.'),
    say('Burdock is standing next to Clover, holding the good lamp. Nobody has mentioned the night shift.', is('burdock', 1)),
    say('Burdock is standing next to Clover. The night shift has been discussed. Burdock brought it up again, to be thorough.', is('burdock', 2)),
    line(burdock, 'Tall ones first, it says. I can see six tall ones. I have not touched any of them.'),
    line(clover, 'I have the notebook. I have the shears. I have a slight cold.'),
    say('Clover does not have a cold.'),
    say('The notebook has a list, in order. Clover has not looked at the list. Clover is looking at the kelp.'),
    fork('the-list', 'way',
      { label: 'Follow the book', trait: 'finesse', traitLabel: 'Mark the tall ones' },
      { label: 'Let Clover choose', trait: 'wits', traitLabel: 'Check the margins' }),
  ],
  'pre-finesse': [say('A loop of twine on each. By the end the row looks like a list.'), goto('way-a')],
  'pre-wits': [say('In the margin, small: "Ask C. C. always knew which." Clover reads it twice.'), goto('way-b')],
  'way-a': [
    say('So the list is read out, to the letter, from the top. The Circle repeats each line like a tide coming in.'),
    spotlight('brawn', 2, '{hero} has cleared a place for the cuttings without being asked.'),
    line(clover, 'It is all here. The order, the angle. Even where to stand. I am standing in the wrong place.'),
    spotlight('heart', 2, '{hero} notices Clover is holding the shears by the wrong end, for safety.'),
    goto('hands'),
  ],
  'way-b': [
    say('The notebook stays shut. Clover walks the row once, slowly, and stops at a frond as thick as a mast.'),
    spotlight('brawn', 2, '{hero} has cleared a place for the cuttings without being asked.'),
    line(clover, 'That one takes the light from forty others. I have thought so every single day.'),
    spotlight('heart', 2, '{hero} notices Clover is holding the shears by the wrong end, for safety.'),
    goto('hands'),
  ],
  hands: [
    ...hands({
      breakwater: 'Somebody broad is standing in the current. The cuttings go round.',
      whipcord: 'There is a loop of line on every tall frond now. The knots are very neat.',
      weatherhand: 'The murk thins for a moment. Clover can see the whole row.',
      kelpwright: 'Something warm has been put in Clover\'s hand. The shears stop shaking.',
      lightkeeper: 'A lamp is being held, quite still, where the old bed is.',
      rigger: 'There is a pulley. There was not a pulley a minute ago.',
    }),
    line(burdock, 'Will somebody tell Samphire Thole? It is a day to the far reef. I have the stamp. I have had the stamp for some time.'),
    choice('word', 'alternate', [
      opt('send', 'Send word', 'sent', { set: [['word-sent', 1]] }),
      opt('surprise', 'Let it be news', 'unsent'),
    ]),
  ],
  sent: [
    say('Burdock writes: "We are cutting it. Come if you like. Sorry about the eleven years." The stamp goes on crooked.'),
    goto('after'),
  ],
  unsent: [
    say('Burdock puts the stamp away again. "Samphire will see the light from there," Burdock says. "If there is light."'),
    goto('after'),
  ],
  after: [say('Somewhere up in the dark, the Overgrowth rustles, like someone turning over in bed.')],
});

const tieup = scene('ch1-tieup', 'Noon', {
  est: 240, region, kind: 'tieup', together: true,
  alt: 'Two urchins between tall fronds, a notebook and a pair of shears between them.',
  yarn: 'It got light. I took my hat off, and then put it on again, because it is a good hat.',
}, {
  start: [
    say('The Overgrowth has let go. What is left is a garden that is still, by any measure, too much.'),
    line(clover, 'I kept it exactly as she left it.'),
    line(burdock, 'It is not as she left it. It was knee high.'),
    line(clover, 'I know how high it was.'),
    line(burdock, 'I would hold the other handle. If you wanted. I have practiced, as you know.'),
    line(clover, 'Read it out. All of it. I will not interrupt.', { if: [is('way', 1)] }),
    line(clover, 'That one. I have known for eleven years it was that one.', { if: [is('way', 2)] }),
    thePull('ch1-pull'),
    say('Far up, where the green stops, a line of light runs out across the water and makes itself fast.'),
    say('The kelp sways once, and lets it by.'),
    // The festival.
    say('Lanterns go up from habit. Then somebody laughs, and they are all put out, and it is still bright.'),
    line(samphire, 'You let it get like that. Well. You have un-let it.', { if: [when('word-sent')] }),
    say('A postcard comes, from the far reef: "Heard you finally cut it. Good. S.T. The wrasse is not as clever as it looks."', when('word-sent', 'unset')),
    line(clover, 'We followed the list. I have started ticking.', { if: [is('way', 1)] }),
    line(clover, 'I chose. I would like that in the minutes. I chose, and it was fine.', { if: [is('way', 2)] }),
    say('The Circle has minuted the two of you. The minutes say "useful".', when('styled')),
    line(burdock, 'I told everyone about the night shears. They knew. They all knew. Somebody had been sharpening them for me.', { if: [when('burdock')] }),
    toast(), star(), pick('ch1-bunk'),
    line(clover, 'Two grafts, off the same stem. They take, if you keep them near each other. That is only botany.'),
    give(grafts),
    line('dabble', 'I have written that the heroes cut down a garden and everyone cheered. It reads oddly. I am leaving it.'),
    line('dabble', 'The fish did not cheer. The fish nodded.'),
  ],
});

export const beats = [arrive, settle, turn, plan, tieup];
