// Chapter 7: what can be found at Winterline, the two doorknobs, and Barnaby's shelf.
import type { Id, ItemBaseDef, TraderDef, TwinDef } from '@/kits/rpg-engine';
import { chapterTables, half, late, trader as barnaby, twinGift } from '../_kit';

const L = 18;
export const items: ItemBaseDef[] = [
  late(L, ['sturdy-sitter', 'well-padded'], { id: 'ch7-it-mitts', name: 'Mitts, Almost a Pair', slot: 'garb', stat: 'ward', art: 'mittens-ink',
    text: 'One is a slightly different blue. You will notice now.' }),
  late(L, ['good-barbs', 'quick-hands'], { id: 'ch7-it-ice-pick', name: 'Polite Ice Pick', slot: 'tool', stat: 'power', art: 'boathook-painted',
    text: 'Taps twice before entering.' }),
  late(L, ['long-wick', 'bright-idea'], { id: 'ch7-it-wick', name: 'Wick With Ambition', slot: 'charm', stat: 'power', art: 'pendant-copper',
    text: 'Plans to see the end of the night.' }),
  late(L, ['has-their-ear', 'knot-sense'], { id: 'ch7-it-bell-rope', name: 'Bell Rope, No Bell', slot: 'tool', stat: 'power', art: 'heaving-line-dyed',
    text: 'Pull it anyway. People look up.' }),
  late(L, ['good-company', 'warm-manner'], { id: 'ch7-it-half-map', name: 'Half a Village Map', slot: 'memento', stat: 'poise', art: 'letter-faded',
    text: 'The fold runs straight through the bakery.' }),
  half(L, 'ch7-twin-knobs', 'a', { id: 'ch7-it-knob-n', name: 'North Doorknob', slot: 'charm', stat: 'ward', art: 'doorknob-brass',
    text: 'From the same door. It opened both ways.' }),
  half(L, 'ch7-twin-knobs', 'b', { id: 'ch7-it-knob-s', name: 'South Doorknob', slot: 'charm', stat: 'poise', art: 'doorknob-pewter',
    text: 'From the same door. It opened both ways.' }),
];
/** What the pictures show, for whoever cannot see them. */
export const itemLooks: Record<Id, string> = {
  'ch7-it-mitts': 'Two dark blue mittens on one string, and one of them is a bit darker.',
  'ch7-it-knob-n': 'A round brass doorknob on its plate, polished by one paw.',
  'ch7-it-knob-s': 'A round pewter doorknob on its plate, polished by another.',
};
export const twins: TwinDef[] = [{ id: 'ch7-twin-knobs', name: 'Both Sides of the Door', halves: ['ch7-it-knob-n', 'ch7-it-knob-s'],
  mods: [{ k: 'startTether', n: 1 }], line: 'The door is open. You both start with 1 more Tether.' }];

export const doorknobs = twinGift('ch7', 20, items);

export const lootTables = chapterTables('ch7');

export const trader: TraderDef = barnaby('ch7', 'a lamp-oil can', 'ch7-it-half-map', [
  'Mind the wick. That is my hallway.',
  'Barnaby Crank, warm and dry and only slightly flammable. What will it be?',
  'I trade on both floes. I have not mentioned it to either. They keep sending each other the same scarf.',
  'Half a map, half price. The other half is also half price. I do not see what is funny.',
]);
