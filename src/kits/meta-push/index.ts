// meta-push — Tide Signal: web push permission, subscription, icon badge and the offer to turn it on.
// The only public entry of the client half. The Worker half lives in ./server and is never part of the app bundle.
// Every function here is safe to call on a phone that cannot do push.
export type {
  PushState, PushMoment, PushPlatform, PushEnv, OfferState, ShownPush, PushClientConfig, PushOffer, PushControls,
  PushSignal,
} from './types';
export { PUSH_CLIENT_CONFIG } from './config';

// pure
export { derivePushState, systemPathFor } from './logic/state';
export { shouldOffer } from './logic/offer';
export { parsePushData } from './logic/payload';

// state
export { usePush, pushState, setBadge, useBadgeCount, usePushOffer, recentSignals } from './runtime';

// components
export { PushRuntime } from './ui/PushRuntime';
export { PushExplainerSheet } from './ui/PushExplainerSheet';
export { PushOfferChip } from './ui/PushOfferChip';
export { PushDeniedHelp } from './ui/PushDeniedHelp';
