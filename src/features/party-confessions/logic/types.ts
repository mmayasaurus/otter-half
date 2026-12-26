// Shapes from spec section 5. Everything here is plain data that lives in documents.
import type { Topic } from '@/kits/party-deck-kit';
import type { MemberId, PartySession, Sealed } from '@/kits/party-play-kit';

export type DeckKey = 'which' | 'never';
export const DECK_TITLES: Record<DeckKey, string> = { which: 'Which Otter?', never: 'Never Have I Otter' };
export const isDeckKey = (v: unknown): v is DeckKey => v === 'which' || v === 'never';

/** Card payloads. The never deck keeps its story nudge in the card's own `followUps`. */
export interface WhichPrompt { text: string; title?: string }
export interface NeverStatement { text: string }

/** What a Which Otter? tile stores; '@partner' stands for a partner who had not joined yet. */
export type WhoAnswer = MemberId | 'both' | 'neither' | '@partner';
/** The same once it is known who is who. */
export type Who = MemberId | 'both' | 'neither';
export type Have = 'have' | 'havent';
/** Seat 0 is the member whose id sorts first, on both phones. */
export type Seats = [MemberId, MemberId];

export interface ConfConfig { v: 1; deck: DeckKey; count: number }

interface StepBase {
  cardId: string;
  source: 'pack' | 'custom' | 'ours' | 'saved' | 'reask';
  /** Bottles only; rendered only after that step's reveal. */
  authorId?: MemberId;
  /** Absent for bottles. */
  pack?: string;
  /** Snapshot: the phrase after the stem, without end punctuation. */
  text: string;
  depth: 1 | 2 | 3;
  topics?: Topic[];
}
export interface WhichStep extends StepBase { title?: string }
export interface NeverStep extends StepBase { nudge?: string }
export type AnyStep = StepBase & { title?: string; nudge?: string };

export type WhichOutcome = 'one' | 'both' | 'neither' | 'claimed' | 'deferred' | 'near' | 'apart';
export interface WhichRow { x: Who | null; y: Who | null; out?: WhichOutcome }
export interface EarnedTitle { step: number; holder: MemberId | 'both'; id: string; text: string }
export interface WhichSummary {
  v: 1; kind: 'which'; seats: Seats;
  answered: number; agreed: number;
  titles: EarnedTitle[];
  contested: number[]; liveliest?: number;
  rows: WhichRow[];
}

export interface NeverRow { x: Have | null; y: Have | null; xGuess?: Have; yGuess?: Have }
export interface NeverSummary {
  v: 1; kind: 'never'; seats: Seats;
  answered: number; same: number; insight: [number, number]; discoveries: number;
  haveCount: [number, number];
  rows: NeverRow[];
}
export type Summary = WhichSummary | NeverSummary;

export type WhichEntry = Sealed<WhoAnswer>;
export type NeverEntry = Sealed<Have, Have>;
export type AnyEntry = Sealed<string, string>;
export type ConfSession = PartySession<ConfConfig, AnyStep, Summary>;

export type StampKind = 'funniest' | 'sweetest' | 'unhinged';
/** party-confessions.views/<sessionId>.<memberId>: written only by that member. */
export interface ViewDoc {
  /** Steps whose reveal I have seen. */
  watched?: number[];
  finishedAt?: number;
  stamp?: { step: number; kind: StampKind };
  /** Steps I put on the story list. */
  later?: number[];
}

/** party-confessions.titles/<titleId> */
export interface TitleDoc {
  cardId: string;
  holder: MemberId | 'both';
  text: string;
  prompt: string;
  firstSessionId?: string; firstAt?: number; mintedBy?: MemberId;
  /** sessionId -> when it was agreed there */
  sessions: Record<string, number>;
  keepsakeId?: string;
}

/** party-confessions.tallies/raft */
export interface Tallies {
  sessions: number;
  whichAnswered: number; whichAgreed: number; titles: number;
  neverAnswered: number; neverSame: number; called: number; discoveries: number;
  stories: number;
}

export function seatsOf(one: MemberId, other: MemberId): Seats {
  return one < other ? [one, other] : [other, one];
}
