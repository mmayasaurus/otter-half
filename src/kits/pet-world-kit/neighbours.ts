// The sixteen neighbours and their 192 lines. Pure data plus the seeded line picker (neighbourCue plays a sound).
// Encounter lines may use story tokens; greet, gift, farewell and float lines are ready to show as they are.
import { sfx } from '@/core/fx';
import { fillLine } from './fill';
import { rng } from './seeded';
import type { FillEnv, Neighbour, NeighbourLineKey } from './types';

const HE = { subject: 'he', object: 'him', possessive: 'his' };
const SHE = { subject: 'she', object: 'her', possessive: 'her' };
const THEY = { subject: 'they', object: 'them', possessive: 'their' };

export const NEIGHBOURS: Neighbour[] = [
  {
    id: 'bramble', name: 'Bramble', species: 'harbour seal', role: 'Nap adviser', pronouns: HE,
    voice: 'Slow, yawny, kind. Trails off. Every plan ends in a rest.',
    homes: ['tall-green', 'glimmer-bight'], factId: 'fact-respect-nap', cue: [196, 165],
    alt: 'Bramble, a round speckled harbour seal with half-closed eyes and very good whiskers.',
    lines: {
      greet: [
        '"Oh, hello. I was just resting my eyes. All of me, in fact."',
        '"You are very awake. That is all right. I will not hold it against you."',
      ],
      encounter: [
        'Bramble surfaced beside {crew}, blinked twice and said, "I was going to do something today. Then I had a better idea." He was asleep again before anyone could ask what.',
        'Bramble was asleep standing up in the water, like a bottle. {crew} went round him in a wide, polite circle. "Lovely steering," he said, without opening his eyes.',
        '"There are two kinds of rock," Bramble told {crew}. "Rocks for the left side, and rocks for the right." He thought about it. "And the good rock. That makes three."',
        'Bramble offered {crew} his professional advice, which was to lie down. {crew} lay down. It was, everybody agreed, very sound advice.',
        '"I had a busy morning," said Bramble. {crew} asked what he did. "I turned over," he said, and let that sink in.',
      ],
      gift: ['Bramble said the snack was too nice to rush, tucked it under his chin and nodded off holding it.'],
      farewell: ['"Go gently. Or stay. Both are good."', '"Mind how you go. Mind how you stop, too. Stopping is the good part."'],
      float: [
        'Bramble has hauled out near the Float. He recommends the left side of the kelp. Softer.',
        'Bramble drifted past at breakfast, asleep, and drifted past again at noon, still asleep, going the other way.',
      ],
    },
  },
  {
    id: 'marigold', name: 'Marigold', species: 'garibaldi', role: 'House-proud gardener', pronouns: SHE,
    voice: 'Brisk, fond, always mid-tidy. Notices what you have rearranged.',
    homes: ['tall-green'], cue: [587, 740],
    alt: 'Marigold, a bright orange garibaldi fish with a very straight back and one raised fin.',
    lines: {
      greet: ['"Mind the moss, it is just the way I like it. Hello! Mind the moss."', '"There you are. Fins off the furniture, and tell me everything."'],
      encounter: [
        'Marigold was sweeping her rock with her tail. "Visitors," she told the rock, "and look at the state of us." The rock was spotless. {crew} said so. She swept it once more, pleased.',
        '"Somebody moved a pebble," said Marigold. {crew} looked at about nine hundred pebbles. "That one," she said, and nudged it a whisker to the left. "There. Now I can think."',
        'Marigold showed {crew} round the garden: the red weed, the other red weed, and a corner she was saving for something special. She would not say what. She looked at {them} quite fondly while not saying it.',
        'Marigold met {crew} at the door, or where a door would go. "Wipe your paws," she said. There was nothing to wipe them on, so {crew} wiped them on the water, and that was fine.',
        '"I do not have favourites," Marigold told {crew}, straightening one particular anemone for the third time. The anemone looked smug.',
      ],
      gift: ['Marigold set the wrapped snack in the exact middle of her rock, stepped back and declared it an ornament.'],
      farewell: ['"Off you go, before I find you something to dust."', '"Visit again. I will pretend I have not tidied."'],
      float: [
        'Marigold looked in to say the Float is charming, and is that where the shelf lives, or is it resting there.',
        'Marigold straightened one strand of your kelp on the way past. It does look better.',
      ],
    },
  },
  {
    id: 'quill', name: 'Quill', species: 'decorator crab', role: 'Wears whatever turns up', pronouns: THEY,
    voice: 'Dramatic about outfits, generous with compliments.',
    homes: ['old-pilings'], factId: 'fact-vanity', cue: [659, 494],
    alt: 'Quill, a small crab dressed from claw to claw in seaweed, shell bits and one proud feather.',
    lines: {
      greet: ['"Darling. The whiskers. Are those new? They look new. Wear them forever."', '"You have caught me between outfits. This is only outfit nine."'],
      encounter: [
        'Quill came round the piling in a cape of green weed with a bottle cap at the throat. "Too much?" Quill asked. {crew} said it was exactly enough. "Then I need more," said Quill, and went to find some.',
        'Quill looked {crew} up and down and clasped both claws. "The wet look," Quill breathed. "So brave. So committed." {crew} had not known it was a look.',
        '"This season," Quill told {crew}, "it is all about barnacles." They turned to show the back. It was, without question, all about barnacles.',
        'Quill had put on one long red ribbon of weed and nothing else, and stood very still. "Simple," said Quill. {crew} nodded. "I hate it," said Quill, and added a feather. Better.',
        'Quill asked {crew} to help choose between two bits of shell. {crew} pointed to the left one. Quill wore both, one on each side, and thanked {them} for {their} honesty.',
      ],
      gift: ['Quill accepted the wrapped snack, and then wore the wrapping.'],
      farewell: ['"Exit slowly. Let the light do the work."', '"Go, go, before I cry on the sequins. They are fish scales. They run."'],
      float: [
        'Quill walked the length of the Float this morning, turned at the end, and walked back. It was a show. You were the front row.',
        'Quill left a small shell on the edge of the Float with a note: THIS IS YOUR COLOUR.',
      ],
    },
  },
  {
    id: 'lodger', name: 'Lodger', species: 'hermit crab', role: 'Always house-hunting', pronouns: HE,
    voice: 'Estate-agent patter about shells. Measures everything.',
    homes: ['clam-shallows'], factId: 'fact-borrowed-shells', cue: [392, 440],
    alt: 'Lodger, a hermit crab peering out of a striped snail shell that is a little too big for him.',
    lines: {
      greet: ['"Welcome, welcome. Mind your head. Not that there is a ceiling. Yet."', '"You find me between properties. I am always between properties."'],
      encounter: [
        'Lodger was measuring a shell with both claws. "Draughty," he said. He measured {crew} next, just in case, and looked a little let down.',
        '"Sea views," Lodger told {crew}, patting a shell. "Sea on all sides. Sea inside, twice a day. You will not find more sea for the price."',
        'Lodger had {crew} hold one shell while he tried another, then hold that one while he tried the first. After six rounds he moved into the one he arrived in. "Location," he explained.',
        'Lodger showed {crew} a very small shell. "Compact," he said. He got one leg in. "Cosy," he said. He got stuck. "Characterful," he said, from somewhere inside.',
        '"One careful owner," said Lodger, knocking on a shell. Something inside knocked in reply. Lodger and {crew} tiptoed off. "Two careful owners," he whispered.',
      ],
      gift: ['Lodger thanked everyone for the housewarming snack, then looked round for a house to warm.'],
      farewell: ['"Leave the door as you found it. There is no door."', '"If you see anything roomy with a spiral staircase, send word."'],
      float: [
        'Lodger has been round to value the Float. He called it "a unique floating opportunity" and drew a small map.',
        'Lodger knocked on three of your shelves today and wrote down three numbers. They were all four.',
      ],
    },
  },
  {
    id: 'old-sunny', name: 'Old Sunny', species: 'sunflower sea star', role: 'Slow storyteller', pronouns: THEY,
    voice: 'Many arms, one long story, told a sentence a week.', ordered: true,
    homes: ['tall-green', 'mussel-steps'], factId: 'fact-not-alone', cue: [262, 330],
    alt: 'Old Sunny, a wide sunflower sea star with a great many orange arms and a patient air.',
    lines: {
      greet: ['"Ah. You are just in time. We are still at the beginning."', '"Sit down, sit down. It is a long one, and I tell it slowly."'],
      encounter: [
        '"I started this story at the last full moon," said Old Sunny, moving one arm of many. "I am nearly at the part with the urchin." {crew} stayed for a whole sentence.',
        '"Where was I," said Old Sunny. {crew} reminded them: the urchin. "Yes. So. There was an urchin, and it had a hat." Old Sunny let that settle, and {crew} left quietly, thinking about the hat.',
        '"Now, the hat," said Old Sunny, as {crew} drifted up, "was not its own hat." There was a very long pause. That turned out to be all for today. It was plenty.',
        'Old Sunny lifted three arms for silence and got it. "The owner of the hat," they said, "was looking for it." {crew} gasped. Old Sunny looked quietly delighted.',
        '"And so they shared the hat," said Old Sunny, "one tide each, for ever." {crew} said it was the best story {they} knew. "Good," said Old Sunny. "I started this story at the last full moon..."',
      ],
      gift: ['Old Sunny put one arm round the wrapped snack, then another arm, then several more, one by one.'],
      farewell: ['"Go on, go on. The next sentence will keep."', '"Safe swimming. I will be here, or about a paw to the left."'],
      float: [
        'Old Sunny set out for the Float on Tuesday and has made excellent progress. You can nearly make out which arm is waving.',
        'Old Sunny sent word: the story has reached a comma.',
      ],
    },
  },
  {
    id: 'inkwell', name: 'Inkwell', species: 'small red octopus', role: 'Sets riddles', pronouns: SHE,
    voice: 'Delighted by not answering. Never unkind about wrong guesses.',
    homes: ['old-pilings', 'hush-grotto'], factId: 'fact-left-pouch', cue: [494, 622],
    alt: 'Inkwell, a small red octopus with curling arms and one eyebrow that is always a question.',
    lines: {
      greet: ['"Which of my arms is waving? Trick question. Hello."', '"You have come for the answer. How sweet. Here is another question."'],
      encounter: [
        'Inkwell slid one arm out of a crevice holding a pebble, then another arm holding the same pebble. "Which is the real one?" she asked. {crew} guessed. Inkwell would not say, and seemed delighted about it.',
        '"What gets wetter the more it dries?" asked Inkwell. {crew} said a towel. "What is a towel?" said Inkwell, honestly thrilled, and had to go and lie down in a jar.',
        'Inkwell turned the exact colour of the wall and asked {crew} to find her. {crew} found her. She turned the exact colour of {crew} and asked again. That one took longer.',
        '"I have eight arms and three hearts," said Inkwell. "What do I keep up my sleeves?" {crew} guessed for some time. She did not have sleeves. That was the answer.',
        'Inkwell gave {crew} a knot and said it was a riddle. {crew} undid it. "Correct," she said, and gave them the string, which was, she said, a harder one.',
      ],
      gift: ['Inkwell passed the wrapped snack from arm to arm to arm and asked everyone to guess where it had got to.'],
      farewell: ['"Goodbye. Or is it? It is. Goodbye."', '"The answer is behind you. No, the other behind."'],
      float: [
        'Inkwell left a riddle on the Float: what is always arriving and never moves in? She has not left the answer. It is the tide. Possibly.',
        'One of the kelp bulbs on the Float winked this morning. That was probably Inkwell.',
      ],
    },
  },
  {
    id: 'dabble', name: 'Dabble', species: 'sea hare', role: 'Polishes the eelgrass', pronouns: SHE,
    voice: 'Cheerful, tidy, hums. Regards algae as a personal challenge.',
    homes: ['slowwater-slough'], factId: 'fact-eelgrass', cue: [523, 587],
    alt: 'Dabble, a soft green-brown sea hare with two ear-like horns, halfway up a blade of eelgrass.',
    lines: {
      greet: ['"Hello hello! Mind the wet leaf. They are all wet leaves. Mind them all!"', '"One blade done, eleven thousand to go. Isn\'t it marvellous?"'],
      encounter: [
        'Dabble was halfway up a blade of eelgrass, humming, and leaving it cleaner than she found it. "Hold this," she told {crew}. It was the tune. {crew} held it until she got to the top.',
        '"Look at that," said Dabble, and pointed at a perfectly ordinary blade of grass. {crew} looked. The longer {they} looked, the shinier it got. "Forty minutes," she said proudly. "Just that one."',
        'Dabble had started a race with the algae. "Who is winning?" asked {crew}. "The algae," said Dabble, beaming. "It is so good. It never stops. I love working with professionals."',
        'Dabble asked {crew} to check behind her ears, which are not ears. {crew} found a speck of green. She was thrilled. "Saving that," she said, "for Thursday."',
        '{crew} brushed past the wrong side of an eelgrass blade and left a smudge. Dabble gasped with joy. "For me?" she said, and rolled up the sleeves she did not have.',
      ],
      gift: ['Dabble polished the wrapped snack until it squeaked, then polished it once more for the pleasure of it.'],
      farewell: ['"Bye! If you see a smudge, think of me!"', '"Off you slide. I will do the bit you were sitting on."'],
      float: [
        'Dabble has done the underside of the Float. Nobody asked. Nobody can see it. She can tell, though, and she is glowing.',
        'There is a faint humming from the kelp today, and the kelp is very clean.',
      ],
    },
  },
  {
    id: 'beeline', name: 'Beeline', species: 'tidepool sculpin', role: 'Always finds his pool', pronouns: HE,
    voice: 'Tiny, unbothered, gives directions by feel.',
    homes: ['mussel-steps'], factId: 'fact-sculpin', cue: [784, 659],
    alt: 'Beeline, a tiny speckled tidepool fish with big eyes, facing firmly in the direction of home.',
    lines: {
      greet: ['"Left at the green rock, right at the anemone, straight on till it feels right."', '"Oh, hello. I am not lost. I am nearly home."'],
      encounter: [
        'Beeline hopped past {crew} from one pool to the next. "Nearly home," he said. A wave picked him up and put him down behind {them}. He hopped past again. "Nearly home," he said.',
        '{crew} asked Beeline the way. "Which way?" said Beeline. "The way," said {crew}. "Oh, the way," he said. "That way." He was right, too, which was the annoying part.',
        '"This is not my pool," Beeline told {crew}, with great calm, from the middle of a pool. "It is a nice pool. It is on the way to my pool. Everything is."',
        'A big wave set Beeline down on the wrong step. {crew} offered him a lift. "No need," he said, sniffing the air. "Nearly home." He was three steps up and facing the wrong way, and he got there first.',
        'Beeline drew {crew} a map in the sand. It was one line. One end said POOL. The other end said ME. "You move," he explained. "The line sees to itself."',
      ],
      gift: ['Beeline steered the wrapped snack home in front of him, nose first, the short way.'],
      farewell: ['"Follow your whiskers. They know."', '"See you. I will be home. Nearly."'],
      float: [
        'Beeline turned up at the Float this morning, a long way from his pool and not at all worried. "Nearly home," he said, and hopped off the far side.',
        'Beeline says the Float is exactly eleven hops from his pool, if you do not count the big one.',
      ],
    },
  },
  {
    id: 'gust', name: 'Gust', species: 'brown pelican', role: 'Carries the post', pronouns: SHE,
    voice: 'Big landings, bigger confidence, deliveries "tomorrow".',
    homes: ['cove-edge', 'clam-shallows'], factId: 'fact-quarter-weight', cue: [330, 220],
    alt: 'Gust, a large brown pelican with a full pouch and the bearing of an important official.',
    lines: {
      greet: ['"Post! Not for you. Not yet. But notice how well I said it."', '"Clear the runway! Thank you. Any runway will do."'],
      encounter: [
        'Gust came in low and landed with the kind of splash that gets talked about. "Delivery," she said, and checked her pouch. "No. That is my lunch. Delivery tomorrow."',
        'Gust had a parcel for {crew}. She was quite sure of it. She looked in her pouch, under both wings and behind {crew}. "Tomorrow," she said, "it will be even more of a parcel."',
        '"Sign here," said Gust, and held out a wing. {crew} signed it with one wet paw. "Lovely. That is for tomorrow," said Gust. "I like to get the paperwork done."',
        'Gust aimed for the water, chose a sandbank and slid the whole length of it, past {crew}, on her front. "Express," she said, when she had stopped.',
        '"Rain, wind, fog, I deliver," Gust told {crew}. {crew} asked when. She looked out to sea for a while, very noble. "Tomorrow," she said.',
      ],
      gift: ['Gust stowed the wrapped snack in her pouch, stamped it and promised to deliver it to herself tomorrow.'],
      farewell: ['"Stand well back. No, further. This takeoff has a middle bit."', '"Tomorrow! First thing! Or second!"'],
      float: [
        'Gust landed beside the Float, and then, as a separate event, so did all the water. She says there is post. Tomorrow.',
        'Gust did three slow circles over the Float today, reading the address.',
      ],
    },
  },
  {
    id: 'pilfer', name: 'Pilfer', species: 'gull', role: 'Self-appointed snack inspector', pronouns: THEY,
    voice: 'Fast talker, outrageous, never mean, easily outwitted.',
    homes: ['cove-edge', 'old-pilings'], factId: 'fact-chest-table', cue: [880, 698],
    alt: 'Pilfer, a white and grey gull with one eye on you and the other on your satchel.',
    lines: {
      greet: ['"Routine inspection. Nothing to worry about. Is that a crumb?"', '"Stay calm, everyone, I am a professional. Paws where I can see them. And snacks."'],
      encounter: [
        'Pilfer landed on the nearest rock and announced a routine snack inspection. {crew} had nothing to declare. Pilfer inspected anyway, found one crumb and declared the voyage a success.',
        '"Papers," said Pilfer. {crew} held up a leaf. Pilfer read both sides with great care, stamped it with one foot and said it was the finest leaf to come through all week.',
        'Pilfer explained to {crew} that there was a toll. {crew} asked what for. Pilfer had not got that far. In the end {crew} charged Pilfer the toll, and Pilfer paid it, and saluted.',
        '"Look, a whale!" cried Pilfer. {crew} looked. There really was a whale. Pilfer was so surprised that the inspection was called off and everyone just watched.',
        'Pilfer gave {crew} full marks: ten for tidiness, ten for whiskers, ten for snacks. "And the snacks?" asked {crew}. "All present," said Pilfer, "a moment ago." Another pass.',
      ],
      gift: ['Pilfer had a whole speech ready about snacks and the law, was handed one, and went completely quiet.'],
      farewell: ['"You are free to go. I am also free to go. I will go with you a bit."', '"Pass! Full marks! Same time tomorrow, bring samples!"'],
      float: [
        'Pilfer has inspected the Float and found it in order. Pilfer has also found one crumb, which is now in order too.',
        'Pilfer is standing on the Float on one leg, being casual. There is a snack somewhere near.',
      ],
    },
  },
  {
    id: 'stilts', name: 'Stilts', species: 'great egret', role: 'Stands very still', pronouns: SHE,
    voice: 'Few words, long pauses, accidentally profound.',
    homes: ['slowwater-slough', 'glimmer-bight'], cue: [349, 523],
    alt: 'Stilts, a tall white egret standing on one long leg in perfectly still water.',
    lines: {
      greet: ['"Hm." (This is a warm welcome, from her.)', '"You are moving. Interesting."'],
      encounter: [
        'Stilts stood in the shallows like something left there on purpose. {crew} stood too. After a good long time she said, "Yes." Nobody had asked anything. It still felt like the answer.',
        '{crew} asked Stilts what she was waiting for. She considered it until the light changed. "This," she said.',
        'Stilts put one foot down, slowly, with enormous care, exactly where it had been before. "Progress," she said to {crew}. {They} could sort of see it.',
        '"I used to hurry," said Stilts. {crew} waited for the rest. A leaf went by, all the way from one side to the other. "I got there," she said, "and it was here."',
        'Stilts looked at {crew} first with one eye, then, after a pause, with the other. "Both sides agree," she said, and did not say on what. It seemed to be good.',
      ],
      gift: ['Stilts looked at the wrapped snack for some time. "Kind," she said. From her, that is a speech.'],
      farewell: ['"Go, then. The going is also good."', '"..." she said, and meant it.'],
      float: [
        'Stilts stood by the Float for an hour today. When she left, it was as if somebody had moved a lamp.',
        'Stilts says the Float is "enough". She has never said that about anything.',
      ],
    },
  },
  {
    id: 'madam-tooth', name: 'Madam Tooth', species: 'beaver', role: 'Upriver landlady', pronouns: SHE,
    voice: 'Practical, proud of her joinery, down for the day on business.',
    homes: ['slowwater-slough'], cue: [147, 196],
    alt: 'Madam Tooth, a stout brown beaver with splendid front teeth and a twig held like a pencil.',
    lines: {
      greet: ['"Good day. Rooms from the river side, no slamming, tails wiped."', '"Ah, tenants. Not mine? You have the look. I meant it kindly."'],
      encounter: [
        'Madam Tooth was down from upriver on business. She knocked twice on a log, listened, and told {crew} it would stand another forty years. "Unlike some," she said, and looked hard at the reeds.',
        '"That is a dovetail," Madam Tooth told {crew}, pointing at two sticks in the mud. {They} could not see it. She pressed a thumb to the join. "Nobody ever sees it," she said happily. "That is how you know."',
        'Madam Tooth had {crew} hold the end of something long while she looked along it with one eye shut. "Crooked," she said. "Good. Straight ones have no conversation."',
        'Madam Tooth had a holt to let: two chambers, dry sleeping shelf, private slide. {crew} said {they} already had a place. "Is it warm?" she asked. It was. "Then you are suited," she said, and shook paws on it.',
        'Madam Tooth listened to the water going past, and frowned. "Drip," she said, "somewhere." {crew} pointed out that it was a river. "Yes," she said darkly. "I have been meaning to speak to it."',
      ],
      gift: ['Madam Tooth accepted the snack, wrote out a receipt on a birch leaf, and made two copies.'],
      farewell: ['"Mind the step. I made it myself."', '"Good day to you. Shut the river behind you."'],
      float: [
        'Madam Tooth has looked over the Float and tapped every corner. "Sound," she said. You will not hear higher praise.',
        'Somebody has left a very well-made peg on the Float. No note. It fits everything.',
      ],
    },
  },
  {
    id: 'travelers', name: 'The Travelers', species: 'gray whale and calf', role: 'Passing through', pronouns: THEY, plural: true,
    voice: 'The parent speaks in long slow sentences; the calf interrupts.',
    homes: ['clam-shallows', 'glimmer-bight'], when: { season: ['stormlight', 'welling'] },
    factId: 'fact-six-months', cue: [110, 220],
    alt: 'The Travelers, a long grey whale and a small one beside it, both speckled with barnacles.',
    lines: {
      greet: ['"We have come a very long way, and we have..." "Are we there?" "...some way still to go."', '"Good evening, small ones, we are only..." "They have PAWS!" "...passing through."'],
      encounter: [
        'The Travelers went by in deep water, one long back and one short one. "When I first came this way," said the big one, "the sea was..." "Wet!" said the small one. {crew} said it still was.',
        '"There is a song for this part of the coast," said the larger Traveler, "and it begins very low." It began. It was so low that {crew} felt it in {their} feet. "I know the end," said the calf. "It goes PING."',
        'The calf swam up to {crew} until there was nothing else to look at. "Are you a rock?" it asked. {crew} said no. "Good," said the calf, "I bump those," and was called gently away.',
        '"We go up in the spring," said the larger Traveler, "and down in the autumn, and in between..." "Snacks," said the calf. There was a long, thoughtful, enormous sigh. "And in between, yes."',
        'The Travelers slowed down so that {crew} could keep up for a while. Nobody said much. The small one blew a very small spout, checked that {crew} saw it, and blew another.',
      ],
      gift: ['The larger Traveler said the snack was generous, and the calf asked whether it came in whale.'],
      farewell: ['"Until the season turns, little ones, and may the..." "BYE!" "...yes. Bye."', '"We will look for you on the way..." "Down! Up! Which is it?" "...along."'],
      float: [
        'Two spouts beyond the kelp this morning, one tall and one trying. The Travelers are going past.',
        'The Float rose and sank once, very gently, on a calm day. Something large was being careful.',
      ],
    },
  },
  {
    id: 'limpet-row', name: 'Limpet Row', species: 'a row of limpets', role: 'Commentators', pronouns: THEY, plural: true,
    voice: 'A chorus that bickers in turns and never leaves its rock.',
    homes: ['cove-edge', 'mussel-steps'], factId: 'fact-tide-bands', cue: [440, 440],
    alt: 'Limpet Row, five ridged limpet shells side by side on a rock, each with an opinion.',
    lines: {
      greet: ['"Visitors." "Told you." "You said weather." "I said something was coming."', '"Evening." "It is morning." "It is evening on my side."'],
      encounter: [
        'Limpet Row had opinions. "Tide\'s late." "Tide\'s never late." "It was late in my day." "You have been on that rock your whole day." {crew} paddled on before a vote was called.',
        '"Otters," said the first limpet. "How many?" said the third. "Enough," said the fifth. {crew} waved. "One of them moved!" said the second, and it was the talk of the rock.',
        '{crew} asked Limpet Row how things were. "Same." "Same." "Better." There was uproar. The middle limpet was asked to explain. "I like the company," it said. Nobody knew where to look.',
        '"I am thinking of moving," said the end limpet. The whole Row went silent. "To where?" said {crew}. "Left," it said. There was a great deal of whispering after that.',
        'Limpet Row was holding a contest to see who could stay put the longest. It had been going for some years. {crew} asked who was ahead. "We do not like to say," said all five.',
      ],
      gift: ['"Snack." "Is it for me?" "It is for the Row." "Who is going to fetch it?" There was a long pause.'],
      farewell: ['"They are leaving." "Everyone leaves." "We do not." "No. We are very good."', '"Mind the third wave." "Second." "Third."'],
      float: [
        'You can hear Limpet Row from the Float when the wind is right. They are discussing whether the wind is right.',
        'Limpet Row has reviewed the Float. "Moves about too much," they said. Four stars.',
      ],
    },
  },
  {
    id: 'fizz', name: 'Fizz', species: 'nudibranch', role: 'Appears at the lowest tides', pronouns: THEY,
    voice: 'Flamboyant, fashionably late, brief.',
    homes: ['hush-grotto', 'glimmer-bight'], when: { tide: 'low-low' }, factId: 'fact-lowest-tides', cue: [988, 1319],
    alt: 'Fizz, a tiny sea slug in violet and gold, with a frill of orange plumes held just so.',
    lines: {
      greet: ['"You are early, or I am fashionable. One of those."', '"Yes, it is really me. Breathe."'],
      encounter: [
        'At the very bottom of the tide, Fizz made an entrance. It took a while. Fizz is the size of a thumb. "Thank you," said Fizz to {crew}, when it was over, "thank you, no, sit, sit."',
        '"I can only stay a moment," said Fizz, and turned slowly so that {crew} could see all of the frills. It was a good moment. Fizz had clearly practised it.',
        'Fizz asked {crew} which was the better side. {crew} said both. Fizz closed their eyes. "At last," they said, "an audience."',
        '{crew} found Fizz on a ledge, entirely purple and gold, in a pool where everything else was brown. "I tried brown once," said Fizz. "For a minute. Awful minute."',
        '"The sea goes all the way out twice a moon," Fizz told {crew}, "so that everybody can see me. It is very thoughtful of it." It was hard to argue.',
      ],
      gift: ['Fizz received the wrapped snack like an award and thanked several people by name.'],
      farewell: ['"I leave first. It is better if I leave first."', '"Remember me exactly like this. Slightly to the left. There."'],
      float: [
        'A tiny envelope arrived at the Float. It said: FIZZ. TONIGHT. LOWEST TIDE. ONE NIGHT ONLY, AGAIN.',
        'There was a flash of purple under the Float at low water. It paused, to be sure you saw.',
      ],
    },
  },
  {
    id: 'barnaby', name: 'Barnaby', species: 'abalone', role: 'Reclusive', pronouns: HE,
    voice: 'Shy, speaks from under his shell, shows the shiny inside only to friends.',
    homes: ['hush-grotto'], cue: [175, 262],
    alt: 'Barnaby, a rough brown abalone shell on a rock, lifted just enough to show a rainbow edge.',
    lines: {
      greet: ['"Oh. It is you. That is all right, then."', '"Hello," said the rock. It was not the rock.'],
      encounter: [
        '"Is it only you?" said a voice from under a shell. {crew} said it was. The shell lifted by the width of a whisker. "Good," said Barnaby. "I had a nice time, thinking about it being you."',
        '{crew} sat down next to a lumpy brown stone and said nothing for a while. "This is my favourite kind of visit," said the stone, who was Barnaby.',
        'Barnaby asked if {crew} would like to see something. The edge of his shell went up, and inside it was every colour the sea has ever been. Then it went down. "That is it," he said shyly. "That is the thing."',
        '"I wrote you a song," Barnaby told {crew}, "but it is quite quiet." It was. {crew} leaned in until {their} whiskers touched the shell, and heard nearly all of it.',
        'Barnaby had been planning to say hello since the last tide. He told {crew} the plan. It had four parts. "And this," he said, "is part four, and it is going very well."',
      ],
      gift: ['Barnaby drew the wrapped snack in under his shell. A moment later a small voice said, "Thank you. Very much."'],
      farewell: ['"That was the right amount of company. Thank you."', '"I will just be here. I like knowing that you know."'],
      float: [
        'Word from Barnaby, by way of three other neighbours: he says hello, and please do not make a fuss.',
        'Barnaby sent one small shining chip of shell to the Float. It is the colour of a secret being told.',
      ],
    },
  },
];

