// The stalk checkpoint and what happens to it (spec 4.3, 5).
import type { LocalDay, MemberId, ServerTime } from '@/kits/pet-cove-kit';

export type HoldfastMode = 'parallel' | 'either' | 'side-by-side';
export interface OpenSession { entryId: string; by: MemberId; at: ServerTime; day: LocalDay }

/** pet-holdfasts.stalks/<itemId>: created by a plain set at planting, then changed by compare-and-set only. */
export interface StalkDoc {
  v: 1;
  itemId: string;
  mode: HoldfastMode;
  plantedBy: MemberId;
  plantedAt: ServerTime;
  plantedDay: LocalDay;
  templateId?: string;
  /** spans to the canopy, fixed at planting */
  goal: number;
  spans: number;
  lanterns: number;
  fronds: number;
  /** who has ever grown it; only gains keys; never shown as a split */
  took: Record<MemberId, true>;
  /** id of the last folded care entry per member */
  through: Record<MemberId, string>;
  throughDay: LocalDay;
  /** newest day keys counted per member */
  recent: Record<MemberId, LocalDay[]>;
  /** newest day keys with a lantern */
  lit: LocalDay[];
  /** side-by-side sessions awaiting a paw */
  open: OpenSession[];
  canopyAt?: ServerTime;
  pearlAt?: ServerTime;
  /** rewards already granted; absent = nothing yet */
  paid?: Paid;
}
export interface Paid { l: number; f: number; c?: true; p?: true }

export type GrowthEvent =
  | { t: 'span'; by: MemberId; day: LocalDay; entryId: string }
  | { t: 'lantern'; n: number; day: LocalDay; via: 'pair' | 'paw' | 'stood' | 'rest' }
  | { t: 'canopy' }
  | { t: 'frond'; n: number };

/** A milestone whose reward has not been granted yet. */
export type Owed = { t: 'lantern'; n: number } | { t: 'canopy' } | { t: 'frond'; n: number } | { t: 'pearl' };

export type Stage = 'holdfast' | 'sprout' | 'frond' | 'tall' | 'canopy';

export interface StalkView {
  spans: number;
  goal: number;
  lanterns: number;
  fronds: number;
  /** 1 once the canopy was reached, else spans / goal */
  fraction: number;
  heightPct: number;
  stage: Stage;
  openByMe: boolean;
  openByPartner: boolean;
  /** a Twin in the canopy that only one of us has grown so far */
  pearlWaiting: boolean;
}
