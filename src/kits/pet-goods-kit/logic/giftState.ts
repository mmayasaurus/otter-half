// Gift arrival, state and limits (spec 4.7). Pure: time comes in as an argument.
import type { Deliver, Gift, GiftInput, GoodsErrorCode, ItemDef, ItemId, MemberId } from '../types';
import {
  DAY_MS, MAX_GIFTS_PER_DAY, MAX_GIFT_ITEMS, MAX_NOTE, MINUTE, POCKET_SIZE, RAINY_MAX_WAIT,
} from './docs';
import type { GiftDoc, OwnedDoc, PocketDoc, Row } from './docs';

export function isGiftDoc(data: unknown): data is GiftDoc {
  if (!data || typeof data !== 'object') return false;
  const g = data as Partial<GiftDoc>;
  return typeof g.from === 'string' && typeof g.to === 'string' && Array.isArray(g.ownedIds) && typeof g.sentAt === 'number';
}

const timedAt = (deliver: Deliver): number | null => (typeof deliver === 'object' && deliver !== null ? deliver.at : null);

/** When the parcel reached (or reaches) the pocket; null while it is still tucked away. */
export function arrival(gift: GiftDoc, pocket: PocketDoc | undefined, now: number): number | null {
  if (pocket?.arrivedAt !== undefined) return pocket.arrivedAt;
  if (gift.deliver === 'now') return gift.sentAt;
  const at = timedAt(gift.deliver);
  if (at !== null) return at <= now ? at : null;
  // Nothing stays locked: a rainy-day parcel arrives anyway after 30 days.
  if (gift.deliver === 'rainy-day' && now - gift.sentAt >= RAINY_MAX_WAIT) return gift.sentAt + RAINY_MAX_WAIT;
  return null;
}

export function arrivalTrigger(gift: GiftDoc, pocket: PocketDoc | undefined): PocketDoc['trigger'] {
  if (pocket) return pocket.trigger;
  return gift.deliver === 'now' ? 'now' : 'time';
}

export function giftState(viewer: MemberId, gift: GiftDoc, pocket: PocketDoc | undefined, now: number): Gift['state'] {
  if (viewer === gift.from) return 'sent';
  if (pocket?.openedAt !== undefined) return 'opened';
  return arrival(gift, pocket, now) !== null ? 'in-pocket' : 'wrapped';
}

/** The public view of a gift document for `viewer`. The sender's view never carries open state. */
export function toGift(row: Row<GiftDoc>, viewer: MemberId, pocket: PocketDoc | undefined, now: number): Gift {
  const g = row.data;
  const sender = viewer === g.from;
  const out: Gift = {
    id: row.id, from: g.from, to: g.to, ownedIds: [...g.ownedIds], wrap: g.wrap, deliver: g.deliver,
    sentAt: g.sentAt, state: giftState(viewer, g, sender ? undefined : pocket, now),
  };
  if (g.note) out.note = g.note;
  if (g.ref) out.ref = g.ref;
  if (!sender && pocket?.openedAt !== undefined) out.openedAt = pocket.openedAt;
  if (g.thanks) out.thanked = g.thanks.kind;
  return out;
}

/** Gifts waiting in `me`'s pocket: rainy-day arrivals first, then by arrival time; three at most. */
export function pocketOf(
  gifts: readonly Row<GiftDoc>[], pockets: ReadonlyMap<string, PocketDoc>, me: MemberId, now: number,
): Row<GiftDoc>[] {
  const waiting = gifts
    .filter((r) => isGiftDoc(r.data) && r.data.to === me && giftState(me, r.data, pockets.get(r.id), now) === 'in-pocket')
    .map((r) => {
      const p = pockets.get(r.id);
      return { r, rainy: p?.trigger === 'rainy' ? 0 : 1, at: arrival(r.data, p, now) ?? 0 };
    });
  waiting.sort((a, b) => a.rainy - b.rainy || a.at - b.at || (a.r.id < b.r.id ? -1 : 1));
  return waiting.slice(0, POCKET_SIZE).map((w) => w.r);
}

