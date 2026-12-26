import { banter, check, fork, give, goto, hands, is, line, pick, say, scene, spotlight, star, thePull, toast, when } from '../_kit';
import { copies } from './items';

const region = 'tin-whistle-cliffs';
const hawser = 'postmaster-hawser', yarrow = 'ch3-yarrow-lanyard', briar = 'ch3-briar-capstan';

const arrive = scene('ch3-arrive', 'Return Flights', {
  est: 120, region,
  alt: 'A cliff town of ledges and stairs. Puffins land with full mailbags. All the bunting blows backward.',
  yarn: 'Every letter here comes back. The puffins have a form for that now. I asked for a copy and it came back.',
}, {
  start: [
    say('A cliff town, all ledges and bunting. Every flag is blowing the wrong way.'),
    say('Puffins take off with full mailbags. They go out past the bell tower, turn left, and land again with full mailbags.'),
    line(hawser, 'Postmaster Hawser. The Updraft Postal Union. We deliver. The wind returns.'),
    line(hawser, 'We have a form for it now. Form 9-R, Acknowledgement of Non-Departure. I am on my fourth pad.'),
    banter('ch3-banter'),
    say('On the next ledge a mail kite the size of a barn door is trying to leave without its mail. Three puffins are on the string.'),
    line(yarrow, 'A paw? Anybody? Any sort of paw?'),
    check('kite', 'brawn', 1),
  ],
  setback: [
    say('The kite takes you along the ledge to the next window, where you are stamped.'),
    line(hawser, 'You are now second class. You will still arrive.'),
    goto('after'),
  ],
  mixed: [
    say('You hold it. The kite, on reflection, settles on top of you, like a very large hen.'),
    line(yarrow, 'That is good! That is almost how it goes!'),
    goto('after'),
  ],
  clean: [
    say('You plant your feet, lean, and the kite sits down on the ledge like a dog who has been spoken to.'),
    line(yarrow, 'Oh, I like you two. Have a plank. We get a lot of planks. People will try to post anything.'),
    give({ mats: { 'weathered-plank': 1 } }),
    goto('after'),
  ],
  after: [
    say('The kite had a letter pinned to it. It says "Tin Whistle Cliffs" on the front, and now on the back as well.'),
    line(hawser, 'Nineteen years, this wind has been reliable. Now it sends everything home. I have asked for its reasons in writing.'),
  ],
});

const settle = scene('ch3-settle', 'Knee-Deep', {
  est: 140, region, together: true,
  alt: 'A sorting hall knee-deep in letters. A puffin in a cap offers two forms and one pencil.',
  yarn: 'We helped in the sorting hall. I filed myself, by mistake, under D. It was quite cozy.',
}, {
  start: [
    say('The sorting hall is knee-deep in returned mail. Puffins go by with only their hats showing.'),
    line(hawser, 'I have two vacancies, two forms, and one pencil. It has been that sort of month.'),
    line(yarrow, 'I can do you a 9-R, or a 9-R with feeling.'),
    line(hawser, 'There is no 9-R with feeling.'),
    line(yarrow, 'There is a box for remarks.'),
    banter('ch3-banter'),
    say('You could take a shift on the sorting floor. Or you could go up to the ledge and follow one letter all the way.'),
    fork('shift', 'shift',
      { label: 'Sort the floor', trait: 'brawn', traitLabel: 'Shift the sacks' },
      { label: 'Follow one letter', trait: 'heart', traitLabel: 'Ask a tired puffin' }),
  ],
  'pre-brawn': [say('Under the big sacks there are older sacks. The older sacks have moss.'), goto('way-a')],
  'pre-heart': [say('"It feels," says the puffin, "like being asked to wait in the hall."'), goto('way-b')],
  'way-a': [
    say('You sort by town, then by street, then by handwriting. Around midnight you start sorting by stamp.'),
    say('Every return stamp has a little arrow on it. All of the arrows point at the same back room.'),
    spotlight('wits', 2, '{hero} notices the stamps all have the same date, and that it is not a date anyone set.'),
    line(yarrow, 'We do not use the back room. It is full of a Tantrum. It is on the rota.'),
    spotlight('finesse', 2, '{hero} folds a paper dart. It comes back. It comes back folded better.'),
    goto('after'),
  ],
  'way-b': [
    say('You pick a small blue one and run after it, along the ledges, up the stairs, and round the bell tower.'),
    say('It turns left at the bell. It goes twice round one shuttered window at the back of the hall, slowly, as if to look in. Then it beats you home.'),
    spotlight('wits', 2, '{hero} notices the stamps all have the same date, and that it is not a date anyone set.'),
    line(yarrow, 'That is only the back room. It is full of a Tantrum. It is on the rota.'),
    spotlight('finesse', 2, '{hero} folds a paper dart. It comes back. It comes back folded better.'),
    goto('after'),
  ],
  after: [
    line(hawser, 'There is nothing in the back room.'),
    say('It is the first thing the Postmaster has said without a form number in it.'),
  ],
});

