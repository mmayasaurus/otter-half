// "No random duplicates, ever": variant resolution for grants and the unowned picker (spec 4.3). Pure.
import type { ItemDef, ItemId, MemberId } from '../types';
import type { OwnedDoc, Row } from './docs';
import { hasCopy } from './visibility';
import type { MakeRng } from './random';

type Catalog = Readonly<Record<ItemId, ItemDef>>;

/**
 * Rule 4: which form a new copy for `to` takes. `raw` is raw ownership.
 * - 'base' or a variant id: grant that form;
 * - 'have-all': `to` has the base and every tint already — nothing new to give.
 */
export function resolveGrantVariant(
  def: ItemDef, raw: readonly Row<OwnedDoc>[], to: MemberId | 'raft', requested?: string,
): { variant?: string } | 'have-all' {
  if (requested) return { variant: requested };
  if (!hasCopy(raw, def.id, to, null)) return {};
  for (const v of def.variants ?? []) if (!hasCopy(raw, def.id, to, v.id)) return { variant: v.id };
  return 'have-all';
}

/** True when `who` could still receive something new of this item: the base or one of its tints. */
export function hasFreeForm(def: ItemDef, raw: readonly Row<OwnedDoc>[], who: MemberId | 'raft' | 'either'): boolean {
  if (!hasCopy(raw, def.id, who, null)) return true;
  return (def.variants ?? []).some((v) => !hasCopy(raw, def.id, who, v.id));
}

/**
 * Picks one id from `pool` that `who` does not have yet (any form); failing that, one with a tint left;
 * failing that, null. Same seed and same inventory give the same answer on both phones.
 */
export function pickUnownedFrom(
  pool: readonly ItemId[], seed: string, raw: readonly Row<OwnedDoc>[], catalog: Catalog, makeRng: MakeRng,
  who: MemberId | 'raft' | 'either' = 'either',
): ItemId | null {
  const cand = [...new Set(pool)].filter((id) => catalog[id] !== undefined).sort();
  if (cand.length === 0) return null;
  const fresh = cand.filter((id) => !hasCopy(raw, id, who));
  if (fresh.length) return makeRng(seed).pick(fresh);
  const tinted = cand.filter((id) => hasFreeForm(catalog[id] as ItemDef, raw, who));
  if (tinted.length) return makeRng(seed).pick(tinted);
  return null;
}
