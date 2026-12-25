// Example manifests for tests and the demo page (spec 6.7), plus bare and hidden ones for the edge cases.
import { normalizeFeature, type FeatureManifest } from '@/core/registry';
import { deriveFeature } from '../derive';
import type { HubFeature } from '../types';

const load = () => Promise.resolve({ default: () => null });

export const EXAMPLES: FeatureManifest[] = [
  {
    id: 'us-lists', title: 'Lists', tagline: 'Groceries, to-dos and packing, in step', icon: '📝', load,
    shelf: 'plan', models: ['shared-state', 'realtime'], minutes: [1, 10], soloPlay: 'full', offlineSolo: true,
    featurable: false, keywords: ['shopping', 'groceries', 'todo', 'checklist', 'packing'],
    quickActions: [{ id: 'add', label: 'Add to a list', icon: '➕', link: '/f/us-lists?add=1' }],
  },
  {
    id: 'us-tide-question', title: 'Tide Question', tagline: 'One sealed question a day, opened together', icon: '🌊', load,
    shelf: 'talk', models: ['async-turns'], minutes: [1, 3], soloPlay: 'prepare', offlineSolo: true, keywords: ['daily', 'ask'],
  },
  {
    id: 'pet-calm', title: 'Still Water', tagline: 'Breathing, grounding and quiet sounds', icon: '🫧', load,
    shelf: 'calm', models: ['shared-state'], minutes: [1, 10], soloPlay: 'full', offlineSolo: true, keywords: ['breathe', 'sleep'],
  },
  {
    id: 'arcade-daily-dip', title: 'The Daily Dip', tagline: 'One small challenge a day, same for both', icon: '🤿', load,
    shelf: 'arcade', models: ['async-turns', 'versus'], minutes: [2, 5], soloPlay: 'full', offlineSolo: true,
    description: 'A new little challenge every day, identical on both phones. Swim it whenever, compare splashes later.',
  },
  {
    id: 'word-fixture-ladder', title: 'Kelp Ladder', tagline: 'Climb from word to word, a letter at a time', icon: '🪜', load,
    shelf: 'word', models: ['coop', 'async-turns', 'realtime'], minutes: [3, 8], soloPlay: 'full', offlineSolo: true, tags: ['brainy'],
  },
  {
    id: 'table-fixture-four', title: 'Four in a Row', tagline: 'Drop, block and line up four', icon: '🔴', load,
    shelf: 'board', models: ['versus', 'async-turns', 'realtime', 'same-room'], minutes: [3, 10], soloPlay: 'stand-in', offlineSolo: true,
  },
  {
    id: 'party-fixture-sketch', title: 'Squiggle Relay', tagline: 'Draw it badly, guess it gladly', icon: '🖍️', load,
    shelf: 'party', models: ['realtime', 'same-room'], minutes: [5, 15], soloPlay: 'prepare', offlineSolo: false, keywords: ['drawing'],
  },
  {
    id: 'rpg-fixture-voyage', title: 'The Long Voyage', tagline: 'Two heroes, one slow-burning story', icon: '⛵', load,
    shelf: 'adventure', models: ['coop', 'async-turns'], minutes: [5, 30], soloPlay: 'prepare', offlineSolo: false,
  },
];

export const SPICY: FeatureManifest = {
  id: 'party-fixture-spicy', title: 'Lantern Dares', tagline: 'Bolder cards for a late evening', icon: '🏮', load,
  shelf: 'party', models: ['same-room'], minutes: [10, 30], soloPlay: 'prepare', offlineSolo: true, contentTier: 'spicy', featurable: false,
};
export const UNLISTED: FeatureManifest = {
  id: 'us-fixture-hidden', title: 'Raft Tides', tagline: 'A side room other rooms open', icon: '🚪', load,
  shelf: 'plan', models: ['shared-state'], minutes: [1, 5], soloPlay: 'full', offlineSolo: true, listed: false,
};
/** Only the five required fields. */
export const BARE: FeatureManifest = { id: 'table-fixture-bare', title: 'Bare Bones', tagline: 'Nothing but the basics here', icon: '🦴', load };

export function hub(m: FeatureManifest): HubFeature {
  const f = deriveFeature(normalizeFeature(m));
  if (!f) throw new Error(`${m.id} is not a hub feature`);
  return f;
}
export const FEATURES: HubFeature[] = EXAMPLES.map(hub);

/** A minimal feature with the hub fields a test cares about. */
export function make(id: string, over: Partial<FeatureManifest> = {}): HubFeature {
  return hub({
    id, title: id, tagline: 'A little something to try', icon: '🐚', load, minutes: [2, 5], soloPlay: 'full', offlineSolo: true, ...over,
  });
}