const turn = scene('ch3-turn', 'The Back Room', {
  est: 120, region, tags: ['quiet'],
  alt: 'A dim back room full of letters. One clean envelope lies at the bottom, and nothing near it moves.',
  yarn: 'Under all the returned letters was one that never went. I did not read it. I looked at the envelope a great deal.',
}, {
  start: [
    say('It is quiet once the Tantrum has gone. The back room is a hill of letters, turning over in their sleep.'),
    say('You dig, because all the stamps pointed here.', is('shift', 1)),
    say('You dig, because one blue letter had gone twice round this window.', is('shift', 2)),
    say('At the very bottom is something that is not returned mail. It has no stamp and no postmark. It has never been anywhere.'),
    say('A small exact hand has written on it: "B. Capstan, the Far Stack".'),
    say('You know the hand. You have seen it close over a sheet of paper, in the lamplight, very fast.', when('inkwell')),
    say('It is the hand on every form in the building.', when('inkwell', 'unset')),
    say('The wind goes round it. Every other paper in the room is moving. This one lies still, with a clear space on all sides.'),
    spotlight('finesse', 3, '{hero} lifts it by the edges. The corners are soft. It has been taken out and put back a good many times.'),
    say('Postmaster Hawser is in the doorway. Nobody heard the stairs.'),
    line(hawser, 'There is no form for that one.'),
    say('The Postmaster looks at it as you might at a step you have always meant to have mended.'),
    line(hawser, 'It has been ready to go for nineteen years. I wanted to be sure of the address.'),
  ],
});

const plan = scene('ch3-plan', 'On the Counter', {
  est: 140, region, together: true,
  alt: 'One envelope on a bare counter. A puffin in a cap stands at the window, back turned.',
  yarn: 'There was a letter on the counter and nobody was looking at it. You have never seen so many people not look at a thing.',
}, {
  start: [
    say('The letter is on the counter. Hawser has gone to stand by the window. Outside, the wind is circling the hall.'),
    line(yarrow, 'It will not leave until that does. The wind, I mean. I mean both.'),
    line(hawser, 'It would be irregular. I am the Postmaster. I cannot be a customer.'),
    line(yarrow, 'Everybody is a customer. It is on the sign.'),
    say('Hawser reads the sign, from the inside, backward. It takes a while.'),
    say('There is a form for being brave. Or you could offer to walk the letter over, and ask nothing.'),
    fork('the-letter', 'way',
      { label: 'Bring Form 7-C', trait: 'wits', traitLabel: 'Fill in the rest' },
      { label: 'Offer to walk it', trait: 'finesse', traitLabel: 'Wrap it for rain' }),
  ],
  'pre-wits': [say('Everything on the form is completed but the name.'), goto('way-a')],
  'pre-finesse': [say('Oilcloth, folded so the address still shows. Hawser looks at the folding and not at you.'), goto('way-b')],
  'way-a': [
    line(hawser, 'Notice of Intent to Be Brave. Two signatures required.'),
    line(hawser, 'I have only the one.'),
    spotlight('brawn', 2, '{hero} has moved one step, and is now between Hawser and the draft.'),
    say('There are two lines at the bottom. Neither says Postmaster. {a} signs the first. {b} signs the second.'),
    spotlight('heart', 2, '{hero} notices the lamp on the Far Stack is already lit. It is not yet dark.'),
    say('Hawser stamps it four times, which is three more than regulation.'),
    goto('hands'),
  ],
  'way-b': [
    line(hawser, 'It is not Union business.'),
    say('No, you agree. It is not.'),
    spotlight('brawn', 2, '{hero} has moved one step, and is now between Hawser and the draft.'),
    say('Nobody says anything for so long that a clock is heard to clear its throat.'),
    spotlight('heart', 2, '{hero} notices the lamp on the Far Stack is already lit. It is not yet dark.'),
    line(hawser, 'The stairs are slippery past the third landing.'),
    goto('hands'),
  ],
  hands: [
    ...hands({
      breakwater: 'Somebody has offered to walk in front and take the wind.',
      whipcord: 'The letter has a loop of line round it now. One knot. It will hold.',
      weatherhand: 'Somebody is having a quiet word with the wind. It is listening with its back turned.',
      kelpwright: 'There is tea beside the letter. Nobody mentions the tea.',
      lightkeeper: 'A lamp blinks twice toward the Far Stack. Something is coming. After a while, a lamp blinks back.',
      rigger: 'The stamp machine has been persuaded to take a blank.',
    }),
    line(yarrow, 'I will bring the big kite line. I am very good with a kite line. I have never been allowed one.'),
    say('Hawser changes caps, and changes back. Outside, every letter in the sky turns to look.'),
  ],
});

