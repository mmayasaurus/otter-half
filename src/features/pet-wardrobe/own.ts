// What an otter can wear: owned things joined with the catalog and the otter kit's wearables. Pure (spec 4.1).
import type { ItemDef, ItemId, OwnedItem } from '@/kits/pet-goods-kit';
import type { WearSlot, WearableDef, WearableId } from '@/kits/pet-otter-kit';

export const SLOT_ORDER: readonly WearSlot[] = ['head', 'face', 'neck', 'body', 'paws', 'back', 'tail', 'held'];
export const NEW_FOR_MS = 48 * 3_600_000;

export type Worn = Partial<Record<WearSlot, WearableId>>;

export interface Piece {
  wearableId: WearableId;
  itemId: ItemId;
  slot: WearSlot;
  name: string;
  acquiredAt: number;
  duo: boolean;
  set?: string;
  /** the instance belongs to the Raft, so both otters may wear it */
  shared: boolean;
  giftedBy?: string;
  note?: string;
  hides: WearSlot[];
}
export type Pieces = Record<WearSlot, Piece[]>;

type Wearables = Readonly<Record<WearableId, Pick<WearableDef, 'slot' | 'name' | 'hides'>>>;
type Catalog = Readonly<Record<ItemId, ItemDef>>;

const has = (o: object, key: string): boolean => Object.prototype.hasOwnProperty.call(o, key);
export const isSlot = (v: unknown): v is WearSlot => typeof v === 'string' && (SLOT_ORDER as readonly string[]).includes(v);

export function noPieces(): Pieces {
  return Object.fromEntries(SLOT_ORDER.map((slot) => [slot, [] as Piece[]])) as Pieces;
}

/** A gift is the copy worth showing; between two gifts, or two ordinary copies, the one that came first. */
function better(a: OwnedItem, b: OwnedItem): OwnedItem {
  if (Boolean(a.giftedBy) !== Boolean(b.giftedBy)) return a.giftedBy ? a : b;
  return b.acquiredAt < a.acquiredAt ? b : a;
}

export function piecesFor(
  member: string, inventory: readonly OwnedItem[], catalog: Catalog, wearables: Wearables, warn?: (message: string) => void,
): Pieces {
  const best = new Map<WearableId, { owned: OwnedItem; def: ItemDef; slot: WearSlot }>();
  for (const owned of inventory) {
    if (owned.owner !== member && owned.owner !== 'raft') continue;
    const def = has(catalog, owned.itemId) ? catalog[owned.itemId] : undefined;
    if (!def?.wearable) continue;
    const { wearableId, slot } = def.wearable;
    const art = has(wearables, wearableId) ? wearables[wearableId] : undefined;
    if (!art) {
      warn?.(`${def.id} points at an unknown wearable, ${wearableId}`);
      continue;
    }
    if (art.slot !== slot) {
      warn?.(`${def.id} says ${slot}, but ${wearableId} is worn on the ${art.slot}`);
      continue;
    }
    const seen = best.get(wearableId);
    best.set(wearableId, { owned: seen ? better(seen.owned, owned) : owned, def, slot });
  }
  const out = noPieces();
  for (const [wearableId, { owned, def, slot }] of best) {
    const piece: Piece = {
      wearableId, itemId: def.id, slot, name: def.name, acquiredAt: owned.acquiredAt,
      duo: def.duo === true, shared: owned.owner === 'raft', hides: [...(wearables[wearableId]?.hides ?? [])],
    };
    if (def.set) piece.set = def.set;
    if (owned.giftedBy) piece.giftedBy = owned.giftedBy;
    if (owned.note) piece.note = owned.note;
    out[slot].push(piece);
  }
  for (const slot of SLOT_ORDER) {
    out[slot].sort((a, b) => b.acquiredAt - a.acquiredAt || (a.wearableId < b.wearableId ? -1 : 1));
  }
  return out;
}

export function canWear(pieces: Pieces, slot: WearSlot, id: WearableId): boolean {
  return pieces[slot].some((p) => p.wearableId === id);
}

/** Reverse lookup: which catalog row a wearable belongs to. */
export function itemIndex(catalog: Catalog): Record<WearableId, ItemDef> {
  const out: Record<WearableId, ItemDef> = {};
  for (const def of Object.values(catalog)) if (def.wearable) out[def.wearable.wearableId] = def;
  return out;
}

export const countPieces = (pieces: Pieces): number => SLOT_ORDER.reduce((n, slot) => n + pieces[slot].length, 0);
export const isNew = (piece: Piece, nowMs: number): boolean => nowMs - piece.acquiredAt < NEW_FOR_MS;

/** The worn wearable that covers `slot`, if any. */
export function hiderOf(worn: Worn, slot: WearSlot, wearables: Wearables): WearableId | undefined {
  for (const s of SLOT_ORDER) {
    const id = worn[s];
    if (id && s !== slot && has(wearables, id) && wearables[id]?.hides?.some((h) => h === slot)) return id;
  }
  return undefined;
}
