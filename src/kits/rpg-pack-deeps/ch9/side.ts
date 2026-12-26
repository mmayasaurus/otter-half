// Chapter 9, off the main road: the second chair, visits after the story, the camp and three odd jobs.
import type { CampDef, QuestDef, SceneDef, TendingDef } from '@/kits/rpg-engine';
import { at, by, choice, goto, halfway, is, jobs, note, opt, say, scene, set, unset } from '../_kit';

const errand = scene('the-first-mooring', 'errand'), visit = scene('the-first-mooring', 'tending');
const hale = by('hale-oarlock'), hartley = by('hartley-splice'), sorrel = by('sorrel-quay');

export const errandScenes: SceneDef[] = [
  errand('ch9-q-spare-chair', 'Half a Chair', { est: 50,
    alt: 'Half of a small wooden chair standing on two legs, leaning on a root.',
    yarn: 'Somebody will want a second chair. We each found half of one. I sat on my half. It is not a system.' },
  at('start',
    'There is one chair at the root, and it is for visitors. Hale has never been seen to use it. It would be good if there were two.',
    goto('second', set('chair')),
    'You go along the tide line, where things wash in. There is a door knob. There is a drum. Then, sticking up out of the weed, there is half a chair. It has two legs, and most of a seat, and a very hopeful look.',
    choice('half', [opt('dry', 'Set it in the sun'), opt('sit', 'Try sitting on it')], 'either')),
  at('dry', 'You stand it on a warm root, where it can dry out. It leans over to the right, a little, as though there was somebody there.', goto('leave')),
  at('sit', 'You sit on it. For a moment it is a chair. Then it is a slide. You pat it on the seat, so that it will know it was a good try.', goto('leave')),
  at('leave', 'There are peg holes all the way down the one side. The other half will be about somewhere. It is probably looking for this one.', ...halfway('chair', 'second')),
  at('second',
    say('It is. There are two of you about today, and the second half turns up by the landing, leaning over to the left.', unset('chair')),
    say('Half a chair is standing on a root, leaning over to the right. You have another half under your arm. You found it by the landing, leaning over to the left.', is('chair', 1)),
    say('The new chair has come apart again, neatly, down the middle. One half is leaning over to the right, and the other one to the left. They do not look sorry.', is('chair', 2)),
    choice('join', [opt('slow', 'One peg at a time'), opt('once', 'All at one go')], 'either')),
  at('slow', note('chair', 2), 'They go in like a row of buttons. The two halves are not the same color. One of them has been in the sun a good deal more.', goto('end')),
  at('once', note('chair', 2), 'You line it up, and lean, and it goes "clop". A crab comes out to see who is at the door.', goto('end')),
  at('end', 'You put it at the table, across from the other one. Hale looks at it for some time. "That is just where it goes," says Hale.')),
];
export const quests: QuestDef[] = [
  { id: 'ch9-q-spare-chair', chapterId: 'ch9', title: 'The Spare Chair', giver: 'hale-oarlock', requires: set('hale-word'),
    blurb: 'Somebody is going to want a second chair down there. There is half of one on the beach.',
    steps: [{ id: 'halves', text: 'Each of you finds half of a chair. The halves will keep.', by: 'each', goal: { k: 'both', act: 'ch9-q-spare-chair' } }],
    give: { xp: 30, mats: { 'ember-salt': 1 } } },
];

