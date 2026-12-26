// Catalog lookups that do not throw, for games core does not know (tests, the gallery).
import { TABLE_CATALOG, availableModes } from '@/kits/table-core-kit';
import type { CatalogEntry, TableMode } from '@/kits/table-core-kit';
import type { AnyTableDef } from './types';

export const entryOf = (id: string): CatalogEntry | undefined => TABLE_CATALOG.find((e) => e.id === id);
export const titleOf = (def: Pick<AnyTableDef, 'game' | 'title'>): string => entryOf(def.game.id)?.title ?? def.title ?? 'Table game';
export const modesOf = (id: string): TableMode[] => (entryOf(id) ? availableModes(id) : ['partner', 'solo']);
