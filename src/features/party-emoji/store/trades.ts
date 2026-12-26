// Trades: one small shared document that frames ordinary glyphs (spec 4.10).
import { useMemo } from 'react';
import { ConflictError, db, newId, now, useCollection, useConnection } from '@/core/sdk';
import { finishPlay } from '@/kits/party-play-kit';
import type { PartyLaunch } from '@/kits/party-play-kit';
import { COLL, DAY_MS, ID, KEEP_SET_DAYS, TRADE_EACH_DEFAULT } from '../config';
import { tradeSummary } from '../logic/trade';
import type { TradeSlot } from '../logic/trade';
import type { GlyphRound, MemberId, TradeSet } from '../logic/types';
import { takeBack } from './rounds';

export interface TradeRow { id: string; set: TradeSet }
export const tradesNow = (): TradeRow[] =>
  db.list<TradeSet>(COLL.sets).filter((d) => d.data?.v === 1).map((d) => ({ id: d.id, set: d.data }));

export function useTrades(): { loading: boolean; trades: TradeRow[] } {
  const { docs, loading } = useCollection<TradeSet>(COLL.sets);
  return useMemo(() => ({
    loading, trades: docs.filter((d) => d.data?.v === 1).map((d) => ({ id: d.id, set: d.data })),
  }), [docs, loading]);
}
export function useTrade(id: string): { status: 'loading' | 'ready' | 'missing'; set?: TradeSet } {
  const { trades, loading } = useTrades();
  const { online, syncing } = useConnection();
  const set = trades.find((s) => s.id === id)?.set;
  return { status: set ? 'ready' : loading || (online && syncing) ? 'loading' : 'missing', set };
}

export const isUnderWay = (s: TradeSet, at: number): boolean => s.status === 'open' && at - s.createdAt < KEEP_SET_DAYS * DAY_MS;
export const openTrade = (trades: readonly TradeRow[], at: number): TradeRow | undefined =>
  trades.filter((t) => isUnderWay(t.set, at)).sort((a, b) => b.set.createdAt - a.set.createdAt)[0];

/** Creates a trade, or answers with the one that is there already. `created` tells which. */
export async function startTrade(p: { me: MemberId; id?: string; each?: 1 | 2 | 3; launch?: PartyLaunch; cats?: string[] }): Promise<{ id: string; created: boolean }> {
  await db.load(COLL.sets);
  if (!p.id) {
    const open = openTrade(tradesNow().filter((t) => !t.set.launch), now());
    if (open) return { id: open.id, created: false };
  }
  const id = p.id ?? newId();
  if (db.get(COLL.sets, id)) return { id, created: false };
  const set: TradeSet = {
    v: 1, each: p.each ?? TRADE_EACH_DEFAULT, createdBy: p.me, createdAt: now(), status: 'open',
    ...(p.launch ? { launch: p.launch } : {}), ...(p.cats?.length ? { cats: p.cats } : {}),
  };
  try {
    await db.set(COLL.sets, id, set, { ifRev: 0 });
    return { id, created: true };
  } catch (e) {
    if (e instanceof ConflictError) return { id, created: false };
    throw e;
  }
}

export const endTrade = (id: string): Promise<unknown> => db.merge(COLL.sets, id, { status: 'done', early: true });

/** Both phones do this when they show the summary: close the trade, and hand its line back to Moonpath. */
export async function closeTrade(id: string, set: TradeSet, slots: readonly TradeSlot[], people: MemberId[]): Promise<void> {
  if (set.status !== 'done') await db.merge(COLL.sets, id, { status: 'done' });
  const { stars, line } = tradeSummary(slots);
  await finishPlay({ id, moduleId: ID, ...(set.launch ? { launch: set.launch } : {}) }, {
    tier: 'none', mode: 'trade', outcome: { kind: 'coop', stars }, participants: people, feed: null, summaryLine: line,
  });
}

/** Two phones of one person sent the same slot: the later one is called off by its maker. */
export async function callOffTwins(extra: readonly GlyphRound[]): Promise<void> {
  for (const r of extra) if (r.iMade && r.status === 'active') await takeBack(r.id);
}
