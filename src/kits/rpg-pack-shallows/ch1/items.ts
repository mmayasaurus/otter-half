import type { LessonDef, PickListDef } from '@/kits/rpg-engine';
import { given, item, twin } from '../_kit';

const pair = twin('ch1-tw-grafts', 'Two Grafts', 'charm', 'poise',
  { id: 'ch1-graft-upper', name: 'Graft, Upper', art: 'pin-copper', text: 'Takes, when held next to its other half.' },
  { id: 'ch1-graft-lower', name: 'Graft, Lower', art: 'pin-pewter', text: 'Has roots. Lacks ambitions. See other half.' },
  [{ k: 'startTether', n: 1 }], 'It took. You start with 1 Tether.');
export const grafts = pair.bundle;
export const packet = given('ch1-seed-packet-unlabeled', 'poise', 4);

export const items = [
  item('ch1-blunt-shears', 'Blunt Shears', 'tool', 'power', 'clean-release,good-barbs', 'boathook-seaworn', 'Sharp enough. Nobody here wanted sharper.'),
  item('ch1-lamp-for-noon', 'Lamp for Noon', 'tool', 'power', 'long-wick,bright-idea', 'lantern-pole-brass', 'For places where midday needs a hand.'),
  item('ch1-wrasse-approved-trowel', 'Wrasse-Approved Trowel', 'tool', 'power', 'light-touch,patient', 'ladle-seaworn',
    'Approved is a strong word. It was looked at and not rejected.'),
  item('ch1-kelp-twine-belt', 'Kelp Twine Belt', 'garb', 'poise', 'second-wind,slow-to-dry', 'apron-kelp',
    'Holds up trousers and, at a pinch, a conversation.'),
  item('ch1-kneeler-of-long-use', 'Kneeler of Long Use', 'charm', 'ward', 'patient,shared-umbrella', 'pendant-brass',
    'Has two dents in it. They are not yours yet.'),
  item('ch1-seed-packet-unlabeled', 'Seed Packet, Unlabeled', 'memento', 'poise', 'lends-a-paw,level-head', 'letter-plain',
    'Plant it and find out. That is the label.', 'story'),
  ...pair.items,
];
export const twins = [pair.def];

export const pickLists: PickListDef[] = [{ id: 'ch1-bunk', title: 'The spare bunk', options: [
  { id: 'burdock-shackle', label: 'Burdock Shackle', blurb: 'Will prune anything that holds still. Has apologized in advance.' },
  { id: 'the-wrasse', label: 'The Wrasse', blurb: 'Needs a bowl. Will judge the bowl.' },
  { id: 'clover-thimble', label: 'Clover Thimble', blurb: 'Only for a week. Has a list.' },
] }];

export const lessons: LessonDef[] = [
  { id: 'ch1-cash-in', by: 'bosun-thistle', trigger: 'battle-start', title: 'Cash-in',
    body: 'Mark applied: one. Cashed by the other party: plus fifty in the hundred. Cashed by the same party: nil.' },
  { id: 'ch1-tether', by: 'bosun-thistle', trigger: 'round-2', title: 'Tether',
    body: 'Tether: five pips, maximum. One pip each time you cash your partner\'s mark. Stowage: shared.' },
  { id: 'ch1-splice', by: 'bosun-thistle', trigger: 'tether-3', title: 'Splice',
    body: 'Tether at three. One of you opens, one finishes, same round. Cost: three pips and both moves. Yield: considerable.' },
  { id: 'ch1-knots', by: 'dabble', trigger: 'knots-show', title: 'Loops',
    body: 'Each loop wants one mark, any mark. The portrait tells you whose loop it is. Untie them all and it loses a round. I drew a diagram. It is not to scale.' },
];
