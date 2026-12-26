// Pure rules of the vouch loop: who may ask for what, and what the asker is told afterwards.
import type { LexiconEntry, MemberId, Word } from '@/kits/word-kit';
import { copy } from './copy';

const DAY_MS = 86_400_000;
/** A declined word can be asked again after this long (stricter than word-kit's own 24 hours). */
export const REASK_AFTER_MS = 7 * DAY_MS;
/** One member's undecided asks at a time. */
export const MAX_PENDING_ASKS = 5;
/** How long a verdict can be undone before it is saved. */
export const UNDO_MS = 4000;

export type AskState =
  | { state: 'askable' }
  | { state: 'pending' }
  /** my partner asked about it: the verdict is mine */
  | { state: 'yours' }
  | { state: 'declined'; days: number; byMe: boolean }
  | { state: 'full' }
  | { state: 'no-partner' }
  | { state: 'vouched' };

export function askState(
  word: Word,
  ctx: { entries: readonly LexiconEntry[]; meId: MemberId; hasPartner: boolean; nowMs: number },
): AskState {
  if (!ctx.hasPartner) return { state: 'no-partner' };
  const entry = ctx.entries.find((e) => e.word === word);
  if (entry?.status === 'vouched') return { state: 'vouched' };
  if (entry?.status === 'asked') return { state: entry.askedBy === ctx.meId ? 'pending' : 'yours' };
  if (entry?.status === 'declined') {
    const wait = (entry.decidedAt ?? entry.askedAt) + REASK_AFTER_MS - ctx.nowMs;
    // word-kit records who decided; before that field existed the asker's partner was the only one who could.
    const byMe = entry.decidedBy ? entry.decidedBy === ctx.meId : entry.askedBy !== ctx.meId;
    if (wait > 0) return { state: 'declined', days: Math.ceil(wait / DAY_MS), byMe };
  }
  const mine = ctx.entries.filter((e) => e.status === 'asked' && e.askedBy === ctx.meId).length;
  return mine >= MAX_PENDING_ASKS ? { state: 'full' } : { state: 'askable' };
}

/**
 * What an unknown word's toast says, and which button it carries. `canVouch` is word-kit's own opinion of the word;
 * the reasons why not (waiting, declined, five asks out) are this kit's to explain.
 */
export function unknownLine(
  word: Word | null,
  ctx: { ask: AskState; partnerName: string; canVouch: boolean },
): { text: string; action: 'ask' | 'decide' | null } {
  const { ask, partnerName, canVouch } = ctx;
  switch (ask.state) {
    case 'yours':
      return { text: copy.toast.unknownYours(partnerName), action: 'decide' };
    case 'pending':
      return { text: copy.toast.unknownAsked(partnerName), action: null };
    case 'declined':
      return { text: copy.vouch.declined(ask.byMe ? copy.vouch.you : partnerName, ask.days), action: null };
    case 'full':
      return { text: canVouch ? copy.vouch.full(partnerName) : copy.toast.unknownPlain, action: null };
    case 'askable':
      return canVouch ? { text: copy.toast.unknown(word), action: 'ask' } : { text: copy.toast.unknownPlain, action: null };
    // Vouched, yet not accepted: this game does not count the Raft's own words.
    case 'vouched':
    case 'no-partner':
      return { text: copy.toast.unknownPlain, action: null };
  }
}

/** Verdicts on my asks that I have not been told about yet, oldest first. */
export function unseenDecisions(entries: readonly LexiconEntry[], meId: MemberId, lastSeenAt: number): LexiconEntry[] {
  return entries
    .filter((e) => e.askedBy === meId && e.status !== 'asked' && (e.decidedAt ?? 0) > lastSeenAt)
    .sort((a, b) => (a.decidedAt ?? 0) - (b.decidedAt ?? 0));
}

/** One line for any number of verdicts; null when there are none. */
export function decisionMessage(decided: readonly LexiconEntry[], partnerName: string): string | null {
  if (decided.length === 0) return null;
  const yes = decided.filter((e) => e.status === 'vouched');
  const no = decided.length - yes.length;
  if (decided.length === 1) {
    return yes.length
      ? copy.decision.vouchedOne(partnerName, decided[0].word)
      : copy.decision.declinedOne(partnerName, decided[0].word);
  }
  if (yes.length === 0) return copy.decision.declinedMany(partnerName, no);
  return `${copy.decision.vouchedMany(partnerName, yes.length)}${no ? copy.decision.andPassed(no) : ''}.`;
}
