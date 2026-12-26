// Tideworks — Shells, Pearls and Bond. The only public entry of this kit; modules import it as '@/core/rewards'.
export { rewards } from './engine';
export { configureRewards } from './ports';

export { useWallet, useBond, useUnlock, useUnlocks, useLedger, useGifts, useLanterns } from './hooks';
export { xpForNext, cumulativeXp, levelForXp, bandFor } from './curve';

export { WalletChip } from './ui/WalletChip';
export { RewardChips } from './ui/RewardChips';
export { BondRing } from './ui/BondRing';
export { PriceTag } from './ui/PriceTag';
export { UnlockGate } from './ui/UnlockGate';
export { LevelUpCeremony } from './ui/Host';
export { PurseScreen } from './ui/PurseLazy';
export { economySettingsSection } from './settings';

export { PRICE_BANDS, CAPS, BUCKETS, lintCatalog } from './config';
export type { PriceBandId } from './config';

export type {
  MemberId, DeepLink, IconSpec, DayKey,
  RepeatableKey, RewardKey, PairKey,
  GrantRequest, PairHalfRequest, RewardReceipt, Preview,
  SpendRequest, SpendResult, GiftResult, PouchAmount,
  LedgerEntry, LedgerKind, Lantern,
  UnlockId, UnlockDef, RewardEvents, RewardsApi,
  DayClock, FeedPort, NotifyPort, StatsPort, RewardsDeps,
  WalletView, BondView, UnlockView, LanternsView, SettingsSection,
} from './types';
