import type { ItemBaseDef, TwinDef } from '@/kits/rpg-engine';
import { art } from '../shared/art';
import { lootTables } from '../shared/build';

const base = { minIlvl: 14, weight: 10, tags: ['ch4'] };
export const items: ItemBaseDef[] = [
  { ...base, id: 'ch4-it-date-stamp', name: 'Fast Date Stamp', slot: 'tool', stat: 'power', traits: ['tr-quick-hands', 'tr-good-barbs'],
    art: art('gear-block-hook-painted', 'gear-block-hook-plain'), text: 'Stamps today\'s date. It is very sure about today.' },
  { ...base, id: 'ch4-it-letter-opener', name: 'Borrowed Letter Opener', slot: 'tool', stat: 'power', traits: ['tr-early-riser', 'tr-clean-release'],
    art: art('gear-boathook-seaworn', 'gear-boathook-plain'), text: 'Due back. The slip does not say when.' },
  { ...base, id: 'ch4-it-tab-cardigan', name: 'Cardigan with Tabs', slot: 'garb', stat: 'ward', traits: ['tr-well-padded', 'tr-level-head'],
    art: art('gear-gansey-mustard', 'gear-gansey-oat'), text: 'Alphabetized by pocket.' },
  { ...base, id: 'ch4-it-dust-jacket', name: 'Dust Jacket', slot: 'garb', stat: 'poise', traits: ['tr-slow-to-dry', 'tr-second-wind'],
    art: art('gear-slicker-oat', 'gear-slicker-ink'), text: 'Mostly jacket. Some dust.' },
  { ...base, id: 'ch4-it-bookmark', name: 'Traveled Bookmark', slot: 'charm', stat: 'poise', traits: ['tr-patient', 'tr-knot-sense'],
    art: art('gear-pendant-copper', 'gear-pendant-brass'), text: 'Has been further into most books than you have.' },
  { ...base, id: 'ch4-it-library-card', name: 'Expired Library Card', slot: 'memento', stat: 'ward', traits: ['tr-has-their-ear', 'tr-warm-manner'],
    art: art('gear-ticket-faded', 'gear-ticket-plain'),
    text: 'Expired during a previous administration. Still gets you in. Nobody has the heart.' },
  { ...base, id: 'ch4-it-bookend-left', name: 'Left Bookend', slot: 'charm', stat: 'ward', traits: [], keep: true,
    twin: { id: 'ch4-tw-bookends', half: 'a' }, art: art('gear-pin-brass', 'gear-pin-pewter'), text: 'Leans right.' },
  { ...base, id: 'ch4-it-bookend-right', name: 'Right Bookend', slot: 'charm', stat: 'power', traits: [], keep: true,
    twin: { id: 'ch4-tw-bookends', half: 'b' }, art: art('gear-pin-copper', 'gear-pin-pewter'), text: 'Leans left. It works out.' },
];
export const twins: TwinDef[] = [{ id: 'ch4-tw-bookends', name: 'The Bookends', halves: ['ch4-it-bookend-left', 'ch4-it-bookend-right'],
  mods: [{ k: 'startTether', n: 1 }], line: 'Both ends held up. You start with 1 Tether.' }];

export const tables = lootTables('ch4', 'weathered-plank', 'tumbled-glass');
