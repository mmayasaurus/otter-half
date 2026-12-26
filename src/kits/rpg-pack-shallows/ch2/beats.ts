import {
  banter, check, choice, fork, give, goto, hands, is, line, note, opt, pick, say, scene, spotlight, star, thePull, toast, when,
} from '../_kit';
import { earplugs, tins } from './items';

const region = 'the-mutterings';
const [mallow, sedge, tansy, gulls] = ['ch2-mallow-grommet', 'ch2-sedge-halyard', 'ch2-tansy-fender', 'ch2-the-gullible'] as const;

const arrive = scene('ch2-arrive', 'The Small Hours Market', {
  est: 130, region,
  alt: 'A foggy night market on stilts, split by an empty square. A sea lion waves from a neat barge.',
  yarn: 'We met a Captain Coral Key of the Clean Brake Company, who was extremely polite at us.',
}, {
  start: [
    say('A night market on stilts, in fog. Lanterns down the left side. Soup down the right. Nobody at all in the middle.'),
    say('A very clean barge is already moored at the good jetty. A sea lion in pressed blue steps off it, smiling.'),
    line('sorrel-quay', 'Tenders. In a pair. How traditional. Captain Sorrel Quay, the Clean Break Company. We arrived yesterday. One does like to be first.'),
    line('sorrel-quay', 'Do take a leaflet.'),
    say('The leaflet says: "Why mend what you can mind without?"'),
    choice('leaflet', 'alternate', [opt('take', 'Take the leaflet', 'polite'), opt('flip', 'Turn it over', 'upside')]),
  ],
  polite: [
    line('sorrel-quay', 'It is recycled. We believe in letting things go round.'),
    goto('quarrel'),
  ],
  upside: [
    say('Upside down it says much the same, but the little boat on the front looks less relaxed.'),
    line('sorrel-quay', 'Nobody has tried that. I will tell the printer.'),
    goto('quarrel'),
  ],
  quarrel: [
    banter('ch2-banter'),
    say('Left side and right side are not speaking. You ask what started it.'),
    check('ask-round', 'heart', 1),
  ],
  setback: [
    say('A lamp seller tells you it was about the ladle. Another says lamps. You are sold both, twice.'),
    goto('after'),
  ],
  mixed: [
    say('It was over a goat, you hear. Everyone on the left agrees about the goat. There has never been a goat here.'),
    goto('after'),
  ],
  clean: [
    say('Somebody trusts you with it, in a whisper: the soup said something rude about the lanterns. The soup did. Personally.'),
    give({ mats: { 'tumbled-glass': 1 } }),
    goto('after'),
  ],
  after: [
    say('Everyone is certain, and no two of the same thing. It started a week ago. That much matches.'),
    line(mallow, 'I heard what Sedge said. I heard it perfectly.'),
    line(sedge, 'I said it once.'),
  ],
});

const settle = scene('ch2-settle', 'Hear Nothing, Mind Nothing', {
  est: 130, region, together: true,
  alt: 'A seal in a company cap holds out a tray of earplugs. A barge glows softly in the fog.',
  yarn: 'A seal offered us earplugs. I put mine in, and wrote this, and then found I had written it very loudly.',
}, {
  start: [
    line(tansy, 'Good evening! Hear nothing, mind nothing! First pair is complimentary!'),
    say('Tansy Fender has a tray, a cap with a badge, and a smile that is not in the training.'),
    line(tansy, 'Half the market has them already. It is ever so peaceful. Nobody has argued since noon. Nobody has said good morning either.'),
    banter('ch2-banter'),
    say('Along the walkway two stallholders nod at each other, plugged, and both walk off offended.'),
    line(tansy, 'That is not in the leaflet.'),
    say('Tansy holds out the earplugs. You could put them in. Or you could stand in the fog and listen hard.'),
    fork('earplugs', 'plugs',
      { label: 'Take the earplugs', trait: 'wits', traitLabel: 'Run a test' },
      { label: 'Listen to the fog', trait: 'heart', traitLabel: 'Ask Tansy instead' }),
  ],
  'pre-wits': [say('One phrase, plugged and unplugged. The results are written on Tansy\'s leaflet, over the slogan.'), goto('way-a')],
  'pre-heart': [say('Tansy says the fog mostly tells seals they are late. Tansy has never been late.'), goto('way-b')],
  'way-a': [
    say('In they go. The market vanishes. It is lovely for as long as it takes to breathe out.'),
    say('Then you hear it perfectly well: the exact unkind thing you were expecting somebody to say. Nobody has said it.'),
    spotlight('finesse', 2, '{hero} has taken one plug and passed the other across. Between you, you hear both halves.'),
    spotlight('brawn', 2, '{hero} stands in the middle and lets both sides shout. It is quite like weather.'),
    line(tansy, 'You can still hear it? With both in? Could you put that in writing? No. Do not put that in writing.'),
    give({ items: [earplugs] }),
    goto('after'),
  ],
  'way-b': [
    say('You stand still. "Good evening," says somebody on the left, quite kindly, into the fog.'),
    say('"Good, leaving," somebody hears on the right. And, further down, "Could be evening." Neither of them answers.'),
    spotlight('finesse', 2, '{hero} has taken one plug and passed the other across. Between you, you hear both halves.'),
    spotlight('brawn', 2, '{hero} stands in the middle and lets both sides shout. It is quite like weather.'),
    line(tansy, 'It went in as one thing and came out as two. I sell the plugs. I have never actually listened.'),
    goto('after'),
  ],
  after: [
    say('It is something about the fog, then. Or something about the ears. You write down both.'),
    line('sorrel-quay', 'Diligent! I do admire it. The offer stands. It has its own little stand.'),
  ],
});

