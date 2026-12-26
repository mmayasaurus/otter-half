// What to say about a word somebody wants to put forward (spec 4.9).
import { checkWord } from '@/kits/word-kit';
import type { Dictionary, Word } from '@/kits/word-kit';

/** The length of the core dictionary: outside it nobody could tell whether a word is already valid. */
export const PROPOSAL = { minLength: 3, maxLength: 8 } as const;

export type Proposal =
  | { plan: 'empty' | 'letters' | 'short' | 'long' }
  | { plan: 'vouched' | 'base' | 'ask'; word: Word };

export function planProposal(raw: string, dict: Dictionary): Proposal {
  if (raw.trim() === '') return { plan: 'empty' };
  const result = checkWord(dict, raw, PROPOSAL);
  if (result.ok) return { plan: result.tier === 'lexicon' ? 'vouched' : 'base', word: result.word };
  if (result.reason === 'too-short') return { plan: 'short' };
  if (result.reason === 'too-long') return { plan: 'long' };
  if (result.reason === 'unknown' && result.word !== null) return { plan: 'ask', word: result.word };
  return { plan: 'letters' };
}
