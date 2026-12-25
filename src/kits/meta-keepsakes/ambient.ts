// What only hooks can tell the Logbook: levels, days, the platform's play records, my setting (spec 4.2, 4.7).
import { useMemo } from 'react';
import { useTideChart } from '@/core/days';
import { useLedger, useUnlock } from '@/core/rewards';
import type { LedgerEntry } from '@/core/rewards';
import { useSpace } from '@/core/sdk';
import { stats, useMySetting, useRecentlyPlayed, useStats, useWallet } from '@/core/services';
import type { StatsData } from '@/core/services';
import { KIT, UNLOCKS } from './config';
import { dev } from './dev.flags';
import type { Ambient, CoreRecord } from './kitdb';
import { appPorts } from './ports';

export const TOASTS_SETTING = `${KIT}.toasts`;

export interface CoreRow {
  plays: number;
  wins: number;
  bestScore: number | null;
  vs: { plays: number; done: number };
}
const rowOf = (s: StatsData): CoreRow => ({
  plays: s.plays, wins: s.wins, bestScore: s.bestScore, vs: { plays: s.vs.partner.plays, done: s.vs.partner.done },
});

/** Both partners' records of one module as one picture. */
export function coreRecord(rows: Readonly<Record<string, CoreRow>>, vsWins: Record<string, number>, draws: number): CoreRecord {
  const each = <T,>(pick: (row: CoreRow) => T | null): Record<string, T> =>
    Object.fromEntries(Object.entries(rows).map(([id, row]) => [id, pick(row)]).filter(([, v]) => v !== null)) as Record<string, T>;
  const list = Object.values(rows);
  const decided = draws + Object.values(vsWins).reduce((a, b) => a + b, 0);
  return {
    plays: each((r) => r.plays),
    wins: each((r) => r.wins),
    best: each((r) => r.bestScore),
    vsWins,
    draws,
    // Both phones record the same game; one of them may still be at sea.
    together: Math.max(decided, ...list.map((r) => r.vs.plays)),
    coop: Math.max(0, ...list.map((r) => r.vs.done)),
  };
}

/** Pouches left and opened, per member. Item gifts stay the buyer's secret and never reach the shared ledger. */
export function countPouches(entries: readonly Pick<LedgerEntry, 'kind' | 'state' | 'undoneAt' | 'by' | 'giftTo' | 'pouch'>[]): Ambient['pouches'] {
  const sent: Record<string, number> = {};
  const opened: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.kind !== 'pouch' || entry.state !== 'done' || entry.undoneAt) continue;
    sent[entry.by] = (sent[entry.by] ?? 0) + 1;
    if (entry.pouch === 'opened' && entry.giftTo) opened[entry.giftTo] = (opened[entry.giftTo] ?? 0) + 1;
  }
  return { sent, opened };
}

export function useAmbient(): Ambient {
  const space = useSpace();
  const wallet = useWallet();
  const tide = useTideChart();
  const played = useRecentlyPlayed(1000);
  const statsLoading = useStats(KIT).loading;
  const ledger = useLedger();
  const sets = useUnlock(UNLOCKS.sets);
  const keystones = useUnlock(UNLOCKS.keystones);
  const firstSeason = useUnlock(UNLOCKS.firstSeason);
  const [toasts] = useMySetting(TOASTS_SETTING, true);

  const core = useMemo(() => {
    const out: Record<string, CoreRecord> = {};
    const who = appPorts.who();
    if (!who) return out;
    const partner = who.members.find((id) => id !== who.me);
    for (const { feature } of played) {
      const { me, partner: them, h2h } = stats.get(feature);
      out[feature] = coreRecord(
        { [who.me]: rowOf(me), ...(partner ? { [partner]: rowOf(them) } : {}) },
        { [who.me]: h2h.me, ...(partner ? { [partner]: h2h.partner } : {}) },
        h2h.draws,
      );
    }
    return out;
  }, [played]);

  const pouches = useMemo(() => countPouches(ledger), [ledger]);
  const open = { sets: dev.reveal || sets.open, keystones: dev.reveal || keystones.open, firstSeason: firstSeason.open };
  return {
    ready: Boolean(space) && !wallet.loading && !tide.loading && !statsLoading,
    togetherDays: tide.togetherDays,
    bondLevel: wallet.level,
    toasts,
    open,
    core,
    pouches,
  };
}
