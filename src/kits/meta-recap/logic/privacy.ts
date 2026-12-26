// What may and may not reach a recap (spec 4.9). Every composer runs its own feed input through isReportable, so a
// caller that forgets to filter cannot leak.
import type { MemberId, RecapFeedItem } from '../types';
import { RECAP_CONFIG } from '../config';

const { excludeKindPrefixes, excludeModules, gatedKindPrefixes } = RECAP_CONFIG.moment;
const startsWithAny = (text: string, prefixes: readonly string[]): boolean => prefixes.some((p) => text.startsWith(p));

/** False for purchases, gifts, surprises, repair tools, journals, moods, recaps themselves, and hidden modules. */
export function isReportable(item: RecapFeedItem, hiddenModules: readonly string[] = []): boolean {
  if (startsWithAny(item.kind, excludeKindPrefixes)) return false;
  if ((excludeModules as readonly string[]).includes(item.moduleId)) return false;
  return !hiddenModules.includes(item.moduleId);
}

/** A personal topic of one partner, told by its kind: catches posts that never went through the share gate. */
export function deriveGated(kind: string, actorCount: number, raft: boolean): boolean {
  return !raft && actorCount === 1 && startsWithAny(kind, gatedKindPrefixes);
}

/** Done as a pair: a Raft moment, or one that names every member. */
export function isTogether(item: RecapFeedItem, members: readonly MemberId[]): boolean {
  return item.raft || (members.length > 1 && members.every((m) => item.actorIds.includes(m)));
}

/** Attribution that is allowed: who a moment is about, and who reacted. */
const ATTRIBUTION_FIELDS = new Set(['actorIds', 'reactions']);

/** Member ids and names that appear anywhere else in a composer's output. Empty means clean. */
export function findMemberLeaks(output: unknown, members: readonly MemberId[], names: readonly string[]): string[] {
  const text = JSON.stringify(output, (key, value: unknown) => (ATTRIBUTION_FIELDS.has(key) ? undefined : value)) ?? '';
  const clean = text.split('{actors}').join('');
  return [...members, ...names].filter((needle) => needle !== '' && clean.includes(needle));
}

const COMPARISON =
  /\b(?:missed|catch up|down from|up from|best week|worst|less than|more than|hasn't|haven't|didn't|while you were gone)\b|\bit's been \d+|\b\d+ days? (?:ago|away)\b/i;

/** Sentences a recap must never say: absence counted, one week held against another, one partner against the other. */
export function findForbiddenPhrases(lines: readonly string[], names: readonly string[] = []): string[] {
  return lines.filter((line) => COMPARISON.test(line) || countsPerMember(line, names));
}

/** "Ana played 9 rounds": a member's name in the same clause as a figure. */
function countsPerMember(line: string, names: readonly string[]): boolean {
  return line.split(/[,.;]/).some((clause) => /\d/.test(clause) && names.some((n) => n !== '' && clause.includes(n)));
}
