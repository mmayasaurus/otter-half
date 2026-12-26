// Shapes of everything Squid Ink stores (spec section 5).
import type { PuzzleMail } from '@/kits/word-duo-kit';
import type { SealedPhrase } from '@/kits/word-kit';
import type { CipherPuzzle } from '@/kits/word-puzzle-kit';

export type SealKind = 'tide' | 'cipher';

export interface InkPubBase {
  v: 1;
  /** for "41 letters" in lists */
  letters: number;
  hint?: string;
  /** the original has marks the solver's phone cannot rebuild */
  accents?: true;
  swap?: { id: string; first: boolean };
}
export type TidePub = InkPubBase & { seal: 'tide'; sealed: SealedPhrase; shown: string[]; caps: number[] };
export type CipherPub = InkPubBase & { seal: 'cipher'; puzzle: CipherPuzzle };
export type InkPub = TidePub | CipherPub;
/** `type`, not `interface`: the mail kit wants plain JSON. `key` is set for ciphers. */
export type InkSecret = { text: string; key?: string };
export type InkMail = PuzzleMail<InkPub>;

export interface InkResult {
  v: 1;
  seal: SealKind;
  marks?: number;
  ms: number;
  gifts: number;
  otter: number;
  ideas: number;
}

/** A gifted letter; `c` is the cipher letter it belongs to. */
export type LetterGift = { p: string; c?: string };

export interface Paw { e: string; t?: string }

/** word-squid-ink.progress/<mailId>, written by the solver only. */
export interface ProgressDoc {
  v: 1;
  by: string;
  /** letter -> order tried, from 1 */
  tries?: Record<string, number>;
  otter?: Record<string, 1>;
  /** cipher letter -> plain letter */
  map?: Record<string, string>;
  ms?: number;
  ideas?: number;
  askedAt?: number;
  paw?: Paw | null;
  /** the solver's phone has counted this note for the Keystone */
  counted?: 1;
}

export interface DraftDoc {
  v: 1;
  text: string;
  seal?: SealKind;
  /** letters given beyond the least the seal needs */
  start?: number;
  title?: string;
  hint?: string;
  swap?: boolean;
  at: number;
}

export interface SoloDone { d: string; n: number; at?: number }
export interface SoloDoc {
  v: 1;
  /** 't.<lineId>' or 'c.<lineId>' */
  done?: Record<string, SoloDone>;
  /** the same keys -> when the line last got away */
  lost?: Record<string, number>;
}
export interface SoloNowDoc {
  v: 1;
  line: string;
  tries?: Record<string, number>;
  otter: string[];
  map?: Record<string, string>;
  ms: number;
  ideas: number;
  /** set once the line has ended, and been recorded; 'gone' = let go */
  over?: 'solved' | 'lost' | 'gone';
}

export type Pack = 'dry' | 'warm' | 'otter';
export interface Line { id: string; pack: Pack; text: string; hint: string }
