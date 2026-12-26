// Lost and Settled: eight shelves of four slots, and what has been learned (spec 4.8).
import type { Behavior, ContentIndex, FamilyDef, Id, LooseEndDef } from '@/kits/rpg-engine';

export interface CodexLike { firstAt: number; count: number }
export interface Found { def: LooseEndDef; firstAt: number; count: number }
export interface Slot {
  tier: 1 | 2 | 3 | 4;
  /** Undefined: not met. The core's own creature if it was met, else the first cousin. */
  face?: LooseEndDef;
  firstAt: number; count: number;
  /** Everyone met in this slot but the face. */
  cousins: Found[];
}
export interface Shelf { family: FamilyDef; behavior: Behavior; slots: Slot[]; met: boolean; /** 0 nothing, 1 the habit, 2 the answer too. */ learned: 0 | 1 | 2 }
export interface Cabinet { shelves: Shelf[]; unknown: { id: Id; firstAt: number; count: number }[] }

const TIERS = [1, 2, 3, 4] as const;

/** The definitions decide the place, never the id: packs have ids of their own. */
export function cabinet(c: ContentIndex, codex: Readonly<Record<Id, CodexLike>>): Cabinet {
  const defs = c.all('looseEnd') as LooseEndDef[];
  const known = new Set(defs.map((d) => d.id));
  const own = (id: Id): CodexLike | undefined => (Object.hasOwn(codex, id) ? codex[id] : undefined);
  const shelves = (c.all('family') as FamilyDef[]).map((family): Shelf => {
    const slots = TIERS.map((tier): Slot => {
      // the core is indexed before any chapter, so its creature comes first
      const found = defs.filter((d) => d.family === family.id && d.tier === tier)
        .flatMap((def): Found[] => { const got = own(def.id); return got ? [{ def, firstAt: got.firstAt, count: got.count }] : []; });
      return {
        tier, firstAt: found.length ? Math.min(...found.map((f) => f.firstAt)) : 0, count: found.reduce((n, f) => n + f.count, 0),
        cousins: found.slice(1), ...(found[0] ? { face: found[0].def } : {}),
      };
    });
    const all = defs.filter((d) => d.family === family.id).flatMap((d) => own(d.id) ?? []);
    const learned = all.length === 0 ? 0 : all.length >= 2 || all.some((g) => g.count >= 3) ? 2 : 1;
    return { family, behavior: family.behavior, slots, met: all.length > 0, learned };
  });
  const unknown = Object.entries(codex).filter(([id]) => !known.has(id)).map(([id, g]) => ({ id, firstAt: g.firstAt, count: g.count }))
    .sort((x, y) => x.firstAt - y.firstAt || (x.id < y.id ? -1 : 1));
  return { shelves, unknown };
}
