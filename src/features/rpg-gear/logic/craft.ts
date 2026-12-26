// Making and mending with one key.
import { rollItem } from '@/kits/rpg-engine';
import type { ContentIndex, ItemSeed, MemberId } from '@/kits/rpg-engine';
import { SLOTS } from './adapt';
import type { Counts, RecipeView } from './adapt';

/** How much of each is still to find. Empty: everything is here. */
export function shortBy(cost: Counts, stock: Counts): Counts {
  const out: Counts = {};
  for (const [id, need] of Object.entries(cost)) if ((stock[id] ?? 0) < need) out[id] = need - (stock[id] ?? 0);
  return out;
}
export const affordable = (cost: Counts, stock: Counts): boolean => Object.keys(shortBy(cost, stock)).length === 0;

/** Written down already? `flags` holds every chapter's flags. */
export const isKnown = (r: Pick<RecipeView, 'flag'>, flags: Readonly<Record<string, number>>): boolean => !r.flag || (flags[r.flag] ?? 0) > 0;
export const isReady = (r: RecipeView, o: { flags: Readonly<Record<string, number>>; stock: Counts; workbench: number }): boolean =>
  isKnown(r, o.flags) && affordable(r.cost, o.stock) && o.workbench >= r.stationLevel;

export type RecipeRow = { recipe: RecipeView; known: boolean; ready: boolean };
/** What I can make now, then by slot, then by name; unwritten pages last. */
export function recipeRows(recipes: RecipeView[], o: { flags: Readonly<Record<string, number>>; stock: Counts; workbench: number }): RecipeRow[] {
  return recipes.map((recipe) => ({ recipe, known: isKnown(recipe, o.flags), ready: isReady(recipe, o) })).sort((a, b) =>
    Number(b.known) - Number(a.known) || Number(b.ready) - Number(a.ready) ||
    SLOTS.indexOf(a.recipe.slot) - SLOTS.indexOf(b.recipe.slot) || a.recipe.name.localeCompare(b.recipe.name));
}

/** The same key always makes the same thing, so a second try after a lost answer cannot re-roll it. */
export function craftSeed(r: Pick<RecipeView, 'baseId' | 'rarity'>, o: { level: number; seed: string; key: string; me: MemberId; c: ContentIndex }): ItemSeed {
  return { ...rollItem(r.baseId, r.rarity, o.level, o.seed, `craft.${o.key}`, o.c), craftedBy: [o.me] };
}
