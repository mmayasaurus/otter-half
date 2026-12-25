// Every number of the module in one place (spec 4.1).
import type { OtterStage } from '@/kits/pet-otter-kit';
import type { VoyageLength } from '../types';

export interface LengthRow { name: string; cost: number; minutes: number; shells: number; xp: number }

export const LENGTH_ORDER: readonly VoyageLength[] = ['paddle', 'drift', 'long'];

export const LENGTHS: Readonly<Record<VoyageLength, LengthRow>> = {
  paddle: { name: 'Paddle', cost: 10, minutes: 90, shells: 10, xp: 5 },
  drift: { name: 'Drift', cost: 20, minutes: 300, shells: 20, xp: 10 },
  long: { name: 'Long Voyage', cost: 30, minutes: 600, shells: 35, xp: 15 },
};

export const LENGTHS_BY_STAGE: Readonly<Record<OtterStage, readonly VoyageLength[]>> = {
  fluff: ['paddle'],
  paddler: ['paddle', 'drift'],
  pocketer: ['paddle', 'drift'],
  forager: ['paddle', 'drift', 'long'],
  raftmate: ['paddle', 'drift', 'long'],
  keystone: ['paddle', 'drift', 'long'],
};

export const VOYAGE = {
  /** a Fluff only goes here; if this build does not know the place, the first open one */
  fluffDestinationId: 'cove-edge',
  mergeWindowMs: 90_000,
  replyWindowMs: 24 * 60 * 60_000,
  sideFindMax: 3,
  sideFindShells: 3,
  noKeepsakeShells: 5,
  pearlAltShells: 5,
  jointXp: 5,
  pairXp: 2,
  lineMax: 60,
  /** a crew phone finishes what another one started after this long */
  takeoverMs: 10 * 60_000,
  /** a seat without `paidAt` this old is picked up again */
  unpaidMs: 15_000,
  /** dev builds only */
  fastDivisor: 600,
  unpackedKeep: 40,
  pearlDaysKept: 10,
} as const;

export const FEATURE = 'pet-voyages';
