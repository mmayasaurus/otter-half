// First-cut bodies so dependents compile; each export moves to its real file as it is built.
import type { ReactNode } from 'react';
import type {
  Ask, AskCardProps, BuyResult, BuySheetProps, Gift, GiftInput, GiftRevealProps, GiftSheetProps, GoodsCtx,
  GoodsErrorCode, GrantOpts, Granted, ItemArtProps, ItemCardProps, ItemDef, ItemId, ItemKind, LocalDay, MemberId,
  MetaPatch, OwnedItem, OwnershipIndex, PearlMode, PocketTrayProps, Price, PriceTagProps, PurchaseOpts, Rarity,
  RarityDotProps, ServerTime, SetDef, StallSlot, ThanksKind, WishButtonProps, DecorZone, ItemSource,
} from './types';

export const CATALOG: Readonly<Record<ItemId, ItemDef>> = {};
export const SETS: readonly SetDef[] = [];
export const STARTER_KIT: { member: ItemId[]; raft: ItemId[] } = {
  member: ['scarf-kelp-frond', 'decor-reed-mat', 'decor-holdfast-stool', 'keep-smooth-pebble'],
  raft: ['decor-driftwood-shelf', 'decor-bulb-lantern', 'blanket-kelp-weave'],
};
export const DEFAULT_WRAP: ItemId = 'wrap-kelp-ribbon';
export const PRICE_BANDS: Record<Exclude<Rarity, 'treasure'>, [min: number, max: number]> = {
  common: [20, 60], uncommon: [80, 150], rare: [200, 400],
};
export function getItem(id: ItemId): ItemDef | undefined { return CATALOG[id]; }
export function findItems(_filter: Partial<Pick<ItemDef, 'kind' | 'rarity' | 'set' | 'duo'>>
  & { source?: ItemSource; zone?: DecorZone; forSale?: boolean }): ItemDef[] { return []; }
export function pearlShelf(): ItemDef[] { return []; }
export function itemName(id: ItemId, _variant?: string): string { return CATALOG[id]?.name ?? id; }
export function priceOf(id: ItemId): Price | undefined { return CATALOG[id]?.price; }

export function goodsReady(): Promise<void> { return Promise.resolve(); }
export function useGoodsReady(): boolean { return false; }
export function useInventory(_filter?: { kind?: ItemKind; owner?: MemberId | 'raft' | 'any'; set?: string }): OwnedItem[] { return []; }
export function getOwned(_ownedId: string): OwnedItem | undefined { return undefined; }
export function owns(_itemId: ItemId, _who?: MemberId | 'raft' | 'either', _variant?: string): boolean { return false; }
export function useOwnership(_itemId: ItemId, _variant?: string): { mine: boolean; theirs: boolean; raft: boolean; copies: number } {
  return { mine: false, theirs: false, raft: false, copies: 0 };
}
export function groupByItem(_items: OwnedItem[]): { itemId: ItemId; variant?: string; copies: OwnedItem[] }[] { return []; }
export function useSetProgress(_setId?: string): { set: SetDef; owned: number; total: number }[] { return []; }
export function grantItem(_itemId: ItemId, _opts: GrantOpts): Promise<Granted> { return Promise.reject(new Error('not ready')); }
export function pickUnowned(_pool: ItemId[], _seed: string, _opts?: { for?: MemberId | 'raft' | 'either' }): ItemId | null { return null; }
export function setMeta(_ownedId: string, _patch: MetaPatch | OwnedItem['meta']): Promise<void> { return Promise.resolve(); }
export function markInUse(_ownedId: string, _tag: string | null): Promise<void> { return Promise.resolve(); }
export function ensureStarterKit(): Promise<void> { return Promise.resolve(); }
export function showItemToast(_owned: OwnedItem): void {}

export function purchase(_itemId: ItemId, _opts?: PurchaseOpts): Promise<BuyResult> { return Promise.resolve({ ok: false, reason: 'offline' }); }
export function usePearlMode(): PearlMode { return 'open'; }
export function useAsks(): { incoming: Ask[]; outgoing: Ask[] } { return { incoming: [], outgoing: [] }; }
export function answerAsk(_id: string, _answer: 'yes' | 'not-now', _ctx?: GoodsCtx): Promise<BuyResult> { return Promise.resolve({ ok: true, owned: [] }); }
export function withdrawAsk(_id: string): Promise<void> { return Promise.resolve(); }

export class GoodsError extends Error {
  code: GoodsErrorCode;
  constructor(code: GoodsErrorCode, message?: string) { super(message ?? code); this.name = 'GoodsError'; this.code = code; }
}
export function sendGift(_input: GiftInput, _ctx?: GoodsCtx): Promise<Gift> { return Promise.reject(new GoodsError('unpaired')); }
export function useGiftable(): OwnedItem[] { return []; }
export function useStash(): OwnedItem[] { return []; }
export function unstash(_ownedId: string): Promise<void> { return Promise.resolve(); }
export function giftsLeftToday(): number { return 3; }
export function usePocket(): Gift[] { return []; }
export function openGift(_id: string): Promise<OwnedItem[]> { return Promise.resolve([]); }
export function thankGift(_id: string, _kind: ThanksKind, _ctx?: GoodsCtx): Promise<void> { return Promise.resolve(); }
export function useRainyDayRelease(_active: boolean): Gift | null { return null; }
export function useWishes(_who: MemberId): ItemId[] { return []; }
export function toggleWish(_itemId: ItemId): Promise<{ wished: boolean; full?: boolean }> { return Promise.resolve({ wished: false }); }

export function dailyStall(_day: LocalDay, _raftSeed: string, _opts?: { reshuffle?: number; owned?: OwnershipIndex }): StallSlot[] { return []; }
export function useStallOwnership(_cutoff?: ServerTime): OwnershipIndex { return new Map(); }
export function stallCutoff(day: LocalDay): ServerTime { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d); }
export function useDailyStall(_opts?: { day?: LocalDay; reshuffle?: number; cutoff?: ServerTime }): StallSlot[] { return []; }

const el = (label: string): ReactNode => <span role="img" aria-label={label} />;
export function ItemArt(p: ItemArtProps): ReactNode { return el(p.itemId); }
export function ItemCard(p: ItemCardProps): ReactNode { return el(p.itemId); }
export function PriceTag(_p: PriceTagProps): ReactNode { return <span />; }
export function RarityDot(p: RarityDotProps): ReactNode { return el(p.rarity); }
export function WishButton(_p: WishButtonProps): ReactNode { return <span />; }
export function BuySheet(_p: BuySheetProps): ReactNode { return null; }
export function GiftSheet(_p: GiftSheetProps): ReactNode { return null; }
export function PocketTray(_p: PocketTrayProps): ReactNode { return null; }
export function GiftReveal(_p: GiftRevealProps): ReactNode { return null; }
export function AskCard(_p: AskCardProps): ReactNode { return null; }
export function playItemSound(_itemId: ItemId): void {}
