import type { ItemBaseDef, TwinDef } from '@/kits/rpg-engine';
import { art } from '../shared/art';
import { lootTables } from '../shared/build';

const base = { minIlvl: 15, weight: 10, tags: ['ch5'] };
export const items: ItemBaseDef[] = [
  { ...base, id: 'ch5-it-tact-tongs', name: 'Tongs of Tact', slot: 'tool', stat: 'power', traits: ['tr-holds-the-heat', 'tr-light-touch'],
    art: art('gear-boathook-tarred', 'gear-boathook-plain'), text: 'For handling hot things and warm subjects.' },
  { ...base, id: 'ch5-it-breath-pipe', name: 'Second Breath Pipe', slot: 'tool', stat: 'poise', traits: ['tr-bright-idea', 'tr-second-wind'],
    art: art('gear-lantern-pole-copper', 'gear-lantern-pole-brass'), text: 'Everything it makes is a bottle. It has made its peace.' },
  { ...base, id: 'ch5-it-towel', name: 'Formerly Fluffy Towel', slot: 'garb', stat: 'ward', traits: ['tr-wrung-out', 'tr-shared-umbrella'],
    art: art('gear-scarf-oat', 'gear-scarf-coral'), text: 'Seven out of ten. It used to be a nine.' },
  { ...base, id: 'ch5-it-bathrobe', name: 'Deep Pocket Bathrobe', slot: 'garb', stat: 'poise', traits: ['tr-early-riser', 'tr-toasty'],
    art: art('gear-cloak-coral', 'gear-cloak-oat'), text: 'Contents: one biscuit, one other bathrobe.' },
  { ...base, id: 'ch5-it-pumice', name: 'Pumice of Persistence', slot: 'charm', stat: 'power', traits: ['tr-strong-back', 'tr-patient'],
    art: art('gear-pendant-pewter', 'gear-pendant-brass'), text: 'Smaller than when it started. Prouder, too.' },
  { ...base, id: 'ch5-it-warm-stone', name: 'Slightly Warm Stone', slot: 'memento', stat: 'ward', traits: ['tr-holds-the-heat', 'tr-lends-a-paw'],
    art: art('gear-pebble-bright', 'gear-pebble-plain'), text: 'Somebody was just sitting here.' },
  { ...base, id: 'ch5-it-tap-hot', name: 'Hot Tap', slot: 'memento', stat: 'power', traits: [], keep: true,
    twin: { id: 'ch5-tw-taps', half: 'a' }, art: art('gear-jar-bright', 'gear-jar-plain'), text: 'Labeled C.' },
  { ...base, id: 'ch5-it-tap-cold', name: 'Cold Tap', slot: 'memento', stat: 'ward', traits: [], keep: true,
    twin: { id: 'ch5-tw-taps', half: 'b' }, art: art('gear-jar-faded', 'gear-jar-plain'), text: 'Labeled H. Nobody has mentioned it.' },
];
export const twins: TwinDef[] = [{ id: 'ch5-tw-taps', name: 'The Taps', halves: ['ch5-it-tap-hot', 'ch5-it-tap-cold'],
  mods: [{ k: 'spliceCost', minus: 1, uses: 1 }], line: 'Mixed just right. Your first Splice costs 1 Tether less.' }];

export const tables = lootTables('ch5', 'tumbled-glass', 'spare-line');
