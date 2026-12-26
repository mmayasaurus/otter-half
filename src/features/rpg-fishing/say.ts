// Every line on screen goes through here: names are cleaned, and a missing name has a friendly stand-in.
import { fmt } from '@/kits/rpg-ui';

export const say = (line: { t: string }, values: Record<string, string | number> = {}): string => fmt(line.t, values);
/** Longest inserted value 24 characters: a name. Titles of fish and spots are shorter than that by content rule. */
export const upper = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const an = (word: string): boolean => /^[aeiou]/i.test(word);
