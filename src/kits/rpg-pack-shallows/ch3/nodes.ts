import { banter, check, choice, give, goto, line, note, opt, say, scene, spotlight, when } from '../_kit';
import { cap } from './items';

const region = 'tin-whistle-cliffs';
const hawser = 'postmaster-hawser', yarrow = 'ch3-yarrow-lanyard';

const sortingFloor = scene('ch3-s-sorting-floor', 'Pigeonholes', {
  est: 75, region,
  alt: 'A wall of pigeonholes, every one stuffed with letters and labeled BACK.',
  yarn: 'There is a wall of pigeonholes. There is also a pigeon. It says it is here about the hole.',
}, {
  start: [
    say('One wall of the hall is pigeonholes, floor to ceiling. They used to say North, South, Islands, Aunts.'),
    say('Someone has gone along with a brush. They all say Back.'),
    banter('ch3-banter'),
    say('One small green envelope is holding up the entire wall. It is also the only one that is urgent.'),
    line(yarrow, 'We have been working round it. We work round it a lot.'),
    check('envelope', 'finesse', 1),
  ],
  setback: [
    say('Out it comes. So do North, South and Islands. Aunts holds.'),
    say('When you have dug each other out, you find the stamps are the same on every single one. Same hour, same day.'),
  ],
  mixed: [
    say('You slide it free and leave a biscuit in its place. The wall accepts the biscuit. For now it is a load-bearing biscuit.'),
    say('Yarrow turns the green one over. "Same stamp as the rest," says Yarrow. "Same hour. Same day. All of them."'),
  ],
  clean: [
    say('It slips out like a thought. The wall sighs and stays up.'),
    say('The stamp on it is the stamp on all of them: same hour, same day. Yarrow whistles, and hands you a pane from the old window.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const launchLedge = scene('ch3-s-launch-ledge', 'First Flight', {
  est: 80, region,
  alt: 'A very young puffin at the edge of a ledge, wearing a mailbag bigger than itself.',
  yarn: 'A small courier jumped off a cliff today. This is apparently how you get the job.',
}, {
  start: [
    say('At the end of the launch ledge stands a very small puffin with a very large mailbag.'),
    say('"I am going in a minute," it says. A queue of couriers has formed. It goes down the stairs and round the corner.'),
    say('"It is not the jumping," it tells you, low. "It is that it all comes back. What if I come back?"'),
    banter('ch3-banter'),
    check('ledge', 'heart', 1),
  ],
  setback: [
    say('You say something about birds and air. It is not your best work. The small puffin pats your arm.'),
    say('Then it hitches up its bag, because somebody here has to be the grown-up, and goes.'),
    goto('after'),
  ],
  mixed: [
    say('You say you will wait right here until it does come back. It makes you say it twice, and sign something.'),
    say('It goes. You wait. You wait through lunch.'),
    goto('after'),
  ],
  clean: [
    say('You ask what is wrong with coming back. It thinks. "Nothing," it says, surprised. "There is supper."'),
    say('It is off the ledge before you can applaud. Somebody in the queue gives you a very good plank.'),
    give({ mats: { 'weathered-plank': 1 } }),
    goto('after'),
  ],
  after: [
    say('It goes out past the bell tower. It turns left. It lands beside you with a full bag, enormously pleased. "I did it," it says. "Again!"'),
  ],
});

const windowThree = scene('ch3-s-window-three', 'Window Three', {
  est: 85, region,
  alt: 'Three service windows in a row. One puffin is hurrying between them, changing hats.',
  yarn: 'There are three windows and one puffin. We queued at all of them. I think we were served by a hat.',
}, {
  start: [
    say('Three windows. Window One has a puffin in a flat cap. "Window Two," it says, and pulls down the blind.'),
    say('There is a sound of running. Window Two has a puffin in a visor. "Window Three," it says.'),
    say('Window Three has a puffin in a bonnet, breathing hard. "Have you been to Window One?"'),
    banter('ch3-banter'),
    say('You want one plain answer: when did the wind turn? There has to be an order in which to ask.'),
    check('order', 'wits', 2),
  ],
  setback: [
    say('You try the visor, the cap, the bonnet, the cap. By the end you are wearing the visor and there is a puffin on your side of the glass.'),
    say('You serve four people. One of them tells you: the week the back room was last opened. You stamp it.'),
  ],
  mixed: [
    say('You each take a window, and shout. It is not elegant. The puffin stops in the middle, hatless, and sits down.'),
    say('"The week the Postmaster opened the back room," it says. "Nobody else has ever asked. Could you possibly pass me the bonnet?"'),
  ],
  clean: [
    say('You go to Window Two first, and wait, and are there when it arrives.'),
    say('"Oh, that is clever," says the puffin. "The week the back room was opened. It was open for one minute. Here. You have earned a pane."'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const tuesday = scene('ch3-s-yarrow-tuesday', 'Not on Tuesdays', {
  est: 85, region,
  alt: 'A puffin sorts letters at a long table, facing away from an open launch window.',
  yarn: 'Yarrow flies every day but one. It is not my business which. It is Tuesday. It is still not my business.',
}, {
  start: [
    say('The rota on the wall has Yarrow Lanyard flying every day. Every day but one. That square has been filled in with very neat pencil.'),
    line(yarrow, 'Tuesdays I sort. Somebody has to sort. It is a perfectly normal thing to do on a Tuesday.'),
    say('It is Tuesday. The launch window is open. Yarrow is sitting with a straight back, facing the other way.'),
    banter('ch3-banter'),
    choice('tuesday', 'alternate', [opt('ask', 'Ask about it', 'ask'), opt('sort', 'Sort alongside', 'sort')]),
  ],
  ask: [
    line(yarrow, 'I came down on somebody\'s wedding cake once. It was a Tuesday. It was three layers. I went through all of them.'),
    line(yarrow, 'They were very nice about it. That was the worst part.'),
    goto('after'),
  ],
  sort: [
    say('You sort. Nobody says anything. After two sacks Yarrow says, to a parcel, "There was a cake."'),
    say('After three: "It was quite a big cake." You pass over the next sack.'),
    goto('after'),
  ],
  after: [
    line(yarrow, 'If I had somebody on the other end of the line, I might. Some Tuesday. If somebody were free.'),
    note('tuesday'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
});

const shelfOfMaybe = scene('ch3-s-shelf-of-maybe', 'The Shelf of Maybe', {
  est: 80, region,
  alt: 'A long shelf of dusty letters, each with a small lamp shining on the address.',
  yarn: 'There is a shelf for letters that nearly know where they are going. I sat under it for a while.',
}, {
  start: [
    say('There is one shelf the Union never clears. A card says: "Insufficient Address. Hold. Do not give up on. By order, H."'),
    say('"To the one who waves from the ferry." "To whoever left the good umbrella." "Third house, blue, you know the one."'),
    banter('ch3-banter'),
    spotlight('heart', 3, '{hero} dusts the shelf and finds that somebody already has, that morning, and every morning.'),
    say('The top one is light as a leaf. The ferry goes by twice a day. You could take it along.'),
    choice('shelf', 'alternate', [opt('take', 'Take one along', 'take'), opt('leave', 'Leave them there', 'leave')]),
  ],
  take: [
    say('You sign for it. The card has a line for this: "Taken by someone who thinks they might know."'),
    note('favor-shelf'),
  ],
  leave: [
    say('You put it back with its address showing. If someone comes looking, it will be easy to find.'),
    say('A puffin going by sees you do it, and leaves a bit of sea glass on the table, and says nothing at all.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const stairOfHats = scene('ch3-s-stair-of-hats', 'The Stair of Hats', {
  est: 85, region,
  alt: 'A steep cliff stair with hundreds of hats hung along its railing, all fluttering.',
  yarn: 'Every hat the wind has taken is on one railing. I found mine. I had not known it was gone.',
}, {
  start: [
    goto('again', when('hats')),
    say('The wind takes hats. This is where it puts them: one railing, four hundred steps, every size of head there is.'),
    say('They are arranged by color. Nobody on the cliff admits to doing it. The wind goes past, rather casually.'),
    banter('ch3-banter'),
    say('At the very top, out beyond the rail, one cap is spinning slowly on nothing. It will take a light touch, and the wind will only allow the one try.'),
    check('cap', 'finesse', 3, { flourish: 'flourish', sealed: true }),
  ],
  setback: [
    say('You reach. The cap bows, and moves over by one inch, and takes your own hat instead.'),
    say('Yours looks very well on the railing.'),
    note('hats'),
  ],
  mixed: [
    say('You touch the brim. It turns once round your finger like a coin, and goes back to its place.'),
    say('You feel you have been introduced.'),
    note('hats'),
  ],
  clean: [
    say('It drops into your hand, stays for one long breath, and lifts off again.'),
    say('The wind has left two pieces of glass in your pocket.'),
    note('hats'),
    give({ mats: { 'tumbled-glass': 2 } }),
  ],
  flourish: [
    say('You do not reach. You hold out an empty hand, and look at the view. After a while something sits down in it.'),
    say('It is a cap. There are three names inside, all crossed out, and a space. In the band is a scrap of old bunting, from the year the wind was asked to stay.'),
    note('hats'),
    give({ items: [cap], mats: { 'ember-salt': 1 } }),
  ],
  again: [
    say('The hats lift as you go by, all the way up the stair, one after another. It would be rude not to lift something back.'),
  ],
});

const inkwell = scene('ch3-s-hawser-inkwell', 'After Hours', {
  est: 90, region, tags: ['quiet'],
  alt: 'A small office at night with one lamp. A puffin writes at a desk, shoulders round the page.',
  yarn: 'The Postmaster was working late. I did not see on what. There was a good deal of not seeing going on.',
}, {
  start: [
    say('The hall is dark. One lamp is on, up the little stair, with the door not quite closed.'),
    say('Postmaster Hawser is writing something. It is not a form. There are no boxes on it.'),
    say('A board creaks. A sheet of paper slides across the desk and covers another. On top it says "Form 4".'),
    line(hawser, 'The office is closed. You may come in. You may sit down. It is still closed.'),
    banter('ch3-banter'),
    say('There is a second chair. It has a cushion. The cushion has not been sat on much.'),
    spotlight('wits', 3, '{hero} sees that the ink on Form 4 has been dry for years. It is the blotter. It has always been the blotter.'),
    line(hawser, 'One gets into the way of it. One writes the first line very well. One has had a great deal of practice at the first line.'),
    say('Nobody asks. The lamp hums. Out of the window, far over the water, there is another lamp.'),
    line(hawser, 'Good night. Mind the third stair. I have been meaning to report it.'),
    note('inkwell'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
});

const barnabyMailbox = scene('ch3-s-barnaby-mailbox', 'A Mailbox With Legs', {
  est: 65, region,
  alt: 'A red mailbox with crab legs, its slot open like a shop window.',
  yarn: 'I posted a letter in Barnaby Crank. It was an honest mistake. I have bought it back.',
}, {
  start: [
    say('There is a mailbox on the landing that was not on the landing before.'),
    line('barnaby-crank', 'Everything here was returned to sender. Today I am the sender.'),
    line('barnaby-crank', 'I have a parcel here for "The Occupant". Are you two occupying anything at the moment?'),
    banter('ch3-banter'),
    say('The parcel is square, brown, and has plainly been round the bell tower at least twice.'),
    choice('parcel', 'alternate', [opt('open', 'Say yes, open it', 'open'), opt('pass', 'Pay the postage', 'pass')]),
  ],
  open: [
    say('Inside is a very handsome brass plate that says OCCUPANT, and some sea glass to keep it from rattling about.'),
    line('barnaby-crank', 'There you are, then. It suits you both. I will want the box back, mind.'),
    give({ mats: { 'tumbled-glass': 1 } }),
  ],
  pass: [
    line('barnaby-crank', 'You want to pay? For something that is not yours? Before you have seen it?'),
    say('The mailbox goes quiet, and then slightly pink. "Take the string off it," it says. "Take the lid. Go on. I need to sit down."'),
    give({ mats: { 'weathered-plank': 1 } }),
  ],
});

export const nodes = [sortingFloor, launchLedge, windowThree, tuesday, shelfOfMaybe, stairOfHats, inkwell, barnabyMailbox];
