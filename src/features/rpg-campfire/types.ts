// Document shapes and the small shapes the pure rules pass around. Types only.
import type { FlagCond, Id, MemberId } from '@/kits/rpg-engine';
import type { ExpeditionDoc, Seat } from '@/kits/rpg-save';

export const MODULE = 'rpg-campfire';
export const NIGHTS = 'rpg-campfire.nights';
export const ANSWERS = 'rpg-campfire.answers';
export const DRAFTS = 'rpg-campfire.drafts';
/** Declared shared contract of rpg-hub: each member's own pick of how deep the Kettle may go. Read only. */
export const ASKS = 'rpg-hub.asks';
export const DOC_V = 1;

export type { Seat };
export type ActionId = 'cook' | 'mend' | 'scout' | 'tinker' | 'tale';
export type Stance = 'bold' | 'steady' | 'careful';
export type Depth = 'sparks' | 'embers' | 'deep-coals';
/** What this build deals. */
export type LiveDepth = Exclude<Depth, 'deep-coals'>;
export type Form = 'open' | 'guess' | 'either-or' | 'co-written' | 'appreciation' | 'remember-when' | 'dream' | 'naming' | 'dare';

export interface Side { action: ActionId; by: 'self' | 'stance' }
export interface CampResult { a: Side; b: Side; comboId: string }
export interface SpokenLine { who: Seat; text: string }

export interface PromptDef { id: Id; depth: Depth; form: Form; text: string; options?: [string, string]; stems?: [string, string] }
export interface NightPrompt extends PromptDef { round: number }

export interface NightDoc {
  v: number; runId: string; kind: 'camp' | 'festival';
  chapterId: Id; regionId: Id; openedAt: number;
  /** Names that night. */
  heroes: { a: string; b: string };
  /** null for a festival evening. */
  vignette: { id: string; text: string } | null;
  banter: { id: string; lines: SpokenLine[] } | null;
  camp?: CampResult;
  prompt: NightPrompt;
  /** Prompts swapped away tonight, at most 2. */
  setAside: Id[];
  lidAt?: number;
}
export type Keep = 'keep' | 'burn' | 'hidden';
export interface AnswerDoc {
  v: number; runId: string; memberId: MemberId; promptId: Id;
  /** The answer, the name, the line, or 'done' | 'later' for a dare. */
  text: string;
  /** guess: my guess. either-or: the reason. */
  extra: string | null;
  choice: 0 | 1 | null;
  sealedAt: number; seenAt?: number;
  /** I used the one notice. */
  told?: true;
  keep?: Keep;
}
export interface Draft { promptId: Id; text: string; extra?: string; choice?: 0 | 1 }
export interface DraftsDoc { v: number; drafts: Record<string, Draft> }

/** The one shape the rules read, whatever a pack ships. */
export interface CampVignette { id: string; text: string; if?: FlagCond[]; lodger?: Id }
export interface CampBanter { id: string; temps: { a?: Id[]; b?: Id[] }; lines: { who: Seat; text: string; by?: Record<Id, string> }[] }
export interface Camp { id: Id; regionId: Id; vignettes: CampVignette[]; banter: CampBanter[] }

export type Supplies = Pick<ExpeditionDoc, 'supplies' | 'paws' | 'grit' | 'tether' | 'buffs'>;
/** What a camp gave, for a chip. Counts are what really landed. */
export type Gain =
  | { k: 'tether' | 'grit'; n: number }
  | { k: 'supply'; id: Id; n: number }
  | { k: 'buff'; id: Id }
  | { k: 'paws'; n: number }
  | { k: 'full' }
  | { k: 'company' };
export type Stage = 'settle' | 'actions' | 'outcome' | 'kettle' | 'banked';
