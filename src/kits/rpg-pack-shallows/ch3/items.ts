import type { LessonDef, PickListDef } from '@/kits/rpg-engine';
import { given, item, twin } from '../_kit';

const pair = twin('ch3-tw-copies', 'Two Copies', 'memento', 'poise',
  { id: 'ch3-carbon-copy-top', name: 'Carbon Copy, Top', art: 'letter-bright', text: 'Says what it says.' },
  { id: 'ch3-carbon-copy-under', name: 'Carbon Copy, Under', art: 'letter-faded', text: 'Says the same thing, slightly fainter.' },
  [{ k: 'startFocus', n: 1 }], 'In duplicate. You start with 1 more Focus.');
export const copies = pair.bundle;
export const cap = given('ch3-cap-of-the-updraft', 'ward', 13, 1);

export const items = [
  item('ch3-regulation-mailbag', 'Regulation Mailbag', 'garb', 'poise', 'lends-a-paw,strong-back', 'cork-vest-mustard',
    'Holds forty letters or one very good sandwich.'),
  item('ch3-polite-letter-opener', 'Polite Letter Opener', 'tool', 'power', 'early-riser,quick-hands', 'boathook-painted', 'Opens envelopes. Asks first.'),
  item('ch3-cap-of-the-updraft', 'Cap of the Updraft', 'garb', 'ward', 'quick-hands,second-wind', 'brim-hat-ink',
    'Has left three owners. Seems settled now.', 'story'),
  item('ch3-stamp-lightly-licked', 'Stamp, Lightly Licked', 'charm', 'power', 'point-taken,still-spinning', 'pin-brass', 'Still good. Mostly.'),
  item('ch3-windy-day-paperweight', 'Windy Day Paperweight', 'charm', 'ward', 'well-padded,steadying-hand', 'bell-pewter',
    'Its whole job is staying. It is very good at its job.'),
  item('ch3-bunting-offcut-scarf', 'Bunting Offcut Scarf', 'garb', 'poise', 'good-company,warm-manner', 'scarf-coral',
    'Three triangles and a knot. Festive in any wind.'),
  ...pair.items,
];
export const twins = [pair.def];

export const pickLists: PickListDef[] = [{ id: 'ch3-bunk', title: 'The spare bunk', options: [
  { id: 'yarrow-lanyard', label: 'Yarrow Lanyard', blurb: 'Will reorganize your post. You have post now.' },
  { id: 'briar-capstan', label: 'Briar Capstan', blurb: 'Sundays only. Brings a lamp.' },
  { id: 'unclaimed-parcel', label: 'The Parcel Nobody Claimed', blurb: 'Ticks faintly. Seems content.' },
] }];

export const lessons: LessonDef[] = [
  { id: 'ch3-speed-order', by: 'postmaster-hawser', trigger: 'battle-start', title: 'Order of dispatch',
    body: 'Swift, then Steady, then Slow. In each class, Tenders before Loose Ends. A mark sent Slow will not arrive for a cash-in sent Swift. Kindly plan accordingly.' },
];
