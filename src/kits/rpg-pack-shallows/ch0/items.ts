import type { LessonDef, PickListDef } from '@/kits/rpg-engine';
import { given, item, twin } from '../_kit';

const pair = twin('ch0-tw-rungs', 'Two Rungs', 'charm', 'ward',
  { id: 'ch0-top-rung', name: 'Top Rung', art: 'pendant-copper', text: 'Off a ladder that came home. Still thinks it is the tall one.' },
  { id: 'ch0-bottom-rung', name: 'Bottom Rung', art: 'pendant-pewter', text: 'Off the same ladder. Did most of the standing.' },
  [{ k: 'onGuard', effects: [{ op: 'cover', power: 30, turns: 1, to: 'partner' }], to: 'partner' }],
  'One rung each. When you Guard, your partner gets cover 30.');

export const items = [
  item('ch0-standard-issue-coil', 'Standard Issue Coil', 'tool', 'power', 'good-barbs,knot-sense', 'heaving-line-hemp',
    'Issued to every Tender. Returned by few.'),
  item('ch0-borrowed-boathook', 'Borrowed Boathook', 'tool', 'power', 'strong-back,early-riser', 'boathook-plain',
    'Property of B. Cleat. The label says which Tuesday.'),
  item('ch0-harbor-grey-slicker', 'Harbor-Grey Slicker', 'garb', 'ward', 'well-padded,shared-umbrella', 'slicker-ink',
    'Waterproof on the outside. Honest about the inside.'),
  item('ch0-biscuit-tin-empty', 'Biscuit Tin, Empty', 'memento', 'poise', 'sturdy-sitter,warm-manner', 'jar-faded',
    'Rattles encouragingly.', 'story'),
  ...pair.items,
];
export const twins = [pair.def];
export const rungs = {
  pair: pair.bundle,
  boathook: given('ch0-borrowed-boathook', 'power', 1),
  tin: given('ch0-biscuit-tin-empty', 'poise', 1),
};

export const pickLists: PickListDef[] = [{ id: 'ch0-bunk', title: 'The spare bunk', options: [
  { id: 'bramble-cleat', label: 'Bramble Cleat', blurb: 'Brings eleven hooks. Counts yours.' },
  { id: 'fennel-bowline', label: 'Fennel Bowline', blurb: 'Will repaint the bunk. Both coats. Eventually.' },
  { id: 'odd-sock', label: 'An Odd Sock, settled', blurb: 'Small. Quiet. Looking for somebody.' },
] }];

export const lessons: LessonDef[] = [
  { id: 'ch0-basic', by: 'marigold-bilge', trigger: 'battle-start', title: 'Pick a move',
    body: 'Your basic move costs nothing. Skills cost Focus. You get one Focus a round. Do not hoard it. Do not waste it.' },
  { id: 'ch0-sealed-plans', by: 'marigold-bilge', trigger: 'plan-open', title: 'Seal it',
    body: 'Seal your plan. Your partner seals theirs. Then both open at once. That is most of the job.' },
  { id: 'ch0-marks', by: 'marigold-bilge', trigger: 'round-2', title: 'Leave a mark',
    body: 'Some moves leave a mark: Soaked, Snagged, Lit and so on. A mark does nothing yet. It is a favor left for your partner.' },
  { id: 'ch0-guard', by: 'marigold-bilge', trigger: 'wind-up', title: 'It is winding up',
    body: 'Guard halves what lands and gives you a Focus. Nobody ever regretted a Guard.' },
  { id: 'ch0-rally', by: 'marigold-bilge', trigger: 'frazzle', title: 'Sit down a minute',
    body: 'Your partner is Frazzled and sitting down with a biscuit. Rally is Swift, costs one Focus and gets them up again. Where the biscuit came from is not your concern.' },
  { id: 'ch0-fray-holds', by: 'fray', trigger: 'solo', title: 'Fray has the other end',
    body: 'Fray is holding your partner\'s end, by the Standing Orders your partner wrote. It is doing its best. Its best is quite good.' },
];
