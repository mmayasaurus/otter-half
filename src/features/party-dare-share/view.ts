// What to show and how to say it: pure functions of the documents.
import {
  MAX_ACTIVE, PHOTO_KEEP_DAYS, PHOTO_KEEP_GAMES, QUICK_MIN, STANDARD_MIN, SUGGEST_EVERY,
  type DsState, type Seat, type TurnEntry,
} from './game';
import type { Draft, DsMatch, Extra, Row, Signal } from './model';

const DAY = 86_400_000;
/** Finished games older than this are left alone by the settle pass. */
export const SETTLE_DAYS = 14;
export const MAX_DELETES = 30;

export type MatchLike = Pick<DsMatch, 'status' | 'state'>;

export type View =
  | { v: 'missing' }
  | { v: 'summary'; drifted: boolean }
  | { v: 'choose'; review?: TurnEntry; suggest: boolean }
  | { v: 'card'; draft: Draft; sending: boolean }
  | { v: 'signed'; entry: TurnEntry }
  | { v: 'waiting'; mine?: TurnEntry; review?: TurnEntry; first: boolean };

/** Over for both of us, whether or not the match document has been closed yet. */
export function isWrapped(match: Pick<DsMatch, 'status'>, signal?: Signal): boolean {
  return match.status !== 'active' || signal?.wrap !== undefined;
}

export function endedAt(match: Pick<DsMatch, 'finishedAt' | 'updatedAt'>, signal?: Signal): number {
  return signal?.wrap?.at ?? match.finishedAt ?? match.updatedAt;
}

const lastOf = (log: readonly TurnEntry[], pick: (e: TurnEntry) => boolean): TurnEntry | undefined =>
  [...log].reverse().find(pick);

export function viewOf(i: { match?: MatchLike; mySeat: Seat; signal?: Signal; draft?: Draft; justSigned?: number }): View {
  const { match, mySeat, draft } = i;
  if (!match) return { v: 'missing' };
  if (isWrapped(match, i.signal)) return { v: 'summary', drifted: match.status === 'abandoned' };
  const { state } = match;
  const last = state.log[state.log.length - 1];
  if (i.justSigned === state.n && last?.bottle && last.seat === mySeat) return { v: 'signed', entry: last };
  const theirs = last && last.seat !== mySeat ? last : undefined;
  if (state.next === mySeat) {
    if (draft && draft.turn === state.n + 1) return { v: 'card', draft, sending: draft.ready !== undefined };
    return { v: 'choose', ...(theirs ? { review: theirs } : {}), suggest: state.n >= SUGGEST_EVERY && state.n % SUGGEST_EVERY === 0 };
  }
  const mine = lastOf(state.log, (e) => e.seat === mySeat);
  const review = lastOf(state.log, (e) => e.seat !== mySeat);
  return { v: 'waiting', ...(mine ? { mine } : {}), ...(review ? { review } : {}), first: state.n === 0 };
}

export const rewardTier = (n: number): 'none' | 'quick' | 'standard' =>
  (n >= STANDARD_MIN ? 'standard' : n >= QUICK_MIN ? 'quick' : 'none');

const some = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
export const cardsLabel = (n: number): string => some(n, 'card', 'cards');

type Counts = Pick<DsState, 'n' | 'dares' | 'bottles'>;

/** "7 cards: 4 dares, 3 shares." Always about the two of us together, never per person. */
export function countLine(s: Counts): string {
  const dares = s.dares[0] + s.dares[1];
  const parts = [dares > 0 && some(dares, 'dare', 'dares'), s.n - dares > 0 && some(s.n - dares, 'share', 'shares')].filter(Boolean);
  return parts.length ? `${cardsLabel(s.n)}: ${parts.join(', ')}.` : `${cardsLabel(s.n)}.`;
}

export function summaryLines(s: Counts): string[] {
  const bottles = s.bottles[0] + s.bottles[1];
  return [countLine(s), ...(bottles > 0 ? [`${bottles} came by bottle.`] : [])];
}

// ---- the lobby -------------------------------------------------------------------------------------------------

