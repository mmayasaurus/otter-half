// How many facts each file holds. Kept apart so the deck knows its size without loading a single fact.
import type { FactCategory } from '../logic/types';

export const FACT_COUNTS: Record<FactCategory, number> = { animals: 50, words: 30, land: 25, water: 20, plants: 20, names: 20, sky: 15, body: 10, food: 10 };
export const CATEGORY_COUNT = 60;
