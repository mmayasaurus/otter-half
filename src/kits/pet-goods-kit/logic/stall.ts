// The daily stall (spec 4.10). Pure: same inputs, same eight slots, on both phones.
import type { ItemDef, ItemId, LocalDay, OwnershipIndex, Price, Saturation, StallSlot } from '../types';
import type { OwnedDoc, Row } from './docs';
import { dayNumber } from './ids';
import type { MakeRng, SeededRng } from './random';
import { isLive, isOwnedDoc } from './visibility';

export function forSaleInStall(def: ItemDef): boolean {
  return typeof def.price?.shells === 'number' && def.sources.includes('market') && !def.duo;
}

const byId = <T extends { id: string }>(a: T, b: T): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export interface StallPools { W: ItemDef[]; D: ItemDef[]; all: ItemDef[] }

export function stallPools(items: Iterable<ItemDef>): StallPools {
  const W: ItemDef[] = [];
  const D: ItemDef[] = [];
  for (const def of items) {
    if (!forSaleInStall(def)) continue;
    if (def.kind === 'wearable') W.push(def);
    else if (def.kind === 'decor' || def.kind === 'blanket') D.push(def);
  }
  W.sort(byId);
  D.sort(byId);
  return { W, D, all: [...W, ...D].sort(byId) };
}

export const weightOf = (sat: Saturation): number => (sat === 0 ? 8 : sat === 1 ? 4 : 1);

/** Weighted random order without replacement: walk in id order, key ln(u) / weight, biggest key first. */
export function weightedOrder<T extends { id: string }>(pool: readonly T[], r: SeededRng, weight: (entry: T) => number): T[] {
  const keyed = [...pool].sort(byId).map((entry) => {
    const u = Math.max(r.next(), 1e-12);
    return { entry, k: Math.log(u) / Math.max(weight(entry), 1e-9) };
  });
  keyed.sort((a, b) => b.k - a.k || byId(a.entry, b.entry));
  return keyed.map((x) => x.entry);
}

/** The fixed order in which everything comes round again for one Raft. */
export function roundOrder(pools: StallPools, raftSeed: string, makeRng: MakeRng): ItemDef[] {
  return makeRng(`${raftSeed}|round`).shuffle(pools.all);
}

const groupOf = (def: ItemDef): string =>
  def.kind === 'wearable' ? `slot:${def.wearable?.slot ?? '?'}` : def.kind === 'blanket' ? 'blanket' : `zone:${def.decor?.zone ?? '?'}`;

/** Three passes: distinct group and one rare at most; then any group; then anything. */
function takeTrio(order: readonly ItemDef[], taken: ReadonlySet<ItemId>, want: number): ItemDef[] {
  const out: ItemDef[] = [];
  const has = (d: ItemDef): boolean => taken.has(d.id) || out.includes(d);
  const rares = (): number => out.filter((d) => d.rarity === 'rare').length;
  for (const pass of [1, 2, 3]) {
    for (const def of order) {
      if (out.length >= want) return out;
      if (has(def)) continue;
      if (pass <= 2 && def.rarity === 'rare' && rares() >= 1) continue;
      if (pass === 1 && out.some((d) => groupOf(d) === groupOf(def))) continue;
      out.push(def);
    }
  }
  return out;
}

