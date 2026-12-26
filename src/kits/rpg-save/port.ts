// The port to the platform's services. platform.ts is its only real implementation.
import type { MemberId } from '@/kits/rpg-engine';
import type { Counter, DayKey, RewardReceipt } from './types';

export type MutualId = 'custom.rpg.knottier' | 'custom.rpg.open-table' | 'custom.rpg.deep-coals';

export interface RpgPlatform {
  grantKey(key: 'quest.scene' | 'first.try' | `milestone.rpg.${string}`, sourceId: string, moduleId: string): Promise<RewardReceipt>;
  pairHalf(pairId: string, moduleId: string, complete: boolean): Promise<RewardReceipt>;
  spendShells(amount: number, moduleId: string, itemRef: string, key: string): Promise<'ok' | 'short' | 'offline'>;
  mirrorStat(stat: Counter, n: number): void;
  stampQuestDay(moduleId: string): Promise<void>;
  today(): DayKey;
  /** Whole days from a to b. */
  dayDiff(a: DayKey, b: DayKey): number;
  /** Outside React. */
  partnerAshore(): boolean;
  mutual(id: MutualId): boolean;
  /** React versions of the two above. */
  usePartnerAshore(): boolean;
  useMutual(id: MutualId): boolean;
  /** Re-renders when my local day turns. */
  useToday(): DayKey;
  notice(n: { cls: 'turn' | 'partner' | 'app'; kind: string; moduleId: string; title: string; body?: string; link: string;
    tag: string }): Promise<void>;
  /** Takes the notice away for both partners, whoever it was sent to. */
  resolveNotice(tag: string): Promise<void>;
  feed(p: { kind: string; moduleId: string; line: string; weight: 1 | 2 | 3; dedupeKey: string; link?: string;
    actors: MemberId[] | 'raft' }): Promise<void>;
  recordPlay(moduleId: string, o: { vs: 'partner' | 'solo'; mode: string; key?: string }): void;
}

export const NO_REWARD: RewardReceipt = { shells: 0, pearls: 0, bondXp: 0, duplicate: false, resting: false };
