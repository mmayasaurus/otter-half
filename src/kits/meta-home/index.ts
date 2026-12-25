// The Float (home dashboard) — the kit's only public entry. See README.md for signatures and examples.
import './platform'; // installs the live platform behind the seam in port.ts

// screen and hosts
export { HomeScreen } from './HomeScreen';
export { TouchHost } from './touch/TouchHost';
export { HomeSettingsSection } from './HomeSettingsSection';

// touches
export { sendTouch, useIncomingTouch, useTouchStatus } from './touch/sendTouch';

// components
export { OtterPair } from './sections/OtterPair';
export { TodayRow } from './sections/TodayRow';
export { QuickDock } from './sections/QuickDock';
export { TouchWheel } from './touch/TouchWheel';

// composition
export { configureHome } from './wiring';

// types
export type {
  DayKey, DeepLink, DockAction, HomeCard, HomeFace, HomeLinks, HomePose, HomeWiring, IncomingTouch, MemberId,
  OtterArt, OtterArtProps, Pace, PartnerView, PartnerViewInput, Pillar, SceneTint, SeasonId, TimeOfDay, TouchId,
  TouchMsg, TouchPhase, TouchStatus, TuckReason,
} from './types';

// pure logic
export {
  bottleCopy, createTouchEngine, orderCards, partnerView, resolveDock, sceneTint, selectTodaySet, touchReducer,
  tuckDecision, unplayedTouches,
} from './logic';
