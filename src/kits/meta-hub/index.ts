// The Compass (meta-hub): the browsing layer over the feature registry. The only public entry of this kit.
export type {
  ContentTier, DeepLink, FeatureFilter, FeatureManifest, Featured, Favorites, FilterChip, HubFeature, HubInvite, HubMe,
  HubOpened, HubPin, HubTally, InviteState, InviteWhen, ManifestIssue, MemberId, Pillar, QuickAction, RankSignals,
  RecordKind, SearchHit, ShelfId, SoloPlay, SuggestCtx, TileBadges, TodayItem, TwoPlayerModel,
} from './types';

// Catalog
export { CHIP_LABELS, CHIP_ORDER, MODEL_LABELS, PILLARS, PILLAR_ORDER, SHELF_ORDER, SHELVES, isPillar, timeLabel } from './shelves';
export type { PillarInfo, ShelfInfo } from './shelves';

// Manifests and features
export { deriveFeature } from './derive';
export { validateManifest } from './validate';
export { getHubFeature, isAvailable, listFeatures, preloadFeature, sheetLink } from './features';

// Pure logic
export { filterFeatures } from './filter';
export { searchFeatures } from './search';
export { hash32, raftWeek } from './seed';
export { featuredFor } from './featured';
export { isNew, rankFeatures, surprisePick } from './suggest';

// Hooks, and suggest() for code outside React
export {
  suggest, useFavorites, useFeature, useFeatured, useFeatures, useInvite, usePartnerHere, useRecents, useSuggestions, useTileBadges,
} from './stores';

// Components
export { HubScreen } from './screens/HubScreen';
export { PillarPage } from './PillarPage';
export { HubRuntime } from './blocks/HubRuntime';
export { FeatureTile } from './FeatureTile';
export type { FeatureTileProps } from './FeatureTile';
export { FeatureSheet } from './FeatureSheet';
export type { FeatureSheetProps } from './FeatureSheet';
export { FilterChips, RightNowCard, SurpriseButton, YourTurnStrip } from './parts';
