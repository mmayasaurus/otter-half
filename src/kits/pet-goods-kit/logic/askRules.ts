// Which asks are alive and who sees them (spec 4.6). Pure.
import type { Ask, ItemId, MemberId } from '../types';
import { ASK_LAPSE, ASK_LATER_SHOWN, HOLD_TTL } from './docs';
import type { AskDoc, Row } from './docs';

/** An approval that was cut short counts as open again after ten minutes; an old open ask lapses. */
export function askState(a: AskDoc, now: number): Ask['state'] | 'approving' | 'lapsed' {
  const state = a.state === 'approving' && now - (a.stateAt ?? a.at) > HOLD_TTL ? 'open' : a.state;
  return state === 'open' && now - a.at > ASK_LAPSE ? 'lapsed' : state;
}

export function toAsk(row: Row<AskDoc>, now: number): Ask {
  const a = row.data;
  const s = askState(a, now);
  const out: Ask = {
    id: row.id, by: a.by, itemId: a.itemId, for: a.for, pearls: a.pearls, at: a.at,
    state: s === 'approving' ? 'open' : s === 'lapsed' ? 'withdrawn' : s,
  };
  if (a.variant) out.variant = a.variant;
  return out;
}

export const openAsks = (rows: readonly Row<AskDoc>[], now: number): Row<AskDoc>[] =>
  rows.filter((r) => { const s = askState(r.data, now); return s === 'open' || s === 'approving'; });

export function openAskFor(rows: readonly Row<AskDoc>[], itemId: ItemId, now: number, variant?: string): Row<AskDoc> | undefined {
  return openAsks(rows, now).find((r) => r.data.itemId === itemId && (r.data.variant ?? '') === (variant ?? ''));
}

export function askLists(rows: readonly Row<AskDoc>[], me: MemberId, now: number): { incoming: Ask[]; outgoing: Ask[] } {
  const byAge = (a: Ask, b: Ask): number => a.at - b.at || (a.id < b.id ? -1 : 1);
  const open = openAsks(rows, now);
  const later = rows.filter((r) => r.data.by === me && r.data.state === 'later' && now - (r.data.stateAt ?? r.data.at) < ASK_LATER_SHOWN);
  return {
    incoming: open.filter((r) => r.data.by !== me).map((r) => toAsk(r, now)).sort(byAge),
    outgoing: [...open.filter((r) => r.data.by === me), ...later].map((r) => toAsk(r, now)).sort(byAge),
  };
}

/** When the lists change by themselves next (a "later" card leaving, a lapse, a stuck approval). */
export function nextAskChange(rows: readonly Row<AskDoc>[], now: number): number | null {
  let next: number | null = null;
  for (const { data: a } of rows) {
    const at = a.state === 'later' ? (a.stateAt ?? a.at) + ASK_LATER_SHOWN
      : a.state === 'approving' ? (a.stateAt ?? a.at) + HOLD_TTL
        : a.state === 'open' ? a.at + ASK_LAPSE : null;
    if (at !== null && at >= now && (next === null || at < next)) next = at;
  }
  return next === null ? null : next + 1;
}