export function computeStall(
  items: Iterable<ItemDef>, day: LocalDay, raftSeed: string, makeRng: MakeRng,
  opts: { reshuffle?: number; owned?: OwnershipIndex } = {},
): StallSlot[] {
  const reshuffle = opts.reshuffle ?? 0;
  const owned = opts.owned;
  const sat = (key: string): Saturation => owned?.get(key) ?? 0;
  const pools = stallPools(items);
  if (pools.all.length === 0) return [];

  // 1. Slot 8: coming round again. Independent of the reshuffle index.
  const round = roundOrder(pools, raftSeed, makeRng);
  const i0 = ((dayNumber(day) % round.length) + round.length) % round.length;
  let again = round[i0] as ItemDef;
  for (let step = 0; step < round.length; step++) {
    const entry = round[(i0 + step) % round.length] as ItemDef;
    if (sat(entry.id) < 2) { again = entry; break; }
  }

  // 2. Remove it from both pools.
  const W = pools.W.filter((d) => d.id !== again.id);
  const D = pools.D.filter((d) => d.id !== again.id);

  const base = makeRng(`${raftSeed}|${day}|${reshuffle}`);
  const itemWeight = (d: ItemDef): number => weightOf(sat(d.id));
  const wearOrder = weightedOrder(W, base.fork('wear'), itemWeight);
  const decorOrder = weightedOrder(D, base.fork('decor'), itemWeight);

  // 3 and 4. Two trios; 7. a short pool borrows from the other pool's order.
  const taken = new Set<ItemId>([again.id]);
  const wear = takeTrio(wearOrder, taken, 3);
  wear.forEach((d) => taken.add(d.id));
  const decor = takeTrio(decorOrder, taken, 3);
  decor.forEach((d) => taken.add(d.id));
  if (wear.length < 3) {
    for (const d of takeTrio(decorOrder, taken, 3 - wear.length)) { wear.push(d); taken.add(d.id); }
  }
  if (decor.length < 3) {
    for (const d of takeTrio(wearOrder, taken, 3 - decor.length)) { decor.push(d); taken.add(d.id); }
  }

  // 5. Kind anchor: always one common thing among the six.
  if (![...wear, ...decor].some((d) => d.rarity === 'common')) {
    const anchor = decorOrder.find((d) => d.rarity === 'common' && !taken.has(d.id))
      ?? wearOrder.find((d) => d.rarity === 'common' && !taken.has(d.id));
    if (anchor) {
      const out = decor.length ? decor.pop() : wear.pop();
      if (out) taken.delete(out.id);
      decor.push(anchor);
      taken.add(anchor.id);
    }
  }

  // 6. Slot 7: a recolour of something not already on the stall.
  interface Pair { id: string; def: ItemDef; variant: string }
  const pairs: Pair[] = [];
  for (const def of [...W, ...D]) {
    if (taken.has(def.id)) continue;
    for (const v of def.variants ?? []) pairs.push({ id: `${def.id}#${v.id}`, def, variant: v.id });
  }
  const tintWeight = (p: Pair): number => {
    const vs = sat(p.id);
    const bs = sat(p.def.id);
    if (vs === 2) return 1;
    if (bs === 0) return 3;
    return vs === 0 ? 8 : 4;
  };
  const tintPick = weightedOrder(pairs, base.fork('tint'), tintWeight)[0];
  let seventh: { def: ItemDef; variant?: string; role: StallSlot['role'] } | undefined;
  if (tintPick) seventh = { def: tintPick.def, variant: tintPick.variant, role: 'recolour' };
  else {
    const next = decorOrder.find((d) => !taken.has(d.id)) ?? wearOrder.find((d) => !taken.has(d.id));
    if (next) seventh = { def: next, role: next.kind === 'wearable' ? 'wearable' : 'decor' };
  }

  const roleOf = (d: ItemDef): StallSlot['role'] => (d.kind === 'wearable' ? 'wearable' : 'decor');
  const picked: { def: ItemDef; variant?: string; role: StallSlot['role'] }[] = [
    ...wear.map((def) => ({ def, role: roleOf(def) })),
    ...decor.map((def) => ({ def, role: roleOf(def) })),
  ];
  if (seventh) picked.push(seventh);
  picked.push({ def: again, role: 'again' });

  const full = picked.length === 8;
  return picked.map((p, i) => {
    const slot = (full ? i + 1 : p.role === 'again' ? 8 : i + 1) as StallSlot['slot'];
    const out: StallSlot = { slot, role: p.role, itemId: p.def.id, price: { ...(p.def.price as Price) } };
    if (p.variant) out.variant = p.variant;
    return out;
  });
}

/**
 * The ownership snapshot both phones feed the stall: raw live documents that were aboard before `cutoff`, with whoever
 * had them then. A thing given away today still counts for the giver, so wrapping it does not reshape today's stall.
 * A wearable is 2 when every partner has a copy and 1 when one has; anything else is 2 when a copy exists.
 * Keys: `itemId` for the base form, `itemId#variant` for a tint.
 */
export function ownershipIndex(
  rows: readonly Row<OwnedDoc>[], catalog: Readonly<Record<ItemId, ItemDef>>, memberCount: number, cutoff: number,
): Map<string, Saturation> {
  const owners = new Map<string, Set<string>>();
  for (const r of rows) {
    const d = r.data;
    if (!isOwnedDoc(d) || !isLive(d) || !((d.since ?? d.acquiredAt) < cutoff)) continue;
    const key = d.variant ? `${d.itemId}#${d.variant}` : d.itemId;
    let set = owners.get(key);
    if (!set) owners.set(key, (set = new Set()));
    set.add(d.giftedBy && d.acquiredAt >= cutoff ? d.giftedBy : d.owner);
  }
  const out = new Map<string, Saturation>();
  for (const [key, set] of owners) {
    const itemId = key.split('#')[0] as string;
    const def = catalog[itemId];
    if (def?.kind === 'wearable' && !set.has('raft')) {
      out.set(key, set.size >= Math.max(1, memberCount) ? 2 : 1);
    } else out.set(key, 2);
  }
  return out;
}

/** UTC midnight of `day`. */
export function stallCutoff(day: LocalDay): number {
  return dayNumber(day) * 86_400_000;
}
