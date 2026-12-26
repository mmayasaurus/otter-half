import type { LessonDef, PickListDef } from '@/kits/rpg-engine';
import { given, item, twin } from '../_kit';

const pair = twin('ch2-tw-tins', 'Two Tin Cans', 'memento', 'power',
  { id: 'ch2-tin-can-this-end', name: 'Tin Can, This End', art: 'jar-bright', text: 'Works best with string. Works at all with string.' },
  { id: 'ch2-tin-can-that-end', name: 'Tin Can, That End', art: 'jar-plain', text: 'Somebody is on the other end. Probably.' },
  [{ k: 'cashBonusPct', mark: 'listening', pct: 25 }], 'The string is tight. Cashing Listening is worth 25 percent more.');
export const tins = pair.bundle;
export const earplugs = given('ch2-complimentary-earplugs', 'ward', 9);

export const items = [
  item('ch2-complimentary-earplugs', 'Complimentary Earplugs', 'charm', 'ward', 'well-padded,steadying-hand', 'pin-brass',
    'First pair free. Nobody will say what the second pair is.', 'story'),
  item('ch2-firefly-jar-half-full', 'Firefly Jar, Half Full', 'tool', 'power', 'long-wick,bright-idea', 'lantern-pole-copper',
    'The fireflies consider it half full. They were asked.'),
  item('ch2-fog-damp-shawl', 'Fog-Damp Shawl', 'garb', 'ward', 'slow-to-dry,wrung-out', 'cloak-ink', 'Never fully dry. Never fully minds.'),
  item('ch2-soup-ladle-of-record', 'Soup Ladle of Record', 'tool', 'power', 'holds-the-heat,toasty', 'ladle-tarred',
    'Has served eleven thousand bowls and one argument.'),
  item('ch2-reed-whistle', 'Reed Whistle', 'charm', 'poise', 'has-their-ear,quick-hands', 'pendant-copper',
    'One note. It is the right note about a third of the time.'),
  item('ch2-second-hand-whisper', 'Second-Hand Whisper', 'memento', 'poise', 'point-taken,has-their-ear', 'letter-faded',
    'You did not hear this from us.'),
  ...pair.items,
];
export const twins = [pair.def];

export const pickLists: PickListDef[] = [{ id: 'ch2-bunk', title: 'The spare bunk', options: [
  { id: 'mallow-grommet', label: 'Mallow Grommet', blurb: 'Cooks. Asks what you thought. Wants details.' },
  { id: 'sedge-halyard', label: 'Sedge Halyard', blurb: 'Says one thing a night. Fixes the lamps.' },
  { id: 'a-gull', label: 'A Gull', blurb: 'Believes whatever you tell it. Tells everyone.' },
] }];

export const lessons: LessonDef[] = [
  { id: 'ch2-signals', by: 'dabble', trigger: 'plan-open', title: 'Signals',
    body: 'You can pin a Signal to a sealed plan. It is a hint, not a plan. In the fog you may pin two, because nobody hears anything the first time.' },
];
