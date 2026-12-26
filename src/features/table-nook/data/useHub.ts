// Everything the four tabs show, derived once and shared through a context. No tab reads a collection of its own.
import { createContext, useContext, useMemo } from 'react';
import { useFeatures } from '@/core/registry';
import { useConnection, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { TABLE_CATALOG, stablePlayers } from '@/kits/table-core-kit';
import type { CatalogEntry, ModuleId, ResultRecord } from '@/kits/table-core-kit';
import { allRecords } from '../logic/records';
import type { GameRecord } from '../logic/records';
import { stamps } from '../logic/passport';
import type { Stamp } from '../logic/passport';
import { visibleEntries } from '../logic/shelf';
import type { MatchRow } from '../logic/matches';
import { usePicks } from './picks';
import type { Picks } from './picks';
import { useTableData } from './source';
import type { ReadState } from './source';

export type Pair = readonly [Member, Member];

export interface Hub {
  me: Member;
  partner: Member | null;
  /** Whoever boarded first is ●, on both phones and in every record. Null until there are two. */
  pair: Pair | null;
  names: Record<string, string>;
  online: boolean;
  /** The registry is still reading which games this build has. */
  shelfLoading: boolean;
  entries: CatalogEntry[];
  installed: ReadonlySet<string>;
  iconOf(game: ModuleId): string;
  titleOf(game: ModuleId): string;
  rows: MatchRow[];
  results: ResultRecord[];
  records: ReadonlyMap<ModuleId, GameRecord>;
  stamps: Record<ModuleId, Stamp>;
  reads: ReadState;
  retry(): void;
  mine: Picks;
  theirs: Picks;
  picksLoading: boolean;
  quietCards: boolean;
  setQuietCards(on: boolean): Promise<void>;
  layout: 'tiles' | 'list';
  setLayout(layout: 'tiles' | 'list'): Promise<void>;
  /** Things that happen or stay open once per visit. Not state: changing them draws nothing. */
  visit: { settled: boolean; shelfOpen: boolean };
}

const NO_RECORDS: ReadonlyMap<ModuleId, GameRecord> = new Map();
const NO_STAMPS: Record<ModuleId, Stamp> = {};

export function useHubData(visit: Hub['visit']): Hub {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { features, loading: shelfLoading } = useFeatures();
  const [layout, setLayout] = useMySetting<'tiles' | 'list'>('table-nook.layout', 'tiles');
  const [quietCards, setQuietCards] = useMySetting<boolean>('table-nook.quietCards', true);

  const { installed, icons } = useMemo(() => {
    const shown = features.filter((f) => f.status !== 'hidden');
    return { installed: new Set(shown.map((f) => f.id)), icons: new Map(shown.map((f) => [f.id, f.icon])) };
  }, [features]);
  const entries = useMemo(() => visibleEntries(TABLE_CATALOG, installed), [installed]);
  const { rows, results, state, retry } = useTableData(installed);
  const { mine, theirs, loading: picksLoading } = usePicks(me.id, partner?.id ?? null);

  const pair = useMemo((): Pair | null => (partner ? (stablePlayers(me, partner)[0] === me.id ? [me, partner] : [partner, me]) : null), [me, partner]);
  const derived = useMemo(
    () => (pair ? { records: allRecords(results, [pair[0].id, pair[1].id]), stamps: stamps(results, entries) } : { records: NO_RECORDS, stamps: NO_STAMPS }),
    [results, entries, pair],
  );

  return useMemo(
    () => ({
      me, partner, pair, online, shelfLoading, entries, installed, rows, results, mine, theirs, picksLoading, quietCards, setQuietCards, retry, visit,
      reads: state, records: derived.records, stamps: derived.stamps, setLayout,
      layout: layout === 'list' ? 'list' : 'tiles',
      names: Object.fromEntries((partner ? [me, partner] : [me]).map((m) => [m.id, m.name])),
      iconOf: (game) => icons.get(game) ?? '🪵',
      titleOf: (game) => TABLE_CATALOG.find((e) => e.id === game)?.title ?? 'Table game',
    }),
    [
      me, partner, pair, online, shelfLoading, entries, installed, rows, results, mine, theirs, picksLoading, quietCards, setQuietCards, retry, visit,
      state, derived, setLayout, layout, icons,
    ],
  );
}

export const HubContext = createContext<Hub | null>(null);

export function useHub(): Hub {
  const hub = useContext(HubContext);
  if (!hub) throw new Error('useHub() works only inside the Driftwood Table');
  return hub;
}
