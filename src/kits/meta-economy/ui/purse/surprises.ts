// The partner's wrapped gifts. Their receipts are private, but the purse is shared and just got lighter, so the list
// says as much as the wallet's own ledger does: "A surprise", and what it cost. Pure.
import { MODULE_ID } from '../../store';
import { t } from '../../strings';
import type { LedgerEntry } from '../../types';
import type { PurseLine } from '../../workers';

export function surprises(lines: readonly PurseLine[], memberId: string): LedgerEntry[] {
  const theirs = lines.filter((line) => line.by !== memberId).sort((a, b) => a.at - b.at);
  const backs = theirs.filter((line) => line.kind === 'grant' && line.reason === t('reason.gift.back'));
  const out: LedgerEntry[] = [];
  for (const line of theirs) {
    if (line.kind !== 'spend' || line.reason !== t('reason.gift')) continue;
    const i = backs.findIndex((back) => back.at >= line.at && back.feature === line.feature && back.shells === -line.shells);
    if (i >= 0) {
      backs.splice(i, 1);
      continue; // bought and taken back: the purse is as it was
    }
    out.push({
      id: `${MODULE_ID}.line.${line.id}`, at: line.at, by: line.by, device: '', kind: 'gift', currency: 'shells', amount: -line.shells, itemRef: '',
      moduleId: line.feature, state: 'done', undoUntil: 0, giftTo: memberId,
    });
  }
  return out;
}

/** Newest first. */
export const withSurprises = (entries: readonly LedgerEntry[], more: readonly LedgerEntry[]): LedgerEntry[] =>
  [...entries, ...more].sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
