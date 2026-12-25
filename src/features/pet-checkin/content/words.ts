// Feeling words (spec 6.2): 15 per state, plain and everyday. The id is the word itself, hyphenated.
import type { SeaState } from '../types';

export const WORDS: Record<SeaState, string[]> = {
  sparkling: [
    'excited', 'playful', 'proud', 'hopeful', 'curious', 'energised', 'delighted', 'giddy', 'inspired', 'confident',
    'thankful', 'amused', 'eager', 'bold', 'fizzy',
  ],
  still: [
    'calm', 'content', 'cosy', 'rested', 'peaceful', 'relieved', 'tender', 'safe', 'grateful', 'unhurried', 'mellow',
    'settled', 'soft', 'at-ease', 'quietly-glad',
  ],
  choppy: [
    'stressed', 'frazzled', 'irritated', 'worried', 'restless', 'overwhelmed', 'on-edge', 'frustrated', 'angry',
    'jittery', 'rushed', 'tangled', 'prickly', 'wound-up', 'crowded',
  ],
  foggy: [
    'tired', 'drained', 'flat', 'low', 'heavy', 'blue', 'weary', 'numb', 'stuck', 'discouraged', 'disconnected',
    'unsure', 'hollow', 'sluggish', 'wistful',
  ],
};

const BANK = new Set(Object.values(WORDS).flat());

/** What to print for a stored word: a bank id loses its hyphens, anything else is the person's own word. */
export function wordLabel(word: string | undefined, custom?: boolean): string {
  if (!word) return '';
  return !custom && BANK.has(word) ? word.replace(/-/g, ' ') : word;
}

/** Trim, collapse spaces, cap at 24 characters. Empty string when nothing usable is left. */
export function cleanCustomWord(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 24).trim();
}
