// Structural types for the Sandbar's pure model. The kit types (PartyGame, Keepsake, StoryOwed …) are
// assignable to these, so nothing in model/ imports a kit and every rule is testable on its own.

export type ModuleId = string;
export type MemberId = string;
export type DeepLink = string;

export type Family = 'talk' | 'quiz' | 'bluff' | 'create' | 'coop' | 'story' | 'out-and-about';
export type PaceLike = 'async' | 'live' | 'one-phone';
export type TonightSetting = 'together' | 'apart';

/** The slice of a play-kit `PartyGame` the Sandbar reads. */
export interface GameLike {
  id: ModuleId;
  title: string;
  pitch: string;
  glyph: string;
  family: Family;
  minutes: readonly [number, number];
  paces: readonly PaceLike[];
  best: 'together' | 'apart' | 'both';
  quick?: { label: string; mode: string; rounds: number };
  solo: boolean;
  priority: number;
}

/** A seeded generator as the Game kit hands it out (`rng(seed)`); only what the model uses. */
export interface RandLike {
  int(min: number, max: number): number;
  shuffle<T>(items: readonly T[]): T[];
  fork(label: string): RandLike;
}

// ---- the in-memory store (spec 5.3) -------------------------------------------------------------

export interface SessionRef { id: string; createdAt: number; quiet: boolean; status?: string }
export interface TurnRef { id: string; at: number; link: DeepLink }
export interface ModuleFeed {
  moduleId: ModuleId;
  forMe: SessionRef[];
  toReveal: SessionRef[];
  turns: TurnRef[];
  canBank: boolean;
}
export interface BottleFeed {
  deckId: string;
  moduleId: ModuleId;
  mineWaiting: number;
  mineFound: number;
  partnerWaiting: number;
}
export interface SandbarSnapshot {
  feeds: Record<ModuleId, ModuleFeed>;
  bottles: Record<string, BottleFeed>;
}

// ---- the shelf ----------------------------------------------------------------------------------

export interface KeepsakeLike {
  id: string;
  moduleId: ModuleId;
  kind: string;
  title: string;
  createdAt: number;
  by: readonly MemberId[];
  preview: { text?: string; drawing?: string; blobId?: string; glyph?: string };
  link: DeepLink;
}

/** `party-sandbar.hearts/{keepsakeId}` */
export interface HeartDoc {
  by?: Partial<Record<MemberId, number | null>>;
  posted?: true;
}

export interface StampLike { to: MemberId; stamp: string; label: string; moduleId: ModuleId; at: number }

export interface StoryLike {
  id: string;
  text: string;
  owedBy?: MemberId;
  moduleId: ModuleId;
  createdAt: number;
  toldAt?: number;
}
