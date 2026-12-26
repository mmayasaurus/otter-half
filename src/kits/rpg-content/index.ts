/** Content Core: the Adventure's shared data and the door chapter packs come through. See README.md. */
import { registry } from './registry';

export { CONTENT_V } from './version';
export type { ChapterEntry } from './manifest';
export { ContentError } from './registry';
export type { MissingReason } from './registry';
export { useContent } from './useContent';
export type { ContentState } from './useContent';

export const { manifest, loadCore, loadChapter, hasChapter, preloadChapter, loadIndex } = registry;

export { CORE_IDS, SYSTEM_FLAG, HERO_NAME_MAX } from './ids';
export type {
  ChapterId, SkillId, StatusId, FamilyId, LooseEndId, MoveId, MaterialId, LootTableId, NpcId, TemperamentId,
} from './ids';

export { definePack, definePrompts, fx, move } from './define';
export type { ChapterPackInput, EncounterInput, PromptInput } from './define';
export type { ActionText, CoreExtras, FullCorePack, PackExtras } from './extras';

export { battleLineIds } from './ids';
export type { LineMoment } from './ids';
export {
  altText, behaviorRules, defaultLoadout, defaultOrders, explainEffects, explainOrder, explainSkill, knownSkillsAt, offerKnacks, pickBanter,
  spliceName, twinActive,
} from './late';
export { loadingLine } from './loading-lines';
export { fingerprint } from './fingerprint';
