// The Gull of Pier Nine. By-law Twelve is quite clear about the hat.
import { end, fork, page, split } from '../write';
import type { Tale } from '../../types';

export const TALE: Tale = {
  id: 'tale-0002',
  rev: 1,
  start: 'open',
  nodes: [
    page('open', 'booth', [
      "At nine this morning a gull took the harbour master's hat. It did not drop the hat, or eat it. It put it on.",
      "By ten past nine the pier was under new management. By-law Twelve is quite clear: whoever wears the hat is the harbour master, and nobody sails without the harbour master's say-so.",
      "This includes you two, and your boat, the Moderate Success.",
    ], 'day'),
    fork('booth', [
      "Harbour Master Tibbs is sitting in the ticket booth with a tea towel on, for the cold. 'It's only a hat,' says Tibbs, in the voice of a person who has lost a castle.",
      "Outside, the gull walks the length of the pier, stops at a badly tied rope, and screams at it until somebody ties it properly. There is already a queue.",
    ], [
      ['Read every word of By-law Twelve', 'read the small print', 'by-law'],
      ['Join the queue and watch the gull', 'joined the queue', 'queue'],
      ['Ask the fishers what a gull respects', 'asked the fishers', 'fishers'],
    ]),
    page('by-law', 'shed', [
      "The by-laws live in a box under the scales. Twelve was written two hundred years ago, in a hurry, in a wind. It says 'whosoever weareth the hat'. It does not say 'human'. {b} reads it twice, hoping.",
      "Further down, in smaller writing: 'A hat once given may not be taken. A hat once taken may be given.' You copy that on to the backs of your hands, half each.",
    ]),
    page('queue', 'shed', [
      "The queue is moving faster than it has in years. A crab boat is waved through with one wing. A yacht with a rude name is turned away. An ice cream van that has blocked the slipway since June takes one look at the hat, and reverses.",
      "'I'm not saying I'm in favour,' says the person in front of you. They are holding a small flag.",
    ]),
    page('fishers', 'shed', [
      "'Respect?' says the oldest fisher, who is mending a net, or possibly just holding one. 'Nothing. But they like a bit of ceremony. And chips. And being asked.'",
      "The second oldest fisher says that is rubbish, it is only the chips. They have been having this conversation, you learn, since before the pier was built. You leave them a toffee each, which settles nothing.",
    ]),
    split('shed', 'plan', [
      "The gull's office is the lamp at the far end. You need to know what goes on up there, so you divide: {a} up on to the roof of the bait shed, {b} down the ladder and under the boards.",
    ], [
      "From the roof you can see straight into the lamp. There is a nest in there, built of very odd things: parking tickets, a red glove, every pen that ever vanished from the booth. In the middle sit three eggs. The gull takes the hat off, lowers it over them like a tea cosy, and for a moment is not the harbour master at all.",
      'The hat is keeping three eggs warm.',
      'IT IS RAISING AN ARMY IN A HAT.',
    ], [
      "Under the boards it is green and dripping and full of gulls, dozens of them, sitting along the beams like people in a theatre. In front of each one is a chip, uneaten. Nobody is touching theirs. They are all looking up through the gaps, towards the lamp. It takes you a while to see what this is. It is a meeting.",
      'Dozens of gulls, a chip each, all waiting for something.',
      'THEY HAVE A PARLIAMENT AND IT SMELLS OF VINEGAR.',
    ]),
    fork('plan', [
      "You meet back at the bait shed and tell each other everything, twice, because the first time you both talk at once.",
      "By then the gull has come down from the lamp. It is walking towards you along the rail, hat straight, one foot in front of the other, like somebody with an appointment.",
    ], [
      ['Bow, very low', 'bowed very low', 'bow'],
      ['Offer it a chip', 'offered it a chip', 'chip'],
    ], ['table', 'So one of you bows while the other one holds out a chip.']),
    page('bow', 'desk', [
      "You bow. The gull stops. It looks at the tops of your heads with first one eye and then the other, as if checking them for quality. Then it dips its own head, quite slowly, and the hat slides down over its face.",
      "Nobody laughs. It is the hardest thing you have ever done. {a} has tears in both eyes. The gull pushes the hat back up and tips its beak towards the end of the pier. Come on, then.",
    ]),
    page('chip', 'desk', [
      "It is a good chip: long, golden, a little crisp at one end. The gull takes it with great care, like a passport, and examines both sides. It does not eat it. It walks to the edge of the boards and posts it through a gap.",
      "From below comes the sound of a very small crowd being pleased. The gull looks back at you over one shoulder. Come on, then.",
    ]),
    page('table', 'tour', [
      "It is not how ambassadors do it. {a} is bent double, and {b} is holding a chip at about the height of {a}'s left ear. The gull considers the whole arrangement, and something in it relaxes.",
      "It takes the chip, sets it down on {a}'s back as if on a table, and eats it there, politely, in four bites. Then it brushes off the crumbs with one wing. You have been received.",
    ]),
    fork('desk', [
      "At the end of the pier the gull shows you to its desk, which is a lobster pot. There is paperwork. Most of it has been eaten, but one form is whole. It is the permit for the Moderate Success, and it only wants a mark at the bottom.",
      "The gull puts one foot on it, and waits. Behind you Tibbs has arrived, out of breath, still in the tea towel.",
    ], [
      ['Ask the gull what it wants', 'asked the gull what it wanted', 'ask'],
      ['Let Tibbs speak first', 'let Tibbs speak first', 'tibbs'],
    ]),
    fork('tour', [
      "Being received comes with a tour. The gull shows you the lamp, the good bench, and the place where the chips fall. At the end it hops up on to the bow of your boat and looks out to sea for a while, with the brim of the hat flapping.",
      "You get the idea that it has never been any further than this, not with a hat on.",
    ], [
      ['Take the gull for a sail', 'took the gull for a sail', 'sail'],
      ['Invite the town down to meet it', 'invited the town down', 'invite'],
    ]),
    page('ask', 'trouble', [
      "You ask. The gull thinks about it, and then walks round the lobster pot and shows you, one thing at a time, with its beak: a broken board. A bin with no lid. A net somebody left where feet go. A sign that says NO GULLS.",
      "It stands for longest in front of the sign. It is not, now that you come to look at it, a very nice sign.",
    ]),
    page('tibbs', 'crowd', [
      "'Thirty years I've had that hat,' says Tibbs, to the gull, and to the sea generally. 'It never fitted.' The gull takes one step closer.",
      "Unfortunately this is the moment when the town arrives, all of it, with placards. Half of the placards say HATS FOR PEOPLE. The other half say GIVE THE GULL A GO. Somebody has brought a trombone, in case it is that sort of thing.",
    ]),
    page('sail', 'trouble', [
      "You cast off without a permit, which would be illegal, except that the harbour master is standing on the front of the boat. The Moderate Success goes once round the buoy at the speed of a polite walk.",
      "The gull could fly this in eight seconds. It keeps its wings folded the whole way. When you tie up again it goes on standing there, as if there might be a second lap.",
    ]),
    page('invite', 'crowd', [
      "The whole town comes, as towns do when there is something free to look at. It brings folding chairs. It brings a cake with a gull on it in icing, which was meant to be a swan. Somebody has brought a trombone.",
      "The gull goes along the front row, inspecting. It straightens a scarf. It confiscates one pasty.",
    ]),
    page('trouble', 'pot', [
      "So now you know what the trouble is, and it was never really the hat. The gull likes this pier more than anybody has in years. It wants the place looked after, and it would like to be asked inside when it rains.",
      "Tibbs, in the tea towel, sits down on an upturned bucket. 'I only ever wanted to do the lamp,' says Tibbs. 'I like lighting the lamp.'",
    ]),
    split('crowd', 'chant', [
      "The crowd closes in and you lose sight of each other. {a} washes up beside the chip van. {b} ends up next to the by-law box, holding a stranger's flask.",
    ], [
      "The owner of the chip van leans out and tells you, very low, that it has all been a cover-up. For eleven years the gulls have been blamed for stolen chips. There is a list. Nine out of ten were taken by people: cousins, mostly, and the mayor, twice. The owner would like to get this off their chest.",
      'Most of the stolen chips were taken by people. There is a list.',
      'THE MAYOR HAS BEEN A GULL ALL ALONG. SPIRITUALLY.',
    ], [
      "The by-law box has a false bottom. Under Twelve there is a Thirteen. Nobody has ever mentioned a Thirteen. It says that in case of a quarrel the hat may be held by two, so long as they stand close together and neither one lets go. It is signed by the first harbour masters. One of the signatures is a footprint.",
      'There is a By-law Thirteen. Two can share the hat.',
      'THE FIRST HARBOUR MASTER HAD WEBBED FEET.',
    ]),
    fork('pot', [
      "The gull takes off the hat and sets it on the lobster pot, exactly in the middle. It takes two steps back. Tibbs takes two steps back. Everybody looks at you two, which is what happens when you are standing nearest to a hat.",
      "The tide is coming in. It feels like time for something official.",
    ], [
      ['Write a treaty', 'wrote a treaty', 'treaty'],
      ['Try sharing the job until sunset', 'gave them both until sunset', 'trial'],
    ], ['bell', 'So one of you starts writing, and the other one rings for witnesses.']),
    fork('chant', [
      "You find each other again underneath the trombone, and shout what you have got over the top of it. Up on the lobster pot the gull is turning slowly on the spot, so that everyone gets a look.",
      "Somebody starts a chant. It is not clear which side it is for.",
    ], [
      ['Climb up and make a speech', 'climbed up and made a speech', 'speech'],
      ['Read out the list of chip thieves', 'read out the list of chip thieves', 'list'],
      ['Read out By-law Thirteen', 'read out By-law Thirteen', 'thirteen'],
    ]),
    page('treaty', 'form', [
      "{a} writes and {b} chews the pen. 'Whereas,' you put, because that is how treaties start. Whereas the boards are broken. Whereas the chips are plentiful. Whereas nobody asked.",
      "The gull has one change. It is the word 'pest', in an old clause on the back, and the gull removes it by eating that corner. Tibbs initials the hole.",
    ]),
    page('trial', 'form', [
      "Tibbs does the lamp. The gull does everything else. The bins get lids. The net is moved. A speedboat is made to go out and come in again, slower.",
      "By five o'clock nobody has tripped over anything, and a visitor has been taught to tie a bowline entirely by staring. The complaints book has a single entry. It is from the speedboat, and it ends, 'Fair enough.'",
    ]),
    page('bell', 'feast', [
      "{a} is on the third 'whereas' when {b} finds the bell. It is the big one, for fogs and fires. Within minutes the pier is full of people in slippers, asking which it is.",
      "Neither, you tell them. It is a hat. There is a long pause. Then a voice at the back says, 'Can we all have a go?' and you watch the idea travel through the crowd like a dropped tray.",
    ]),
    page('speech', 'form', [
      "You get up on the bait shed, and one of you starts, and the other one finishes, and neither of you knows how it will end until it does. It is mostly about the pier. The broken boards come into it, and being asked, and how nobody here has ever once thanked a gull.",
      "When you stop it is quiet. The trombone player takes off a hat. Slowly, everyone takes off a hat.",
    ]),
    page('list', 'feast', [
      "You read it out in alphabetical order, which gives the Zimmers time to leave. At each name, somebody in the crowd starts studying the horizon. The mayor is read out twice, and bows the second time.",
      "By the end nobody is looking at the gull at all. The gull, with great tact, is looking at the sea.",
    ]),
    page('thirteen', 'feast', [
      "There is a hush, and then a rustle, while everyone tries to work out which two. Tibbs and the gull? Tibbs and the lamp? The trombone and anybody?",
      "The gull has already decided. It flies once round the crowd, low, so that all the heads go down like corn. Then it lands between the two of you, and puts one foot on each of your shoes.",
    ]),
    fork('form', [
      "Sunset. The lamp comes on, and Tibbs comes down from it looking ten years younger. The hat is still on the lobster pot. All the gulls have come up from under the boards and are sitting along the rail in a row, very quiet, for gulls.",
      "There is one line left on the form, and it says: Harbour Master.",
    ], [
      ['Write in the gull', 'wrote in the gull', 'write-gull'],
      ['Write in Tibbs, with conditions', 'wrote in Tibbs, with conditions', 'write-tibbs'],
    ], undefined, 'dusk'),
    fork('feast', [
      "By seven the whole town is sitting along the pier with its feet over the edge. Chips are going from hand to hand, and from hand to beak, and nobody is counting.",
      "The hat has come to rest on the boards in front of you. The gull pushes it an inch nearer with its beak, and looks up.",
    ], [
      ['Hoist the hat on a pole, for everyone', 'hoisted the hat for everyone', 'pole'],
      ['Put it on, both of you', 'put it on together', 'wear'],
    ], undefined, 'dusk'),
    page('write-gull', 'end-gull', [
      "You write 'Gull' and then, because the form insists on a first name, 'The'. The pen squeaks. The gull reads it upside down, and then the right way up.",
      "Tibbs lifts the hat back to where it has been all day, and adjusts it by the width of one finger. 'There,' says Tibbs. 'It never sat like that on me.' And goes back up, whistling, to see to the lamp.",
    ]),
    page('write-tibbs', 'end-hat', [
      "You write 'Tibbs', and underneath, in small letters, the conditions. Bins to have lids. Nets to be hung up. In bad weather, the door of the bait shed to be left open. The sign to come down.",
      "Tibbs takes the sign down there and then, and cannot think where to put it. The gull drops it in the sea. Then it fetches it out again, because of the by-law about litter.",
    ]),
    page('pole', 'end-amnesty', [
      "You find a broom handle, and {a} holds it while {b} ties on the hat, with a bow you are both quite proud of. Up it goes above the chip van, turning a little in the wind.",
      "Then somebody, probably the mayor, shouts, 'Amnesty!' Nobody has to ask what for. Forty years of chips are forgiven in one go. You can hear it happen, all along the pier: a long, salty breath out.",
    ]),
    page('wear', 'end-masters', [
      "It is a large hat. With your heads together, and nobody breathing out, it very nearly covers both. It smells of salt, and old paper, and slightly of gull.",
      "'Well?' says Tibbs. You look at the pier: the lamp, the ropes, the crowd with its mouth full. Somebody has to say something, so you both do, at the same time, in two different keys. 'Carry on.'",
    ]),
    end('end-gull', [
      "The pier has never been so well run. Boats leave on time. Ropes are tied. Each spring the harbour master's office closes for three weeks, for reasons that hatch, and the hat comes back slightly warmer.",
      "Your permit is framed on the wall of the Moderate Success. It is signed with a foot.",
    ], { id: 'gull', title: 'Long Live the Gull', tone: 'triumphant', glyph: '👑', line: 'Strict. Fair. Occasionally screams.',
      ask: 'Ask them: who would you put in charge of everything for a day?' }, 'day'),
    end('end-hat', [
      "The hat changes heads twice a day, at high tide, with a small salute. Nobody planned the salute. Visitors come to see it, and are given a chip to hold.",
      "You two sail at noon, with a permit in two kinds of ink. Behind you somebody is screaming at a rope. From here it is hard to tell which of them.",
    ], { id: 'hat', title: 'Hat Diplomacy', tone: 'cozy', glyph: '🎩', line: 'Peace in our tide.',
      ask: 'Ask them: what is the best swap you ever made?' }, 'day'),
    end('end-amnesty', [
      "It is a holiday now. Once a year the town brings its chips to Pier Nine and leaves the first one on the boards. The gulls leave the last one. In between there is dancing, if that is what it is.",
      "The hat is still up there. It belongs to whoever is standing under it.",
    ], { id: 'amnesty', title: 'The Great Chip Amnesty', tone: 'absurd', glyph: '🍟', line: 'All is forgiven. Bring vinegar.',
      ask: 'Ask them: which tiny crime would you like to have forgiven?' }, 'dusk'),
    end('end-masters', [
      "The gull stays on as deputy. Tibbs has the lamp. You two have the hat, the booth, the box of by-laws, and a boat that you are now entirely free to give yourselves permission to sail.",
      "You fill in the form. You sign it. You stamp it. You salute. Then you go nowhere at all, because the view from here is very good.",
    ], { id: 'masters', title: 'You Two, Harbour Masters', tone: 'triumphant', glyph: '⚓', line: 'Two heads, one hat, no resignations.',
      ask: 'Ask them: what would you two be in charge of, if you could pick?' }, 'dusk'),
  ],
};