export const tendingScenes: SceneDef[] = [
  visit('ch9-tend-porch', 'Salt', { est: 40,
    alt: 'Two old otters at a small table with one pot of soup and two spoons.',
    yarn: 'We were asked for our opinion on the soup. I had written it down in advance. It says "yes".' },
  at('start',
    say('Somebody has laid a mat at the end of the path. You were the first ones down it, that day, and Hale has not let anyone forget it.', is('way', 1)),
    say('Somebody has laid a mat at the end of the path. There are two old pairs of boots on it, side by side, with the toes pointing in.', is('way', 2)),
    hartley('It wants salt.'),
    hale('It has had salt.'),
    hartley('It has had it mentioned.'),
    say('Hartley\'s chair is two different colors down the middle, and will not be swapped for a better one.', is('chair', 2)),
    'They have been having this conversation since breakfast. They are both enjoying it very much. Two spoons are held out to you, one from each side of the table.',
    choice('salt', [opt('more', 'It wants salt'), opt('fine', 'It is just right')])),
  at('more', '"There," says Hartley, and passes Hale the salt, and Hale puts it in, and it is a great deal better, and nobody says so.', goto('end')),
  at('fine', '"There," says Hale. Hartley waits until Hale has gone to get the bread. Then Hartley winks at you, and puts in the salt.', goto('end')),
  at('end', 'You stay until the pot is empty. Then there is another pot.')),

  visit('ch9-tend-knot', 'It Does Not Need It', { est: 35,
    alt: 'A great old knot between two roots, glowing softly, with two small stools beside it.',
    yarn: 'They checked the knot. It was fine. They checked it again. It is really just a nice place to stand.' },
  at('start',
    'You have come to have a look at the first knot. It is all right. You had known that it would be.',
    'You could undo the last turn and do it up again, all the same. It is a good knot, and you have the afternoon.',
    'You take an end each. It comes loose at once, and for a moment there is nothing holding up the sea but the two of you. It is not at all heavy.',
    choice('tie', [opt('same', 'Tie it the same'), opt('bow', 'Finish with a bow')])),
  at('same', 'Over, under, round, and through. You both pull at the same time, and neither of you had said when.', goto('end')),
  at('bow', 'It is a very small bow, on a very large knot. Next time that you come, somebody will have ironed it.', goto('end')),
  at('end', 'Fray looks it over, from one side and then from the other, and lies down on top of it in the warm.')),

  visit('ch9-tend-ferry', 'The Ten Past', { est: 40,
    alt: 'A smart blue barge at a landing, with a chalked timetable and a full bench.',
    yarn: 'I went on the new ferry. It left at ten past. I have never seen anything be so exactly ten past.' },
  at('start',
    'The barge comes in at ten past. There is a timetable, in white chalk, with a ruled edge.',
    sorrel('Mind the step. Tickets, please. Yes, that is a leaflet. Turn it over.'),
    'You find a place on the bench. There is an old sea lion at the end of it, with a flask and a cushion, who has not got off at any of the stops.',
    'Sorrel does not introduce you. But Sorrel tucks in the end of the cushion, going by, without looking.',
    choice('ride', [opt('wave', 'Wave to them'), opt('round', 'Go round again')])),
  at('wave', 'The old sea lion raises the flask to you. "Retired," says the old sea lion, very happily. "I only come for the knots."', goto('end')),
  at('round', 'You go right round. At every stop Sorrel ties up, and there is a small cough from the bench, and Sorrel does it again, better.', goto('end')),
  at('end', sorrel('We are now at the landing. It is ten past. Naturally.'))),
];
export const tending: TendingDef[] = tendingScenes.map((s) => ({ id: s.id, chapterId: 'ch9', sceneId: s.id, weight: 10 }));

export const camp: CampDef = { id: 'ch9-camp', regionId: 'the-first-mooring', banterSetId: 'ch9-banter',
  promptIds: ['ch9-k-ninety', 'ch9-k-again', 'ch9-k-picked-up'], vignettes: [
    { id: 'ch9-camp-1', text: 'The oldest rope in the sea makes a good backrest.' },
    { id: 'ch9-camp-2', text: 'There is a ring of stones here already, and two flat ones for sitting on. They are the right distance apart for talking.' },
    { id: 'ch9-camp-3', text: 'You can hear all of the islands from here, very faintly, getting ready for bed. Somebody cannot find the cat.' },
    { id: 'ch9-camp-4', text: 'Fray has gone to sleep with one end on each of you. You will have to have the kettle passed over.' },
  ] };

export const oddJobs = jobs('ch9', 9, [
  ['one-end-each', 'One End Each', 'One Splice from each of you. You know how this goes by now.', { k: 'splice' }, 1, 'pair'],
  ['bring-soup', 'Bring Soup', 'Stop at two Kettles. It is only polite to bring something.', { k: 'kettle' }, 2],
  ['tidy-the-path', 'Keep the Path Tidy', 'Untie three Knots. Leave the white stones where they are.', { k: 'untie' }, 3],
]);
