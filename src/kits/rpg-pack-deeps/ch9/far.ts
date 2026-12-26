// Far Lines: six fair conditions and six foul ones, and what an untangling on a Far Line pays on top. Drawn and granted by `rpg-quests`.
import type { ConditionDef, HeroPerks } from '@/kits/rpg-engine';
import { deeps, mat, table, twinDrop } from '../_kit';

type Data = Pick<ConditionDef, 'perks' | 'foePct' | 'weather'>;
const far = (slug: string, name: string, desc: string, data: Data): ConditionDef => ({ id: `ch9-far-${slug}`, name, desc, kind: 'far-line', ...data });
const fair = (slug: string, name: string, desc: string, perks: HeroPerks) => far(slug, name, desc, { perks });

export const conditions: ConditionDef[] = [
  fair('following-wind', 'Following Wind', 'You both start every untangling with 1 extra Focus.', { startFocus: 1 }),
  fair('clear-night', 'Clear Night', 'Every mark you leave lasts 1 round longer.', { markTurns: { soaked: 1, warmed: 1, snagged: 1, dizzy: 1, listening: 1, lit: 1 } }),
  far('slack-tide', 'Slack Tide', 'Loose Ends rattle you 15 percent less.', { foePct: { power: -15 } }),
  fair('high-spirits', 'High Spirits', 'Your first hit of every untangling lands 25 percent harder.', { firstHitPct: 25 }),
  fair('warm-current', 'Warm Current', 'You both start with a little cover, and Poise comes back 15 percent faster.', { startCoverPct: 10, steadyPct: 15 }),
  fair('kelp-bloom', 'Kelp Bloom', 'Cashing in a mark is worth 20 percent more.', { cashBonusPct: 20 }),
  far('head-wind', 'Head Wind', 'Gusts all the way: Swift skills go at a Steady pace.', { weather: 'gusts' }),
  far('steady-drizzle', 'Steady Drizzle', 'Drizzle all the way. Loose Ends are 10 percent more tangled.', { weather: 'drizzle', foePct: { tangle: 10 } }),
  far('hard-frost', 'Hard Frost', 'Chill all the way: Poise comes back more slowly, Warmed lasts longer.', { weather: 'chill' }),
  far('heavy-weather', 'Heavy Weather', 'Downpour all the way. Everything ends up Soaked, you included.', { weather: 'downpour' }),
  far('spring-tide', 'Spring Tide', 'Loose Ends rattle you 10 percent more and are 10 percent more tangled.', { foePct: { tangle: 10, power: 10 } }),
  far('cross-swell', 'Cross Swell', 'Loose Ends are 20 percent more tangled.', { foePct: { tangle: 20 } }),
];

const nothing = (weight: number) => ({ weight, drop: { k: 'nothing' as const } });
export const farTables = [
  table('ch9-loot-far-fair', 1, nothing(40), mat(25, 'tumbled-glass', 1, 2), mat(25, 'weathered-plank', 1), deeps(10)),
  table('ch9-loot-far-foul', 1, nothing(20), mat(30, 'tumbled-glass', 2, 3), mat(30, 'weathered-plank', 1, 2), deeps(20)),
  table('ch9-loot-far-finale-fair', 2, deeps(45), mat(35, 'ember-salt', 1), twinDrop(10), mat(10, 'tumbled-glass', 3)),
  table('ch9-loot-far-finale-foul', 2, deeps(45), mat(40, 'ember-salt', 1, 2), twinDrop(15)),
];