/** The next moment a hidden parcel to `me` becomes due, for the pocket timer; null when none is on its way. */
export function nextArrivalAt(
  gifts: readonly Row<GiftDoc>[], pockets: ReadonlyMap<string, PocketDoc>, me: MemberId, now: number,
): number | null {
  let next: number | null = null;
  for (const r of gifts) {
    if (!isGiftDoc(r.data) || r.data.to !== me || pockets.has(r.id)) continue;
    const at = timedAt(r.data.deliver) ?? (r.data.deliver === 'rainy-day' ? r.data.sentAt + RAINY_MAX_WAIT : null);
    if (at !== null && at > now && (next === null || at < next)) next = at;
  }
  return next;
}

/** At most one rainy-day release per local day on the receiver's side. */
export function rainyReleasedToday(pockets: Iterable<PocketDoc>, today: string, dayKey: (ts: number) => string): boolean {
  for (const p of pockets) if (p.trigger === 'rainy' && dayKey(p.arrivedAt) === today) return true;
  return false;
}

/** The oldest rainy-day parcel to `me` that has not surfaced yet. */
export function nextRainyGift(
  gifts: readonly Row<GiftDoc>[], pockets: ReadonlyMap<string, PocketDoc>, me: MemberId,
): Row<GiftDoc> | null {
  let best: Row<GiftDoc> | null = null;
  for (const r of gifts) {
    if (!isGiftDoc(r.data) || r.data.to !== me || r.data.deliver !== 'rainy-day' || pockets.has(r.id)) continue;
    if (!best || r.data.sentAt < best.data.sentAt || (r.data.sentAt === best.data.sentAt && r.id < best.id)) best = r;
  }
  return best;
}

export function giftsSentOn(gifts: readonly Row<GiftDoc>[], me: MemberId, today: string, dayKey: (ts: number) => string): number {
  return gifts.filter((r) => isGiftDoc(r.data) && r.data.from === me && dayKey(r.data.sentAt) === today).length;
}

export function giftsLeft(sentToday: number): number {
  return Math.max(0, MAX_GIFTS_PER_DAY - sentToday);
}

const GIFTABLE_KINDS: ReadonlySet<string> = new Set(['wearable', 'decor', 'keepsake', 'blanket']);

/** Can this instance be wrapped by `me` at all? Returns the reason when not. */
export function giftableReason(
  row: Row<OwnedDoc> | undefined, me: MemberId, catalog: Readonly<Record<ItemId, ItemDef>>,
): GoodsErrorCode | null {
  if (!row) return 'not-yours';
  const d = row.data;
  const def = catalog[d.itemId];
  if (!def) return 'unknown-item';
  if (d.owner !== me || d.hold) return 'not-yours';
  if (!GIFTABLE_KINDS.has(def.kind) || def.duo || d.inUse || d.giftedBy || d.wrappedIn) return 'not-giftable';
  return null;
}

export interface GiftCheckCtx {
  me: MemberId; partner: MemberId | null; now: number; sentToday: number;
  owned: (id: string) => Row<OwnedDoc> | undefined;
  catalog: Readonly<Record<ItemId, ItemDef>>;
}

/** Every rule of `sendGift`, in the spec's order. Null means the parcel may go. */
export function checkGift(input: GiftInput, ctx: GiftCheckCtx): GoodsErrorCode | null {
  if (!ctx.partner || input.to !== ctx.partner) return 'unpaired';
  const ids = [...new Set(input.ownedIds)];
  if (ids.length < 1 || ids.length > MAX_GIFT_ITEMS) return 'too-many';
  for (const id of ids) {
    const why = giftableReason(ctx.owned(id), ctx.me, ctx.catalog);
    if (why) return why;
  }
  if ((input.note ?? '').trim().length > MAX_NOTE) return 'note-too-long';
  if (input.wrap !== undefined && ctx.catalog[input.wrap]?.kind !== 'wrap') return 'unknown-item';
  if (typeof input.deliver === 'object') {
    const ahead = input.deliver.at - ctx.now;
    if (!Number.isFinite(ahead) || ahead <= MINUTE || ahead > 366 * DAY_MS) return 'bad-time';
  } else if (input.deliver !== 'now' && input.deliver !== 'rainy-day') return 'bad-time';
  if (ctx.sentToday >= MAX_GIFTS_PER_DAY) return 'daily-limit';
  return null;
}
