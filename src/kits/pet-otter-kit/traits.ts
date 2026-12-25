// Traits: five 0..100 integers, the nudge rules, and the 25 duo titles. Pure.
import { fnv1a32, mulberry32 } from './bib';
import { DUO_TITLES, TRAIT_TEXT } from './content';
import type { DuoTitle, MemberId, TraitId, Traits } from './types';

/** Fixed order: pluck, wonder, tenderness, mischief, stillness. Ties everywhere resolve by this order. */
export const TRAITS: { id: TraitId; name: string; blurb: string }[] = (
  ['pluck', 'wonder', 'tenderness', 'mischief', 'stillness'] as const
).map((id) => ({ id, name: TRAIT_TEXT[id].name, blurb: TRAIT_TEXT[id].blurb }));

export const TRAIT_IDS: readonly TraitId[] = TRAITS.map((t) => t.id);
export const isTrait = (v: unknown): v is TraitId => typeof v === 'string' && (TRAIT_IDS as readonly string[]).includes(v);

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const int = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0);

/** A new otter: each trait is 50 + j, j in -3..3 from the member id; the creator's leaning gets +10. */
export function initialTraits(memberId: MemberId, leaning?: TraitId): Traits {
  const out = {} as Traits;
  for (const id of TRAIT_IDS) {
    const j = Math.floor(mulberry32(fnv1a32(`${memberId}:${id}`))() * 7) - 3;
    out[id] = 50 + j + (leaning === id ? 10 : 0);
  }
  return out;
}

/** Any stored value coerced to five integers in 0..100 (missing or broken values become 50). */
export function cleanTraits(raw: unknown, fallback?: Traits): Traits {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = {} as Traits;
  for (const id of TRAIT_IDS) {
    const v = src[id];
    out[id] = typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), 0, 100) : (fallback?.[id] ?? 50);
  }
  return out;
}

/** Highest value; ties go to the earlier trait in TRAITS. */
export function topTrait(t: Traits): TraitId {
  let best: TraitId = 'pluck';
  for (const id of TRAIT_IDS) if ((t[id] ?? 0) > (t[best] ?? 0)) best = id;
  return best;
}

/**
 * The pure core of nudgeTraits (spec 4.7), in this order: round and clamp each delta to -3..3 (0..2 from a
 * partner), trim the whole nudge to a total of 6, apply the daily cap of 6 either way per trait, clamp to 0..100.
 */
export function applyNudge(
  t: Traits,
  delta: Partial<Traits>,
  movedToday: Partial<Traits> = {},
  opts: { fromPartner?: boolean } = {},
): { traits: Traits; applied: Partial<Traits>; movedToday: Partial<Traits> } {
  const [lo, hi] = opts.fromPartner ? [0, 2] : [-3, 3];
  const d = {} as Traits;
  for (const id of TRAIT_IDS) d[id] = clamp(int(delta[id]), lo, hi);

  const total = (): number => TRAIT_IDS.reduce((sum, id) => sum + Math.abs(d[id]), 0);
  while (total() > 6) {
    let pick: TraitId = 'pluck';
    for (const id of TRAIT_IDS) if (Math.abs(d[id]) >= Math.abs(d[pick])) pick = id; // ties: the latest in order
    d[pick] -= Math.sign(d[pick]);
  }

  const traits = {} as Traits;
  const applied: Partial<Traits> = {};
  const moved: Partial<Traits> = {};
  for (const id of TRAIT_IDS) {
    const before = clamp(int(t[id] ?? 50), 0, 100);
    const already = clamp(int(movedToday[id]), -6, 6);
    const capped = clamp(d[id], -6 - already, 6 - already);
    const after = clamp(before + capped, 0, 100);
    traits[id] = after;
    const diff = after - before;
    if (diff !== 0) applied[id] = diff;
    if (already + diff !== 0) moved[id] = already + diff;
  }
  return { traits, applied, movedToday: moved };
}

/**
 * The pair's title. Symmetric in a and b. Same top trait: `twin-<trait>`. Otherwise the lead is the top trait
 * whose owner has the higher value in it (equal values: the trait earlier in TRAITS leads): `<lead>-over-<other>`.
 */
export function duoTitle(a: Traits, b: Traits): DuoTitle {
  const ta = topTrait(a);
  const tb = topTrait(b);
  let id: string;
  if (ta === tb) id = `twin-${ta}`;
  else {
    const va = a[ta] ?? 0;
    const vb = b[tb] ?? 0;
    const aLeads = va !== vb ? va > vb : TRAIT_IDS.indexOf(ta) < TRAIT_IDS.indexOf(tb);
    id = aLeads ? `${ta}-over-${tb}` : `${tb}-over-${ta}`;
  }
  const text = DUO_TITLES[id]!;
  return { id, title: text.title, blurb: text.blurb };
}
