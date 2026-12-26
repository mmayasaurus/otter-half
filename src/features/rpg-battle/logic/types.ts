import type { BattleEvent, BattleState, Id, MemberId, Signal, Tempo } from '@/kits/rpg-engine';
import type { PlanPayload } from '@/kits/rpg-save';

export type Seat = 'a' | 'b';
export const otherSeat = (s: Seat): Seat => (s === 'a' ? 'b' : 'a');

/** One planned round, as the builder keeps it. */
export interface Slot {
  use: Id; targets: string[]; splice?: 'open' | 'finish'; orElse?: { use: Id; targets: string[] };
  /** Left over from a plan of which fewer rounds were played. Never sealed. */
  carried?: true;
}
export type SlotIndex = 0 | 1 | 2;
export interface Draft { slots: Slot[]; active: SlotIndex; signals: Signal[]; assist?: PlanPayload['assist'] }

/** One exchange as this phone shows it: taken once, so a newer one never changes a playback half way through. */
export interface ExchangeView {
  key: string; from: number;
  /** `run.battle.round` after it; what `ackPlayed` wants. */
  round: number;
  events: BattleEvent[]; start: BattleState; end: BattleState;
  /** How it was played, and who opened it. */
  tempo: Tempo; by: MemberId;
  /** The round this phone had last seen. */
  since: number;
}

export interface ExchangeTally {
  rounds: number; splices: string[]; cashes: number; unties: number; staggers: number; rallies: number; guards: number; assists: Id[];
  landed: number; landedTied: number; landedBare: number; frazzled: number; ignored: number; best: number;
  fray?: { for: MemberId; rule: number; skill: Id };
}
export interface FightDoc { v: 1; runId: string; at: number; [k: `x${number}`]: ExchangeTally; [k: `f_${string}`]: true }
export interface SignalsDoc {
  v: 1; runId: string; memberId: MemberId; epoch: number; signals: Signal[]; splice?: { round: number; half: 'open' | 'finish' };
  prev?: { epoch: number; signals: Signal[] };
}
export interface SeenDoc { v: 1; memberId: MemberId; lessons: Record<Id, true> }
export type LiveMsg =
  | { t: 'look'; run: string; uid: string | null }
  | { t: 'reach'; run: string; round: number; half: 'open' | 'finish' | null }
  | { t: 'sealed'; run: string; round: number };