export interface LobbyLists { ready: Row[]; atSea: Row[]; recent: Row[]; active: number; full: boolean }

export function lobbyLists(rows: readonly Row[], signals: ReadonlyMap<string, Signal>): LobbyLists {
  const open = rows.filter((r) => !isWrapped(r.match, signals.get(r.id))).sort((a, b) => b.match.updatedAt - a.match.updatedAt);
  const recent = rows
    .filter((r) => isWrapped(r.match, signals.get(r.id)) && r.match.state.n >= 1)
    .sort((a, b) => endedAt(b.match, signals.get(b.id)) - endedAt(a.match, signals.get(a.id)))
    .slice(0, 10);
  return {
    ready: open.filter((r) => r.match.state.next === r.mySeat),
    atSea: open.filter((r) => r.match.state.next !== r.mySeat),
    recent, active: open.length, full: open.length >= MAX_ACTIVE,
  };
}

/** Ids of every bottle that has been completed in some game. */
export function foundBottles(rows: readonly Row[]): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const r of rows) for (const e of r.match.state.log) if (e.bottle) ids.add(e.cardId);
  return ids;
}

// ---- the settle pass (spec 4.11) ------------------------------------------------------------------------------------

export type SettleAction = { do: 'putAway' | 'close' | 'finish'; id: string };

/** `receipts`: games already finished for me. */
export function settlePlan(rows: readonly Row[], signals: ReadonlyMap<string, Signal>, receipts: ReadonlySet<string>, now: number): SettleAction[] {
  const out: SettleAction[] = [];
  for (const { id, match, mySeat } of rows) {
    const signal = signals.get(id);
    if (match.status === 'active' && signal?.wrap && match.state.next === mySeat) {
      out.push({ do: match.state.n === 0 ? 'putAway' : 'close', id });
    }
    if (isWrapped(match, signal) && match.state.n >= 1 && !receipts.has(id) && now - endedAt(match, signal) < SETTLE_DAYS * DAY) {
      out.push({ do: 'finish', id });
    }
  }
  return out;
}

export type Chore =
  | { do: 'photo'; id: string; blobId: string }
  | { do: 'signal' | 'extra' | 'draft'; id: string };

/** What can be tidied away: old photos, documents whose game is gone, drafts nobody can use. Newest games keep all. */
export function housekeepingPlan(i: { rows: readonly Row[]; signals: ReadonlyMap<string, Signal>; extras: ReadonlyMap<string, Extra>;
  drafts: ReadonlyMap<string, Pick<Draft, 'turn'>>; me: string; now: number }): Chore[] {
  const chores: Chore[] = [];
  const known = new Map(i.rows.map((r) => [r.id, r]));
  const over = i.rows.filter((r) => isWrapped(r.match, i.signals.get(r.id)))
    .sort((a, b) => endedAt(b.match, i.signals.get(b.id)) - endedAt(a.match, i.signals.get(a.id)));
  over.forEach((r, rank) => {
    const old = i.now - endedAt(r.match, i.signals.get(r.id)) > PHOTO_KEEP_DAYS * DAY;
    if (!old && rank < PHOTO_KEEP_GAMES) return;
    for (const e of r.match.state.log) {
      const id = `${r.id}.${e.n}`;
      if (e.blobId && !i.extras.get(id)?.photoGone) chores.push({ do: 'photo', id, blobId: e.blobId });
    }
  });
  for (const id of i.signals.keys()) if (!known.has(id)) chores.push({ do: 'signal', id });
  for (const id of i.extras.keys()) if (!known.has(id.slice(0, id.lastIndexOf('.')))) chores.push({ do: 'extra', id });
  const tail = `.${i.me}`;
  for (const [id, draft] of i.drafts) {
    if (!id.endsWith(tail) || id === `new${tail}` || id === `one${tail}`) continue;
    const game = known.get(id.slice(0, -tail.length));
    if (!game || isWrapped(game.match, i.signals.get(game.id)) || draft.turn !== game.match.state.n + 1) chores.push({ do: 'draft', id });
  }
  return chores.slice(0, MAX_DELETES);
}
