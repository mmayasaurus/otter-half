// Chapter 8: what can be found in Belowdecks, the two labels, and the thing each hero dropped on the first day.
import type { CallingId, Id, ItemBaseDef, StatId, TraderDef, TwinDef } from '@/kits/rpg-engine';
import { chapterTables, half, late, table, trader as barnaby, twinGift } from '../_kit';

const L = 20;
/** One Calling each, so the one roll of `ch8-loot-found` hands every hero their own. The text is the docket line. */
const found = (calling: CallingId, slug: string, name: string, stat: StatId, trait: Id, art: Id, text: string): ItemBaseDef => ({
  id: `ch8-it-found-${slug}`, name, text, slot: 'memento', stat, minIlvl: L, weight: 10, callings: [calling], tags: ['ch8-found'], traits: [`tr-${trait}`], keep: true, art: `gear-${art}`,
});
export const items: ItemBaseDef[] = [
  late(L, ['long-wick', 'bright-idea'], { id: 'ch8-it-lure', name: 'Borrowed Lamp Lure', slot: 'charm', stat: 'power', art: 'pendant-brass',
    text: 'On loan until you no longer need it, or Tuesday.' }),
  late(L, ['well-padded', 'patient'], { id: 'ch8-it-diving-boots', name: 'Boots of Going Down', slot: 'garb', stat: 'poise', art: 'boots-ink',
    text: 'Excellent in one direction.' }),
  late(L, ['point-taken', 'level-head'], { id: 'ch8-it-label-maker', name: 'Decisive Label Maker', slot: 'tool', stat: 'power', art: 'block-hook-painted',
    text: 'Labeled itself first, to set the tone.' }),
  late(L, ['shared-umbrella', 'second-wind'], { id: 'ch8-it-umbrella', name: 'Umbrella, Indoors', slot: 'memento', stat: 'ward', art: 'umbrella-faded',
    text: 'The bad luck was somebody else.' }),
  half(L, 'ch8-twin-labels', 'a', { id: 'ch8-it-lost', name: 'Label Reading Lost', slot: 'memento', stat: 'power', art: 'ticket-plain',
    text: 'One of them is right. Together they are both right.' }),
  half(L, 'ch8-twin-labels', 'b', { id: 'ch8-it-found', name: 'Label Reading Found', slot: 'memento', stat: 'ward', art: 'ticket-bright',
    text: 'One of them is right. Together they are both right.' }),
  found('breakwater', 'whistle', 'Whistle From the First Day', 'ward', 'steadying-hand', 'whistle-plain', 'Dropped while standing in front of somebody.'),
  found('whipcord', 'rope', 'Practice Rope, Chewed', 'power', 'good-barbs', 'rope-end-faded', 'Dropped mid-flourish. The flourish was good.'),
  found('weatherhand', 'cloud', 'Pocket Cloud, Folded', 'ward', 'slow-to-dry', 'jar-plain', 'Handed in damp. Still damp.'),
  found('kelpwright', 'tin', 'Tin of Something Brown', 'poise', 'holds-the-heat', 'jar-faded', 'Contents unknown. Smells of effort.'),
  found('lightkeeper', 'matchbox', 'Matchbox, One Left', 'power', 'long-wick', 'matchbox-faded', 'You were sure you had used the last one.'),
  found('rigger', 'screw', 'The Important Screw', 'power', 'knot-sense', 'screw-bright', 'So that is what was rattling.'),
];
/** What the pictures show, for whoever cannot see them. */
export const itemLooks: Record<Id, string> = {
  'ch8-it-diving-boots': 'A pair of tall dark blue boots with very thick soles.',
  'ch8-it-umbrella': 'A pale umbrella, standing open where there is no rain at all.',
  'ch8-it-found-whistle': 'A round whistle on a small loop, a little scuffed.',
  'ch8-it-found-rope': 'A short piece of old rope with one chewed end.',
  'ch8-it-found-matchbox': 'A small matchbox, open, with a single match.',
  'ch8-it-found-screw': 'One short screw with a wide head.',
};
export const twins: TwinDef[] = [{ id: 'ch8-twin-labels', name: 'Lost and Found', halves: ['ch8-it-lost', 'ch8-it-found'],
  mods: [{ k: 'markTurns', mark: 'listening', plus: 1 }], line: 'Listening lasts 1 round longer, whoever leaves it.' }];
export const labels = twinGift('ch8', 22, items);

export const lootTables = [...chapterTables('ch8'),
  table('ch8-loot-found', 1, { weight: 100, drop: { k: 'item', tag: 'ch8-found', rarityFloor: 1 } })];

export const trader: TraderDef = barnaby('ch8', 'a pigeonhole', 'ch8-it-umbrella', [
  'I was handed in. I have decided to make the best of it.',
  'Everything here is lost property except the prices, which I found myself.',
  'They have put a label on me. "Crab, talkative." I have asked them to add "and handsome".',
  'It is a bit snug, but the light is lovely, and somebody comes round and dusts me on Fridays.',
]);
