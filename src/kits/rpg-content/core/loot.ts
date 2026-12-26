import type { DropSpec, Id, LootTableDef, Rarity } from '@/kits/rpg-engine';
import type { FamilyId } from '../ids';

type Entry = LootTableDef['entries'][number];
const mat = (weight: number, id: Id, min = 1, max = min): Entry => ({ weight, drop: { k: 'material', id, min, max } });
const drop = (weight: number, d: DropSpec): Entry => ({ weight, drop: d });
const nothing = (weight: number): Entry => drop(weight, { k: 'nothing' });
const item = (weight: number, rarityFloor?: Rarity): Entry => drop(weight, { k: 'item', ...(rarityFloor ? { rarityFloor } : {}) });
const table = (weight: number, id: Id): Entry => drop(weight, { k: 'table', id: `loot-${id}` });
const t = (id: string, rolls: number, entries: Entry[]): LootTableDef => ({ id: `loot-${id}`, rolls, entries });

/** The five plants that errands bring home, evenly. */
const plants = (each: number): Entry[] => ['kelp-frond', 'sea-fennel', 'salt-plum', 'reed-sugar', 'kettle-moss'].map((id) => mat(each, id));

/** Two tables a family. Both offer what the family turns into; the high one also has the sturdier materials. */
const family = (id: FamilyId, keep: Id, keepMax: number, second: Id, sturdy: Id): LootTableDef[] => [
  t(`${id}-low`, 1, [mat(55, keep, 1, keepMax), mat(25, second), nothing(20)]),
  t(`${id}-high`, 2, [mat(50, keep, 1, keepMax), mat(30, second, 1, 2), mat(20, sturdy)]),
];

export const lootTables: LootTableDef[] = [
  ...family('ravels', 'spare-line', 2, 'tumbled-glass', 'weathered-plank'),
  ...family('left-behinds', 'claim-ticket', 1, 'tumbled-glass', 'tumbled-glass'),
  ...family('murmurs', 'true-word', 1, 'spare-line', 'tumbled-glass'),
  ...family('squalls', 'fair-weather-token', 1, 'spare-line', 'weathered-plank'),
  ...family('clingers', 'sturdy-patch', 1, 'spare-line', 'weathered-plank'),
  ...family('dawdles', 'now-stamp', 1, 'spare-line', 'tumbled-glass'),
  ...family('reruns', 'fresh-idea', 1, 'spare-line', 'tumbled-glass'),
  ...family('tin-things', 'spare-part', 1, 'spare-line', 'weathered-plank'),
  t('untangle', 1, [item(25), nothing(75)]),
  t('knotty', 1, [item(70, 1), table(6, 'twin'), table(24, 'mats-fine')]),
  t('cache', 2, [item(40), table(60, 'mats-mixed')]),
  // Every roll of a table draws from the same list, so the salt shares three rolls with the prizes.
  t('snarl', 3, [item(45, 2), table(15, 'twin'), mat(40, 'ember-salt', 1, 2)]),
  t('twin', 1, [drop(1, { k: 'twin' })]),
  t('mats-mixed', 1, [mat(50, 'spare-line', 2, 3), mat(30, 'tumbled-glass', 1, 2), mat(20, 'weathered-plank')]),
  t('mats-fine', 1, [mat(40, 'tumbled-glass', 2, 3), mat(45, 'weathered-plank', 1, 2), mat(15, 'ember-salt')]),
  t('errand-2h', 1, [nothing(55), mat(25, 'spare-line'), mat(5, 'weathered-plank'), ...plants(3)]),
  t('errand-4h', 1, [nothing(55), mat(12, 'spare-line'), mat(5, 'tumbled-glass'), mat(13, 'weathered-plank'), ...plants(3)]),
  t('errand-8h', 1, [nothing(55), mat(12, 'spare-line'), mat(7, 'tumbled-glass'), mat(8, 'weathered-plank'), mat(3, 'ember-salt'), ...plants(3)]),
  t('odd-job', 1, [mat(45, 'spare-line', 1, 2), mat(25, 'tumbled-glass', 1, 2), ...plants(6)]),
  t('sandbar', 1, [mat(35, 'tumbled-glass', 2, 4), mat(35, 'weathered-plank', 1, 3), mat(30, 'ember-salt')]),
];