const turn = scene('ch2-turn', 'Nice Lanterns', {
  est: 140, region,
  alt: 'Two frogs at a stall in thick fog. One is proud. The other has started counting the lanterns.',
  yarn: 'The fog does not repeat what you say. It repeats what the other person was braced for. I said hello to it and it said nothing back, so I think it likes me.',
}, {
  start: [
    say('The story has come apart in your hands, and there is only more fog inside.'),
    say('At the end of the row two frogs are minding a stall. You say the first thing you can think of. "Nice lanterns."'),
    say('The proud one glows. "Nice lanterns," it repeats, and polishes one.'),
    say('The worried one goes pale. "Nine lanterns?" it says. "There were ten." It begins to count.'),
    say('Same fog. Same two words. You say it again, slower. The proud one glows brighter. The worried one gets to nine, and sits down.'),
    say('Even with the plugs in, you had each heard your own worst guess.', is('plugs', 1)),
    say('It had been the same with that good evening. It went in kind, and came out otherwise.', is('plugs', 2)),
    say('The fog is not repeating what was said. It is repeating what each listener was braced for.'),
    spotlight('heart', 3, '{hero} asks what Mallow was braced for that night. It was the first night of a new recipe.'),
    say('So you go and ask, one stall at a time, close enough that no fog fits in between.'),
    line(sedge, 'I said: "I would cross the whole marsh for your soup."'),
    say('A long breath. Then the other side of the square.'),
    line(mallow, 'It was: "I would toss the whole batch of your soup." I have not changed the recipe since. I have not changed anything.'),
    say('Neither has heard the other\'s half. In the square between them, something very large clears its throat.'),
  ],
});

