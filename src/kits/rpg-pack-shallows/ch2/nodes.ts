import { banter, check, choice, give, goto, line, note, opt, say, scene, spotlight, when } from '../_kit';

const region = 'the-mutterings';
const [mallow, sedge, tansy, gulls] = ['ch2-mallow-grommet', 'ch2-sedge-halyard', 'ch2-tansy-fender', 'ch2-the-gullible'] as const;

const twoQueues = scene('ch2-s-two-queues', 'Two Queues', {
  est: 75, region,
  alt: 'One pancake stall with two queues, each glaring at the other through the fog.',
  yarn: 'There were two queues for one pancake. I joined both. I was asked to pick a side and I picked syrup.',
}, {
  start: [
    say('One pancake stall. Two queues. Each has its arms folded at the other.'),
    say('"They pushed in," says the left queue. "They pushed in," says the right queue. The cook has stopped cooking and is hiding under the batter.'),
    banter('ch2-banter'),
    say('Both queues turn to look at you, hopefully. You have the look of people who have stood in lines.'),
    check('queues', 'heart', 1),
  ],
  setback: [
    say('You suggest one queue. There are now three queues, and you are, somehow, at the front of the third.'),
    say('It does come out, though, over the pancake. Each side had heard "After you" as "After you, then."'),
  ],
  mixed: [
    say('You get them to turn and face each other. There is a silence. Then the left says, "I said after you."'),
    say('"I heard that differently," says the right. They let each other go first. Nobody has moved for ten minutes.'),
  ],
  clean: [
    say('You ask the two people at the front what they are having. They are having the same thing. They have been, every week, for years.'),
    say('"I only ever said after you," says one. The queues fold together like a pair of hands. The cook comes up for air.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const earplugStand = scene('ch2-s-earplug-stand', 'First Pair Free', {
  est: 90, region,
  alt: 'A tidy stand of earplugs under a company banner. A young seal straightens the display.',
  yarn: 'The seal at the stand is very good at the job. I came away with two pairs, a pen and a slight sense of loss.',
}, {
  start: [
    say('The stand is the neatest thing in the market. Small, medium, large, and "for one ear only".'),
    line(tansy, 'First pair is complimentary. I am not allowed to say what the second pair is.'),
    line(tansy, 'It is a good company. We had a picnic. You could bring anyone, as long as you did not mind about it.'),
    banter('ch2-banter'),
    choice('pitch', 'alternate', [opt('hear', 'Hear the pitch', 'pitch'), opt('ask', 'Ask who buys', 'buyers')]),
  ],
  pitch: [
    line(tansy, 'Is there a sound in your life that you would rather not hear? Dripping. Snoring. "We need to talk about the boat."'),
    goto('chart'),
  ],
  buyers: [
    line(tansy, 'People who are tired, mostly. They say it is a great relief. Then they come back and ask if anyone has called.'),
    goto('chart'),
  ],
  chart: [
    say('There is a chart. It shows quarrels going down since yesterday. There is something odd about it.'),
    check('chart', 'wits', 1),
  ],
  setback: [
    say('You look at it for so long that Tansy gives you a chair, and then a job application.'),
    line(tansy, 'Between ourselves, "good mornings" have gone down as well. I left that off. It did not fit on the card.'),
  ],
  mixed: [
    line(tansy, 'You noticed! The good mornings went down too. I had better tell the Captain that you are the noticing kind.'),
    say('On the barge a pen begins to scratch. By the time you look up, a gull with a bucket is pasting: "QUOTATIONS, SAME DAY".'),
    note('rival'),
  ],
  clean: [
    say('It is the back of the chart. There is a second line, in pencil. "Good mornings". It goes down just as fast.'),
    line(tansy, 'I drew that one for myself. Here, take this. It is only a sample. It is glass. I do not know why we have glass.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const gullTelephone = scene('ch2-s-gull-telephone', 'Pass It On', {
  est: 65, region,
  alt: 'Forty gulls on one railing, all leaning in to hear.',
  yarn: 'The gulls will believe anything. I told them I was tall. By morning I was a tower.',
}, {
  start: [
    say('Forty gulls are sitting on one railing. As you come up they all lean in.'),
    line(gulls, 'What? What? Is it news? Is it about us? We heard it was about us!'),
    banter('ch2-banter'),
    say('They wait. You have never been listened to so hard in your lives. You had better tell them something.'),
    choice('tell', 'alternate', [
      opt('ferry', 'The ferry is late', 'ferry', { set: [['gull-told', 1]] }),
      opt('soup', 'The soup is good', 'soup', { set: [['gull-told', 2]] }),
      opt('help', 'We came to help', 'help', { set: [['gull-told', 3]] }),
    ]),
  ],
  ferry: [
    say('It goes along the railing like a dropped tray. You can hear it bend.'),
    line(gulls, 'The ferry is in line! The ferry is a sign! The ferry is a LIME!'),
    goto('off'),
  ],
  soup: [
    say('It goes along the railing like a dropped tray. You can hear it bend.'),
    line(gulls, 'The soup is good! The soup is could! The soup is WOOD!'),
    goto('off'),
  ],
  help: [
    say('It goes along the railing like a dropped tray. You can hear it bend.'),
    line(gulls, 'They are here to help! They are here to yelp! They are here to KELP!'),
    goto('off'),
  ],
  off: [
    say('All forty take off at once to tell everyone. In the quiet afterward, one stays. "Was that right?" it asks. "It felt right."'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const lanternBoat = scene('ch2-s-lantern-boat', 'The Lantern Skiff', {
  est: 85, region,
  alt: 'A frog stands in a tiny skiff, reaching up with a taper to a lamp on a tall post.',
  yarn: 'Sedge lights sixty lamps a night from a boat, and does not ask for help. I asked if that was lonely. Sedge said, "Mind the lamp."',
}, {
  start: [
    say('The causeway lamps come on one at a time, in the fog, low down. Someone is lighting them from a skiff.'),
    line(sedge, 'Evening.'),
    say('It is Sedge Halyard, on tiptoe, on a thwart, on a box. The skiff is thinking about it.'),
    say('Forty lamps to go. Sedge does not ask for help. Sedge does move the box over, slightly.'),
    banter('ch2-banter'),
    say('You climb in. The next lamp is a long way up and the wick is no thicker than a whisker.'),
    check('wick', 'finesse', 2),
  ],
  setback: [
    say('The lamp lights. So does your sleeve, briefly. Sedge puts it out with a ladle of canal, without comment.'),
    say('You row, after that. Rowing is also needed.'),
    goto('after'),
  ],
  mixed: [
    say('It lights at the third try. The skiff has turned round by then, and you do the next four lamps going backward.'),
    goto('after'),
  ],
  clean: [
    say('One touch. The flame stands up straight. Sedge looks at it, and then hands you the taper and takes the oars.'),
    give({ mats: { 'spare-line': 1 } }),
    goto('after'),
  ],
  after: [
    say('The last lamp is on the soup side. It is trimmed better than all the others, and there is a new wick in it.'),
    line(sedge, 'It is a dark corner. Over there.'),
  ],
});

const soupLine = scene('ch2-s-soup-line', 'Something Is Different', {
  est: 80, region,
  alt: 'A toad at a steaming pot holds a spoon toward two travelers and watches their faces.',
  yarn: 'We were asked if the soup had changed. It is a hard question if you have only had the one soup.',
}, {
  start: [
    line(mallow, 'You. Taste this. Do not say anything yet. Something is different, is it not? You can tell me. Do not tell me.'),
    say('It is very good soup. Mallow watches the spoon go in as if it might not come out.'),
    line(mallow, 'It has not been right for a week. I do everything the same. I count the salt. I count it out loud.'),
    banter('ch2-banter'),
    say('Nine jars on the shelf. One recipe, pinned up, much spattered. One toad, not blinking.'),
    check('soup', 'wits', 1),
  ],
  setback: [
    say('You suggest pepper. A silence falls. You suggest there is nothing wrong with the pepper. It is too late.'),
    line(mallow, 'It is not the soup, then. Fine. If it were the soup, I could fix it.'),
  ],
  mixed: [
    say('You taste all nine jars, and the spoon. Nothing has changed. You say so, with your mouth full.'),
    line(mallow, 'Then it is not the soup. Hm. You owe me a jar of dill. Come back some night and we will call it even.'),
    note('favor-soup'),
  ],
  clean: [
    say('Same jars, same pinch, same pot. You point at the second stool instead. It has a clean napkin on it, and dust.'),
    line(mallow, 'That is not an ingredient.'),
    line(mallow, 'It is not the soup, is it. Here. Take something for the road. Not the stool.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const reeds = scene('ch2-s-echo-reeds', 'The Reeds Answer', {
  est: 80, region,
  alt: 'Tall reeds in moonlit fog, all bending slightly toward two travelers.',
  yarn: 'There are reeds that repeat you, with improvements. I read them this entry. They cut most of it.',
}, {
  start: [
    goto('again', when('reeds')),
    say('"Mind the step," you say. A beat later the reeds say, "Mind the step, it is a good one."'),
    say('You try again. "It is cold." "It is cold," say the reeds, "but look at the lamps." There is a pause, in which they seem rather pleased.'),
    banter('ch2-banter'),
    say('They only do it once for each visitor, a sign says, and they like to be asked something difficult.'),
    check('riddle', 'wits', 3, { flourish: 'flourish', sealed: true }),
  ],
  setback: [
    say('You ask what the fog is for. The reeds repeat the question, slightly better put, and leave it with you.'),
    say('You take it all the way to the bridge. It gets heavier, and more interesting.'),
    note('reeds'),
  ],
  mixed: [
    say('You ask what the fog is for. "For?" say the reeds. "For whom?"'),
    say('That is all. They will not be drawn. It bothers you the whole way to the bridge.'),
    note('reeds'),
  ],
  clean: [
    say('You ask what the fog hears. "What you lean on," say the reeds. You are leaning on each other at the time.'),
    say('Something rolls out from between the stems and stops against your boot. It is glass, worn quite smooth.'),
    note('reeds'),
    give({ mats: { 'tumbled-glass': 2 } }),
  ],
  flourish: [
    say('You do not ask. You wait. After a while the reeds say something nobody has said to them, in a voice that is not yours.'),
    say('"First night of the market, there was no fog. Two people talked until morning. We have been trying to get it right since."'),
    say('Something small and white has dried on the stem nearest you. It is warm.'),
    note('reeds'),
    give({ mats: { 'ember-salt': 1 } }),
  ],
  again: [
    say('The reeds have had their turn with you. They bend a little as you pass, the way people do when they have heard good things.'),
  ],
});

const sorrelTea = scene('ch2-s-sorrel-tea', 'Tea on the Barge', {
  est: 95, region, tags: ['quiet'],
  alt: 'A polished cabin with a round table, three cups, and a sea lion pouring tea.',
  yarn: 'We were asked to tea by Captain Squirrel Key. There were three cups out. They had been out for some time.',
}, {
  start: [
    line('sorrel-quay', 'Do come aboard. It is only tea. I never discuss business over tea. It is hard on the tea.'),
    say('Everything on the barge has a place, and is in it. There is one round window, and no rope anywhere.'),
    banter('ch2-banter'),
    choice('tea', 'either', [
      opt('sit', 'Sit and have tea', 'sit', { set: [['tea', 1]] }),
      opt('thanks', 'Not this time', 'stand', { set: [['tea', 2]] }),
    ]),
  ],
  sit: [
    say('It is good tea. You say so. Captain Quay looks, for the first time, a little off balance, and says it is all in the warming of the pot.'),
    line('sorrel-quay', 'You are fond of it. The rope. The hauling. I do see the charm.'),
    say('You ask whether the Company ever ties anything up. The Captain gives this real thought.'),
    goto('after'),
  ],
  stand: [
    line('sorrel-quay', 'Of course. You have an island to see to. Please, take a biscuit for the walk. There are plenty. I live alone.'),
    say('It is an excellent biscuit. You eat it standing on the gangplank, which seems to be neither one thing nor the other.'),
    goto('after'),
  ],
  after: [
    line('sorrel-quay', 'I had a line once. They are heavier than they look. I am told.'),
    spotlight('heart', 3, '{hero} hears the "I am told" arrive a moment late, and lets it go by.'),
    say('The cups are cleared. All three are washed, and all three are set out again for next time.'),
    line('sorrel-quay', 'Do mind the step. It is quite dry. I had it made that way.'),
    give({ mats: { 'spare-line': 1 } }),
  ],
});

const barnabyLantern = scene('ch2-s-barnaby-lantern', 'A Lantern With Legs', {
  est: 75, region,
  alt: 'A large brass lantern tilted in the mud. Two crab eyes look out through the glass.',
  yarn: 'Barnaby Crank was stuck in the mud, in a lantern. The lantern said it was browsing.',
}, {
  start: [
    say('There is a lantern in the mud, at an angle. It has eyes.'),
    line('barnaby-crank', 'I heard you needed things. I may have heard wrong. Either way I am open, and I am sinking.'),
    banter('ch2-banter'),
    spotlight('finesse', 3, '{hero} reaches in through the little glass door and turns the wick down, so that the shop is at least not on fire.'),
    say('It will need lifting. The lantern is full of stock. The stock is mostly anvils, by the feel of it.'),
    check('lift', 'brawn', 1),
  ],
  setback: [
    say('Up comes the lantern. Down go you. For a while the shop stands on your heads, doing quite good business.'),
    line('barnaby-crank', 'Leave it there. You are a better pitch than the mud.'),
  ],
  mixed: [
    say('Out it comes, with a sound like a very large kiss. The door swings open and the stock goes everywhere.'),
    say('You are there until moonset, picking up buttons.'),
  ],
  clean: [
    say('One of you takes the ring, one takes the base, and the shop goes up like a birthday cake.'),
    line('barnaby-crank', 'Smooth! I hardly lost a customer. Here. It came with the mud.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

export const nodes = [twoQueues, earplugStand, gullTelephone, lanternBoat, soupLine, reeds, sorrelTea, barnabyLantern];