const tieup = scene('ch3-tieup', 'By Hand', {
  est: 250, region, kind: 'tieup', together: true,
  alt: 'A long stair up a sea stack to a lit door. A puffin with a letter stands at the bottom.',
  yarn: 'The wind turned at four bells and every letter left at once. The Postmaster did not come down until morning. Nobody has filed a form about it.',
}, {
  start: [
    say('What is left of the whirl is one tired wind, going up and down the stairs of the Far Stack.'),
    say('Somebody has left the door at the top on the latch.'),
    line(hawser, 'I sent circulars. Four a year. "Changes to collection times." I wrote those myself.'),
    line(yarrow, 'There have not been any changes to collection times.'),
    line(hawser, 'No.'),
    say('Hawser has the form in an inside pocket. You can hear it crackle at every step.', is('way', 1)),
    say('Nobody has said what this walk is for. Hawser has polished both boots.', is('way', 2)),
    thePull('ch3-pull'),
    line(briar, 'Nineteen years of circulars.'),
    line(hawser, 'They were accurate circulars.'),
    line(briar, 'I answered every one.'),
    line(hawser, 'The same day. I noticed.'),
    line(briar, 'Not you two.'),
    say('The door closes, not hard. Then the wind lets out a breath it has been holding, and turns round.'),
    say('Far below, a line lights from the cliff to the open sea.'),
    // The festival.
    say('Every letter in the hall leaves at once. For a minute the sky is mostly paper, all going the right way.'),
    say('Yarrow runs the counter all evening and invents two forms. One of them is for cake.'),
    say('On the railing of the long stair, every hat finds a head. Some of them are even the right ones.', when('hats')),
    say('Yarrow has filed the two of you under Irregular, Welcome.', when('styled')),
    say('The 7-C is up on the hall wall, in a frame. Under "Reason" somebody has now written "Yes".', is('way', 1)),
    say('In the register, under "By hand", there is one new entry. It says only: "Walked. Good company."', is('way', 2)),
    say('It is Tuesday tomorrow. Yarrow is on the flying rota, in pencil.', when('tuesday')),
    toast(), star(), pick('ch3-bunk'),
    say('In the morning there is a small pad on the counter, in Hawser\'s hand: "Form 2-W. Short Note, Pinned. For leaving a word where the other Tender will walk."'),
    line(hawser, 'And one of these each. Top copy. Under copy. Do not ask me which is which.'),
    give(copies),
    line('dabble', 'I wrote it all down, and the wind took the page, and then it brought it back.'),
    line('dabble', 'It has underlined something. I am leaving that in.'),
  ],
});

export const beats = [arrive, settle, turn, plan, tieup];
