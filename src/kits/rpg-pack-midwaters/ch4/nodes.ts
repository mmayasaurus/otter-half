import type { Bundle, SceneDef } from '@/kits/rpg-engine';
import { check, line, outcome, say, scene, spotlight } from '../shared/build';

const meta = { regionId: 'ledger-shoals', kind: 'node', est: 60 };
const plank = { mats: { 'weathered-plank': 1 } };
const glass = { mats: { 'tumbled-glass': 1 } };
const clean = { mats: { 'tumbled-glass': 2 } };
/** A flourish: the clean reward and one roll of the region's cache table. */
const flourish = (level: number): Bundle => ({ ...clean, loot: [{ tableId: 'ch4-loot-cache', level }] });

export const nodes: SceneDef[] = [
  scene('ch4-n-shelf-life', 'Shelf Life', { ...meta, alt: 'A long shelf of unlabeled jars, all steaming very slightly.',
    yarn: 'The heroes smelled forty jars. One of the jars smelled back.' }, {
    start: [
      say('The preserves room. Forty jars, and the labels are in a neat pile on the floor, face down.'),
      line('ch4-bracken', 'We know what we have. We do not know which it is. One of them is jam. One of them is certainly not jam.'),
      line('ch4-bracken', 'You sniff. I will write. If you go quiet I will write that down too.'),
      spotlight('wits', 3, '{hero} puts the pile of labels in order of dust, which is most of the answer.'),
      say('{a} takes the left end of the shelf. {b} takes the right.'),
      check('sniff', 'wits', 1, { setback: 'sneeze', mixed: 'glue', clean: 'sorted', flourish: 'forty' }),
    ],
    sneeze: outcome('Jar nineteen was pepper. The sneeze goes along the shelf like a rumor. Every jar is now labeled "Bless you".', plank),
    glue: outcome('All forty, right first time. It took all the glue in your pack, and a certain amount of it took {b}.',
      { ...glass, flags: { 'short-glue': 1 } }),
    sorted: outcome('Jam, tar, buttons, jam, fog, jam. By the end you are finishing each other\'s jars.', clean),
    forty: outcome('Forty out of forty, and a forty-first at the back that nobody had counted. Bracken has to sit on the ladder.', flourish(14)),
    end: [line('ch4-bracken', 'I would have said the fog was marmalade. I would have put it on toast.')],
  }),

  scene('ch4-n-high-shelf', 'High Shelf', { ...meta, alt: 'A very tall shelf and a very short ladder.',
    yarn: 'One of the heroes was a ladder today. I am not to say which.' }, {
    start: [
      say('Top shelf, far end: a box marked "Open in case of two Tenders". The ladder is cataloged as Ladder, decorative.'),
      line('ch4-bracken', 'It is load-bearing in the sense that it bears looking at.'),
      say('One of you could be the ladder.'),
      line('hero-a', 'I was the ladder last time.'),
      line('hero-b', 'You were very good.'),
      check('reach', 'brawn', 1, { setback: 'over', mixed: 'dust', clean: 'down', flourish: 'note' }),
    ],
    over: outcome('You both go over, slowly, like a decision being reversed. The box lands on top of you. It is open now.', plank),
    dust: outcome('The box comes down. So does the ladder. It takes every pot of glue you have to make it decorative again.',
      { ...glass, flags: { 'short-glue': 1 } }),
    down: outcome('Up, reach, down. {a} and {b} do not discuss who was the ladder. It was a good ladder.', clean),
    note: outcome('Inside, under the glass: a note in two hands. "Well reached. H. and H."', flourish(14)),
    end: [line('ch4-bracken', 'I will update the card. Ladder, decorative; Tenders, structural.')],
  }),

  scene('ch4-n-quiet-room', 'The Quiet Room', { ...meta, alt: 'A silent reading room. On the desk, an alarm clock is breathing in.',
    yarn: 'I have been asked to write this entry quietly.' }, {
    start: [
      say('The reading room. A sign says Quiet. Under it, on the front desk, an alarm clock is slowly breathing in.'),
      line('ch4-clove', '(On a card, held up.) It goes off at some point. We do not know what point. We have not turned a page since Tuesday.'),
      say('Nine archivists look at you over nine books. Nobody blinks.'),
      say('The pin is at the back, the size of an eyelash. {a} could hold the bell. {b} could hold everybody\'s gaze.'),
      line('fray', '(Fray lifts one end, to ask a question, and is shushed by all nine.)'),
      check('pin', 'finesse', 2, { setback: 'ring', mixed: 'sticker', clean: 'hush', flourish: 'sleep' }),
    ],
    ring: outcome('It goes off. It has been saving that for days. In the silence after, somebody turns a page, and then they all do.', plank),
    sticker: outcome('The pin goes in. So does a sticker, onto {b}, from an archivist acting on instinct. It says Quiet, Please, all the way to the next stop.', glass),
    hush: outcome('A click no louder than a thought. The clock breathes out. So do nine archivists, in order of seniority.', clean),
    sleep: outcome('The clock falls asleep in your paws. Somebody has knitted it a cover by the time you reach the door.', flourish(14)),
    end: [line('ch4-clove', '(On a second card.) Thank you. (On a third.) The tea urn is through there, if you can do it silently.')],
  }),

  scene('ch4-n-door-formerly', 'Door, Formerly', { ...meta, alt: 'A door afloat in a flooded corridor, nudging along the walls.',
    yarn: 'We met a door who was homesick. I did not know they could be. I have apologized to mine.' }, {
    start: [
      say('A door is floating down the flooded corridor, stopping at every gap in the wall and trying it on.'),
      line('ch4-teasel', 'We had it as a raft. Good raft. Then it started doing this. You can hear it creak at night.'),
      line('ch4-teasel', 'It has thirty more goes in it as a raft. As a door, I would not like to say. Forever, maybe.'),
      say('Its own doorway is two corridors back, against the current, round a corner built for smaller doors.'),
      line('hero-b', 'Which way did it come in?'),
      line('hero-a', 'It is a door. It came in both ways.'),
      spotlight('heart', 3, '{hero} knocks on it. It turns round to see who it is.'),
      check('steer', 'finesse', 1, { setback: 'wedge', mixed: 'string', clean: 'home', flourish: 'hinge' }),
    ],
    wedge: outcome('It wedges at the corner with both of you on the wrong side. For ten minutes it is a very good door indeed.', plank),
    string: outcome('You tow it home. The knots will not come off the handle, so the string stays, and so does your last coil of it.',
      { ...glass, flags: { 'short-string': 1 } }),
    home: outcome('One at the handle, one at the hinge side, and a quarter turn at the corner. It swings in as if it had only been out for milk.', clean),
    hinge: outcome('It swings in, clicks, and opens again by itself, holding still, so you can go first.', flourish(15)),
    end: [line('ch4-teasel', 'Well, that is a raft down. Listen to it, though. Not a creak.')],
  }),

  scene('ch4-n-misc', 'Miscellaneous Is Out', { ...meta, alt: 'An empty drawer. Around it, a slow stampede of small unrelated objects.',
    yarn: 'The Miscellaneous drawer got out. I asked what was in it, and Bracken cried a little, with pride.' }, {
    start: [
      say('Something small rolls past. Then something small and square. Then about two hundred more, none of them related.'),
      line('ch4-bracken', 'Miscellaneous is out! My drawer! They have never been outside. They will not know what to be!'),
      say('A thimble, a whisk, half a map, a bell with no opinion. They are heading for the stairs in a loose, cheerful herd.'),
      line('ch4-bracken', 'They do not follow orders. They do follow each other. It is the only thing they have in common.'),
      say('{a} could take the front. {b} could take the back.'),
      check('herd', 'wits', 0, { setback: 'joined', mixed: 'tag', clean: 'herd', flourish: 'whisk' }),
    ],
    joined: outcome('You lead them in a perfect circle, twice. By the second lap you have been accepted. One of the buttons is looking up to {a}.', plank),
    tag: outcome('In they go. Bracken counts two hundred and one, checks again, and ties the spare label on {a}: Misc. At the next stop it comes off, with a little fur.', glass),
    herd: outcome('You find the whisk. Where the whisk goes, they all go. The drawer shuts with a small, contented rattle.', clean),
    whisk: outcome('They file in by size, then by color, then, for reasons of their own, by mood. Bracken is taking notes with both claws.', flourish(15)),
    end: [line('ch4-bracken', 'You see? Everything in there belongs. It is just that none of it belongs anywhere else.')],
  }),

  scene('ch4-n-salvage-rights', 'Salvage Rights', { ...meta, alt: 'A crate on the tideline with a crab on one end and a gull on the other.',
    yarn: 'There was one crate and two claims. The heroes opened it. It was full of a third thing.' }, {
    start: [
      say('One crate, on the exact line between archive and yard. Clove has one end. Thrift has the other. Both are being very polite.'),
      line('ch4-clove', 'It has our stamp on it.'),
      line('ch4-thrift', 'It has our tide under it.'),
      line('ch4-clove', 'We would keep it safe.'),
      line('ch4-thrift', 'You would keep it shut.'),
      line('hero-b', 'How long have you both been holding it?'),
      line('hero-a', 'Would it help if we held it?'),
      say('Since breakfast, and no. They would like it settled. They would each like it settled their way.'),
      check('settle', 'heart', 2, { setback: 'split', mixed: 'badge', clean: 'open', flourish: 'spoons' }),
    ],
    split: outcome('Your fair and balanced suggestion offends them both equally. They agree on that, at once, warmly, and open the crate to spite you.', plank),
    badge: outcome('They settle. In the paperwork {b} is entered as Witness. There is a badge. The pin on it does not undo before supper.', glass),
    open: outcome('{a} asks what each of them thinks is in it. It turns out neither has looked. They look. They stop holding their ends.', clean),
    spoons: outcome('Two of everything. Cups, coats, spoons. Somebody once packed it for two. They look at it for some time, and then at each other.', flourish(15)),
    end: [line('ch4-thrift', 'We will take it in turns, then. Your week starts it, my week uses it.'),
      line('ch4-clove', 'I will need to see the week in writing.')],
  }),

  scene('ch4-n-nap-bridge', 'The Nap Bridge', { ...meta, alt: 'A rope footbridge lying on its side, rising and falling gently.',
    yarn: 'We crossed a bridge that was asleep. Everybody whispered, me included, and I was at home.' }, {
    start: [
      say('The footbridge to the Card Room has come unbound. It has lost track of being a bridge and decided it is a nap.'),
      say('It lies on its side over the drop, breathing slowly. Every so often it turns over.'),
      line('ch4-bracken', 'You cannot wake it. We tried. It only asked for five more minutes, and that was in the spring.'),
      say('So somebody has to hold it flat while somebody crosses, and then somebody has to do the same from the other side.'),
      line('fray', '(Fray ties itself to the handrail and hums, very low.)'),
      line('hero-a', 'I will hold it.'),
      line('hero-b', 'Then I will whisper. I am good at that.'),
      check('hold', 'brawn', 2, { setback: 'roll', mixed: 'pillow', clean: 'across', flourish: 'dream' }),
    ],
    roll: outcome('It rolls over with you both on it, tucks one edge in, and will not be argued with. You arrive on the far side four hours later, rested.', plank),
    pillow: outcome('Over, one at a time, on a handline. It turns in its sleep and tucks the last of your string in under itself. You let it.',
      { ...glass, flags: { 'short-string': 1 } }),
    across: outcome('{a} holds. {b} crosses. {b} holds. {a} crosses. The bridge does not even change its breathing.', clean),
    dream: outcome('Halfway over it mumbles, and straightens, and for one minute it is the best bridge in the Shoals. Then it snores.', flourish(15)),
    end: [line('ch4-bracken', 'I will put a card on it. Bridge, one. See also: do not see also until after lunch.')],
  }),

  scene('ch4-n-the-fine', 'The Fine', { ...meta, alt: 'A small crab at a big desk, buried to the eyes in arithmetic.',
    yarn: 'Bracken worked out a fine to eleven decimal places. The heroes got it down to a sandwich.' }, {
    start: [
      line('ch4-bracken', 'Halt. Please. You borrowed a pencil in the Wet Stacks. I have calculated the fine.'),
      say('The working-out covers nine pages and part of a wall.'),
      line('ch4-bracken', 'It comes to a hundred and four, point one one six two nine three zero eight eight four one. I checked it twice. I do not know what it is in.'),
      line('hero-a', 'Could it be in biscuits?'),
      say('The pencil is still in {b}\'s paw. It has been sharpened, if anything.'),
      line('ch4-bracken', 'It is my first fine. I have the stamp and everything.'),
      check('talk', 'heart', 1, { setback: 'more', mixed: 'debtor', clean: 'sandwich', flourish: 'framed' }),
    ],
    more: outcome('You explain gently, and at length, and Bracken adds it all to the bill under Conversation. The wall is full. The fine is now a mural.', plank),
    debtor: outcome('Bracken lets you off with a warning. The warning is a label: Has Pencil. {b} promises to wear it as far as the next stop, and does.', glass),
    sandwich: outcome('You ask what would make it feel settled. Bracken thinks. It is half a sandwich. You have half a sandwich.', clean),
    framed: outcome('You ask Bracken to sign it. Nobody has ever wanted one before. The fine is waived, and also framed.', flourish(15)),
    end: [line('ch4-bracken', 'Keep the pencil. It likes you. I mean, I will put on the card that it likes you.')],
  }),
];
