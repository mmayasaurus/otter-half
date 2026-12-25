// Plain helpers of the purse screen. Pure.
import { dateLabel, joinList } from '@/core/copy';
import { DAY_MS, REWARDS } from '../../config';
import type { RepeatableDef } from '../../config';
import { isRepeatable } from '../../payout';
import { STRINGS, t } from '../../strings';
import type { GrantDoc, LedgerEntry, PairDoc, UnlockDef } from '../../types';

export const FAMILIES: readonly RepeatableDef['family'][] = ['care', 'ritual', 'play', 'tool', 'quest'];

/** My repeatable Shells of one day, by family; empty families are left out. */
export function shellsByFamily(grants: readonly GrantDoc[], memberId: string, day: string): { family: RepeatableDef['family']; shells: number }[] {
  const sums = new Map<RepeatableDef['family'], number>();
  for (const doc of grants) {
    if (!doc || doc.day !== day || doc.scope !== memberId || !isRepeatable(doc.key)) continue;
    const { family } = REWARDS[doc.key];
    sums.set(family, (sums.get(family) ?? 0) + doc.shells);
  }
  return FAMILIES.map((family) => ({ family, shells: sums.get(family) ?? 0 })).filter((row) => row.shells > 0);
}

/** What the two of us did for Pearls on a day, as nouns. */
export function pearlNouns(pairs: readonly PairDoc[], day: string): string[] {
  const out: string[] = [];
  for (const pair of pairs) {
    if (pair?.settled?.day !== day || pair.settled.pearls <= 0) continue;
    const noun = STRINGS[`noun.${pair.key}`];
    if (!out.includes(noun)) out.push(noun);
  }
  return out;
}

const midSentence = (title: string): string => (/^(A|An|The|More|Another|Matching|Collections|Table|Grown)\b/.test(title) ? title.charAt(0).toLowerCase() + title.slice(1) : title);

/** "A Pearl shelf, the weekly Tide Goal and the Cove dock open at Bond 5, or on Friday 2 January." */
export function comingUp(next: readonly UnlockDef[], createdAt: number, introduced: boolean): string {
  const first = next[0];
  if (!first) return t('next.done');
  const list = joinList(next.map((def, i) => (i === 0 ? def.title : midSentence(def.title))), { max: next.length });
  // "More furniture" and "Matching outfits" stay plural on their own; every other lone title is one thing.
  const n = next.length === 1 && !/s$|furniture$/.test(first.title) ? 1 : 2;
  const date = dateLabel(new Date(createdAt + first.day * DAY_MS), 'long');
  return introduced ? t('next.line', { list, n, level: first.level, date }) : t('next.line.early', { list, n, date });
}

export function ledgerVerb(entry: LedgerEntry, memberId: string): string {
  if (entry.undoneAt) return STRINGS['ledger.verb.undone'];
  if (entry.state === 'pending') return STRINGS['ledger.verb.pending'];
  if (entry.kind === 'pouch') {
    if (entry.pouch === 'opened') return STRINGS['ledger.verb.pouch.opened'];
    return entry.giftTo === memberId ? STRINGS['ledger.verb.pouch.waiting'] : STRINGS['ledger.verb.pouch.sent'];
  }
  if (entry.kind === 'lantern') return STRINGS['ledger.verb.lantern'];
  return entry.kind === 'gift' ? STRINGS['ledger.verb.gift'] : STRINGS['ledger.verb.spend'];
}

/** A closed pouch keeps its amount to itself for the person it is for. */
export const hidesAmount = (entry: LedgerEntry, memberId: string): boolean =>
  entry.kind === 'pouch' && entry.giftTo === memberId && entry.pouch !== 'opened';