const BY_ID = /* @__PURE__ */ new Map(/* @__PURE__ */ NEIGHBOURS.map((n) => [n.id, n]));

/** Throws on an unknown id. */
export function neighbour(id: string): Neighbour {
  const n = BY_ID.get(id);
  if (!n) throw new Error(`pet-world-kit: unknown neighbour "${id}"`);
  return n;
}

const SOMEBODY = 'the otters';
const GENERIC: FillEnv = {
  crew: [{ memberId: 'generic', aboard: 'paddling', name: SOMEBODY, pronouns: { subject: 'they', object: 'them', possessive: 'their', plural: true } }],
};

/**
 * A deterministic pick with its tokens filled. Without `fill` an encounter line speaks of "the otters"; the
 * other keys never hold tokens.
 */
export function neighbourLine(id: string, key: NeighbourLineKey, seed: string, fill?: FillEnv): string {
  const n = neighbour(id);
  const t = rng(seed).fork(`${id}:${key}`).pick(n.lines[key]);
  if (fill) return fillLine(t, { neighbour: n, ...fill });
  return fillLine(t, { ...GENERIC, neighbour: n }).replace(/(^|[.!?]"? )the otters/g, '$1The otters');
}

/** The neighbour's two notes, 90 ms each. Silent when sounds are off. */
export function neighbourCue(id: string): void {
  const [first, second] = neighbour(id).cue;
  // Limpet Row says the same note twice, slightly out of time.
  const gap = id === 'limpet-row' ? 0.055 : 0.11;
  const opts = { type: 'triangle' as const, volume: 0.35 };
  sfx.tone(first, 0.09, opts);
  sfx.tone(second, 0.09, { ...opts, delay: gap });
}
