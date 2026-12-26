// What this module stores and passes around (spec section 5). Shapes only.
import type { Bundle, CallingId, CheckBand, Id, MemberId, TraitId } from '@/kits/rpg-engine';

export type Seat = 'a' | 'b';
export type HeroId = MemberId | 'fray';
export const FRAY = 'fray';
/** The version of every document this build writes. */
export const PAGE_V = 1;

/** A hero as the page froze it: a later rename or respec never changes an old page. */
export interface CastHero {
  id: HeroId; name: string; calling: CallingId; origin: Id; temperaments: [Id, Id]; traits: Record<TraitId, number>;
  /** What gear and Knacks add to a check: without and with a paw lent. */
  plus: Record<TraitId, [number, number]>;
}
export type Cast = [CastHero, CastHero];

export type ChoiceMark = { k: 'choice'; pick: Id; label: string; by: MemberId };
export type CrossHow = 'in-sync' | 'sway' | 'coin' | 'alone' | 'solo';
export type CrossMark = {
  k: 'cross'; picks: Record<MemberId, Id>; labels: Record<Id, string>; plays: Id; how: CrossHow; swayTo?: MemberId; swayDone?: boolean;
};
export type CheckMark = {
  k: 'check'; hero: HeroId; by: MemberId; trait: number; difficulty: number; paw?: MemberId; grit: 0 | 1; bonus: number;
  dice: number[]; kept: [number, number]; total: number; band: CheckBand; gritGain: 0 | 1;
};
export type MarkBody = ChoiceMark | CrossMark | CheckMark;
export type Mark = { beat: Id; visit: number; at: number } & MarkBody;

export interface VoteState { round: number; nods?: MemberId[]; before?: Record<MemberId, Id> }
export interface Draft { beat: Id; visit: number; hero: HeroId; by: MemberId; paw: MemberId | null; grit: 0 | 1 }
export interface PullEndState {
  by?: HeroId; step: number; picks: Id[]; doneAt?: number; helped?: 'fray'; late?: { by: MemberId; at: number; step: number };
}
export interface PullState {
  beat: Id; startAt?: number; called?: string[]; ends: [PullEndState, PullEndState]; swayTo?: MemberId; swayDone?: boolean;
}

/** `rpg-story.pages.{chapterId}` / `{runId}`: everything two people decided in one scene. */
export interface PageDoc {
  v: number; runId: string; sceneId: Id; title: string; regionId: Id; chapterId: Id; at: number; openedBy: MemberId;
  facts: Record<string, number>; cast: Cast; marks: Mark[];
  votes?: Record<string, VoteState>; draft?: Draft | null; pull?: PullState; took: MemberId[]; doneAt?: number;
}

export interface Offer { by: MemberId; name: string; at: number }
export interface NameState { offers: Offer[]; settled?: { name: string; at: number } }
/** `rpg-story.festivals` / `{chapterId}`: what is left over from the party. */
export interface FestivalDoc {
  v: number; chapterId: Id; runId: string; at: number; toasts?: Record<MemberId, { text: string; at: number }>;
  star?: NameState; names?: Record<Id, NameState>; cardAt?: number;
}
export interface LeadDoc { v: number; last: MemberId }

export type { Bundle, CheckBand, Id, MemberId, TraitId };

export const seatIndex = (seat: Seat): 0 | 1 => (seat === 'a' ? 0 : 1);
export const otherSeat = (seat: Seat): Seat => (seat === 'a' ? 'b' : 'a');
export const visitKey = (beat: Id, visit: number): string => `${beat}#${visit}`;
/** The seat of a hero in the cast, or null for somebody who came aboard later. */
export const seatIn = (cast: Cast, id: HeroId | null | undefined): Seat | null =>
  (id && cast[0].id === id ? 'a' : id && cast[1].id === id ? 'b' : null);
export const realCast = (cast: Cast): MemberId[] => cast.map((h) => h.id).filter((id) => id !== FRAY);
