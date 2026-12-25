// "Surprise me": a seeded outfit from pieces this otter can really wear. Pure (spec 4.5).
import { rng } from '@/core/gamekit';
import type { Rng } from '@/core/gamekit';
import type { ItemDef } from '@/kits/pet-goods-kit';
import type { WearSlot, WearableId } from '@/kits/pet-otter-kit';
import { duoPair } from './duo';
import { sameWorn } from './outfit';
import { SLOT_ORDER, countPieces } from './own';
import type { Piece, Pieces, Worn } from './own';

const CHANCE: Record<WearSlot, number> = { head: 0.7, face: 0.35, neck: 0.7, body: 0.5, paws: 0.4, back: 0.4, tail: 0.4, held: 0.6 };
const MIN_PIECES = 2;
const TRIES = 8;
type Picked = Partial<Record<WearSlot, Piece>>;

const filled = (p: Picked): WearSlot[] => SLOT_ORDER.filter((slot) => p[slot]);
const hiddenBy = (p: Picked): Set<WearSlot> => new Set(filled(p).flatMap((slot) => p[slot]?.hides ?? []));

/** Do not spend a hat under a hood. */
function clearHidden(p: Picked): void {
  for (const slot of hiddenBy(p)) delete p[slot];
}

function roll(r: Rng, mine: Pieces, partnerWorn?: Worn, index?: Readonly<Record<WearableId, ItemDef>>): Worn {
  const out: Picked = {};
  for (const slot of SLOT_ORDER) {
    if (mine[slot].length > 0 && r.chance(CHANCE[slot])) out[slot] = r.pick(mine[slot]);
  }
  clearHidden(out);
  for (const slot of SLOT_ORDER) {
    if (filled(out).length >= MIN_PIECES) break;
    if (out[slot] || hiddenBy(out).has(slot)) continue;
    // a late addition may not cover something that is already on
    const fits = mine[slot].filter((p) => !p.hides.some((h) => out[h]));
    if (fits.length > 0) out[slot] = r.pick(fits);
  }
  if (partnerWorn && index && r.chance(0.25)) wink(out, mine, partnerWorn, index);
  const worn: Worn = {};
  for (const slot of filled(out)) worn[slot] = out[slot]?.wearableId;
  return worn;
}

/** A nod to the partner: the first of their duo pieces that has a match in my own wardrobe goes on. */
function wink(out: Picked, mine: Pieces, partnerWorn: Worn, index: Readonly<Record<WearableId, ItemDef>>): void {
  for (const slot of SLOT_ORDER) {
    const theirs = partnerWorn[slot];
    if (!theirs) continue;
    for (const s of SLOT_ORDER) {
      const match = mine[s].find((p) => duoPair(index[p.wearableId], index[theirs]));
      if (!match) continue;
      for (const other of filled(out)) if (out[other]?.hides.includes(s)) delete out[other];
      out[s] = match;
      clearHidden(out);
      return;
    }
  }
}

/** Small wardrobes can roll the same thing for ever: swap one piece, or leave one off. */
function nudge(current: Worn, mine: Pieces, r: Rng): Worn {
  for (const slot of SLOT_ORDER) {
    const others = mine[slot].filter((p) => p.wearableId !== current[slot] && p.hides.length === 0);
    if (current[slot] && others.length > 0) return { ...current, [slot]: r.pick(others).wearableId };
  }
  const on = SLOT_ORDER.filter((slot) => current[slot]);
  const { [r.pick(on)]: _off, ...rest } = current;
  return rest;
}

export function surpriseLook(
  mine: Pieces, current: Worn, seed: string, partnerWorn?: Worn, index?: Readonly<Record<WearableId, ItemDef>>,
): Worn {
  const r = rng(seed);
  let out = roll(r, mine, partnerWorn, index);
  if (countPieces(mine) < 2) return out;
  for (let n = 1; n <= TRIES && sameWorn(out, current); n++) out = roll(r.fork(`again${n}`), mine, partnerWorn, index);
  return sameWorn(out, current) ? nudge(current, mine, r.fork('nudge')) : out;
}
