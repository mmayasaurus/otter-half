// Campaign Save: the Adventure's shared documents, transactions, seals and battle driver. The kit's only runtime entry.
// Reference with examples: README.md. Test helpers: ./testing.
import { theKit } from './instance';
import type { DriverCore } from './driver';
import type { RpgLinks } from './links';
import type { Selectors } from './selectors';
import type { RpgApi, RpgMoment, RpgMomentsApi } from './types';

export {
  CLIENT_V, COLLECTIONS, DOC_V, FRAY_ID, OFF_PATH_FULL_XP_RUNS, PRESENCE_GRACE_MS, ROUTE_WAIT_MS, ROUTE_WAIT_WHEN_PARTNER_OFFLINE, SAVE_V,
  STATION_IDS, STEPS_CAP, STEPS_PER_DAY, TOGETHER_WAIT_MS, TOGETHER_XP_PCT,
} from './constants';
export type { CollectionKey } from './constants';
export { NewerThanMe, RpgError, rpgErrorLine } from './errors';
export { migrate } from './migrations';
export { sealCtx } from './sealCtx';
export type { SealKind } from './sealCtx';
export { DEFAULT_ORDERS } from './party';
export { isTogether, togetherGate } from './gate';
export { YARN_COUNTED, YARN_KINDS } from './yarnKinds';

export { RpgGate } from './RpgGate';
export {
  useAssists, useCampaign, useCodex, useCounters, useEquipped, useExpedition, useFlags, useItems, useMaterials, useOpenRuns, useOrders, useParty,
  usePlaques, useQuest, useQuests, useReachable, useReceipt, useReceipts, useRpgSettings, useRun, useSealedPair, useStations, useSteps,
  useTimers, useTogetherGate, useWaitingOnMe, useYarn,
} from './hooks';
export { useBattleDriver } from './useBattleDriver';

export type {
  AssistsDoc, AssistsView, BattleDriver, Campaign, CampaignView, CodexDoc, CodexKind, CodexView, Counter, DayKey, ExpeditionDoc,
  ExpeditionPatch, FinishOutcome, FlagsDoc, GrantReceipt, HeroDoc, MatDoc, OpenNodeResult, OrdersDoc, Pace, PartyView, PlanPayload, PlaqueDoc,
  QuestDoc, ReachableView, ReceiptDoc, ReceiptRow, Refusal, RewardReceipt, RpgApi, RpgMoment, RpgMomentsApi, RpgSettingsView, RunBattle,
  RunDoc, RunOrigin, RunScene, SealDoc, SealedPair, SealOpts, Seat, StationDoc, StationId, StationView, StepsDoc, StepsView, TellKind,
  TimerDoc, TogetherGateView, WaitingOnMe, WaitKind, YarnDoc,
} from './types';
export type { Tuning } from '@/kits/rpg-engine';
export type { HeroTab, RpgLinks } from './links';
export type { DriverCore, Selectors };

/** Forwards to the app's kit, which is built when something is first called, not when this file is imported. */
function lazily<T extends object>(pick: () => T): T {
  return new Proxy({} as T, {
    get: (_target, name) => Reflect.get(pick(), name) as unknown,
    has: (_target, name) => Reflect.has(pick(), name),
    ownKeys: () => Reflect.ownKeys(pick()),
    getOwnPropertyDescriptor: (_target, name) => ({ ...Reflect.getOwnPropertyDescriptor(pick(), name), configurable: true }),
  });
}

/** Every shared write of the Adventure. Resolves, or rejects with an RpgError. */
export const rpg: RpgApi = lazily(() => theKit().rpg);
/** Rewards, notices, feed lines and shared counters. */
export const rpgMoments: RpgMomentsApi = lazily(() => theKit().rpgMoments);
/** Deep links between the Adventure's features. */
export const rpgLinks: RpgLinks = lazily(() => theKit().rpgLinks);
/** Local ceremony hooks: this phone only, once per cause. */
export const onRpgMoment = (cb: (m: RpgMoment) => void): (() => void) => theKit().onMoment(cb);
