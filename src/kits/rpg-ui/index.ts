// Adventure UI Kit: the public entry. See README.md.
import './rpg-ui.css';
import { lazy } from 'react';

export type * from './types';
export type { FmtOptions } from './fmt';
export type { ItemCompare } from './item-view';
export type { RpgSfxName } from './sfx';

export { namesFromContent, RpgUiProvider, RpgUiSettings, useRpgUiPrefs } from './context';
export { RpgNotice, RpgScreen } from './RpgScreen';
export { FocusPips, PoiseBar, TangleBar, TetherMeter } from './bars';
export { MarkChip, SignalBadge, SignalPicker, SpeedTag } from './chips';
export { HeroCard } from './HeroCard';
export { SkillCard } from './SkillCard';
export { ItemCard } from './ItemCard';
export { compareItems } from './item-view';
export { skillMarks } from './skill-view';
export { RewardSummary } from './RewardSummary';
export { toRewardView } from './reward-view';
export { DiceTray } from './DiceTray';
export { diceLayout, rollSentence } from './dice';
export { OddsHint } from './OddsHint';
export { SealedPairPanel } from './SealedPairPanel';
export { sealStateOf } from './seal';
export { SceneFrame } from './SceneFrame';
export { FrayBanner, TogetherCard } from './waiting';
export { rpgHaptics, rpgSfx, sfxForEvent } from './sfx';
export { cleanName, fmt, lintTemplate } from './fmt';
export { orderText } from './order-text';
export {
  BAND_INFO, CALLING_LABEL, CHOICE_TAG, MARK_INFO, RARITY_LABEL, SIGNAL_INFO, SLOT_LABEL, SPEED_INFO, STAT_LABEL, TRAIT_LABEL,
} from './copy';

/** Dev and test harness, lazy. The only code of the kit that touches the SDK (collection 'rpg-ui.demo'). Marked pure so that a build drops it. */
export const RpgUiGallery = /* @__PURE__ */ lazy(() => import('./gallery/Gallery'));