const plan = scene('ch2-plan', 'The Size of a House', {
  est: 130, region, together: true,
  alt: 'A house-sized speech bubble sits on a market square between a soup stall and a lantern stall.',
  yarn: 'The Rumor is sitting on the square. It asked me if I had heard about me. I had not.',
}, {
  start: [
    say('The Rumor sits on the market square, between the two stalls, the size of a house. It has a different shape from every side.'),
    line('sorrel-quay', 'I have already offered the market a quotation. Unmooring, one island, with a discount for fog.', { if: [when('rival')] }),
    line(mallow, 'Whatever you do, do it quietly. No. Do it loudly. What have you heard?'),
    line(sedge, 'I could say it again.'),
    say('The Rumor turns round, all of it, very eagerly.'),
    line(sedge, 'Not to that.'),
    say('Fog cannot read. That is one way. Or you could each say it, plainly, at the same moment, one to each stall.'),
    fork('get-it-across', 'way',
      { label: 'Write it down', trait: 'finesse', traitLabel: 'Fold it very small' },
      { label: 'Say it out loud', trait: 'brawn', traitLabel: 'Stand in the fog' }),
  ],
  'pre-finesse': [say('A note the size of a thumbnail goes across the square. The Rumor looks for something bigger.'), goto('way-a')],
  'pre-brawn': [say('The fog goes round. There is a dry patch the size of a sentence.'), goto('way-b')],
  'way-a': [
    say('Two notes, one sentence each. Sedge writes slowly and blots it twice. Mallow writes straight off, and then holds on to it.'),
    spotlight('wits', 2, '{hero} counts the words. There are nine. There have always been nine.'),
    line(mallow, 'It looks shorter written down.'),
    spotlight('heart', 2, '{hero} notices both stalls keep one stool empty.'),
    goto('hands'),
  ],
  'way-b': [
    say('Two voices, one breath. You practice on a bucket. The bucket hears it correctly.'),
    spotlight('wits', 2, '{hero} counts the words. There are nine. There have always been nine.'),
    line(sedge, 'Together. Then there is no gap for it to get into.'),
    spotlight('heart', 2, '{hero} notices both stalls keep one stool empty.'),
    goto('hands'),
  ],
  hands: [
    ...hands({
      breakwater: 'Somebody stands between the stalls. The fog has to queue.',
      whipcord: 'Two tin cans, one length of line. It is not strictly needed. It helps.',
      weatherhand: 'The fog thins, for about the length of a sentence.',
      kelpwright: 'There is a clean bowl on each counter. Something is written on the inside, in stock.',
      lightkeeper: 'The lanterns along the row are blinking. They are spelling.',
      rigger: 'The awnings have been let out. The words will not blow away.',
    }),
    line(tansy, 'I am off shift. I am just standing here. I have taken my cap off, look.'),
    say('The Rumor stands up.'),
  ],
});

const tieup = scene('ch2-tieup', 'What Was Said', {
  est: 250, region, kind: 'tieup', together: true,
  alt: 'A toad at a soup pot and a frog among lanterns face each other across a foggy square.',
  yarn: 'Captain Sore Oak Way watched the line light, and folded a leaflet in half, and left before the toasts. I kept the leaflet.',
}, {
  start: [
    say('The Rumor is down to the size of a tent. Mallow is on one side of it. Sedge is on the other.'),
    line(mallow, 'I have been making it exactly the same. Every night. In case you tried it again.'),
    line(sedge, 'I did not like to. You were cross.'),
    line(mallow, 'I was not cross. I was making soup at you.'),
    line(sedge, 'It smelled very good.'),
    line(mallow, 'Speak up. No. Wait. Stay there. Tell them.'),
    say('Mallow presses a folded note on one of you. Sedge has one for the other. They are still warm.', is('way', 1)),
    say('You each take a counter, look across the square at one another, and clear your throats.', is('way', 2)),
    thePull('ch2-pull'),
    say('The fog lifts off the water like a lid. Under it a line is burning, quite steadily, all the way in.'),
    say('It had been there for some time. Nobody could see it.'),
    // Sorrel leaves before the toasts.
    line('sorrel-quay', 'You make a decent cup of company. Do keep the leaflet.', { if: [is('tea', 1)] }),
    line('sorrel-quay', 'Another time. There is always another island.', { if: [when('tea', 'unset')] }),
    line('sorrel-quay', 'Another time. There is always another island.', { if: [is('tea', 2)] }),
    line(gulls, 'The ferry is a lime! Pass it on!', { if: [is('gull-told', 1)] }),
    line(gulls, 'The soup is wood! Pass it on!', { if: [is('gull-told', 2)] }),
    line(gulls, 'The Tenders are here to kelp! Pass it on!', { if: [is('gull-told', 3)] }),
    line(gulls, 'Nobody has told us anything! Pass it on!', { if: [when('gull-told', 'unset')] }),
    say('The two notes have been pinned up over the counter, side by side. People read them, and then order soup.', is('way', 1)),
    say('People keep saying it across the square, to see if it still works. It does.', is('way', 2)),
    line(tansy, 'Are you two hiring? I am asking for a colleague. The colleague is me.', { if: [when('styled')] }),
    toast(), star(), pick('ch2-bunk'),
    line(sedge, 'For you. One end each.'),
    give(tins),
    line('dabble', 'I have written that the heroes found the goat. I am told there was no goat.'),
    line('dabble', 'The gulls have asked to be told everything first from now on. I said I would pass it on.'),
  ],
});

export const beats = [arrive, settle, turn, plan, tieup];
