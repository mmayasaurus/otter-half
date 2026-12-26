// The kit's hooks. Each one reads the engine fresh whenever a document, the clock or the live inputs moved.
import { useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import type { DayKey, MemberId, RaftDayCardData, ReactionId, ReportCard, SeasonId, TideReport } from './types';
import { EngineContext, getEngine, type Engine } from './engine';
import { openKey, type RecapStore, type ReportStatus } from './store';
import { fillCard } from './logic/cards';

export function useEngine(): Engine {
  return useContext(EngineContext) ?? getEngine();
}
/** The store, re-rendering this component on every change. */
export function useStore(): { store: RecapStore; version: number } {
  const { store } = useEngine();
  const version = useSyncExternalStore(store.subscribe, store.version);
  return { store, version };
}
export const useSeasonTint = (): SeasonId | null => useStore().store.live().season;

export interface TideReportState {
  status: ReportStatus;
  report: TideReport | null;
  reactions: Record<MemberId, ReactionId>;
  /** Already in the Logbook, by either of us; never says who. */
  kept: boolean;
  /** Its page in the Logbook, once that is made. */
  cardId?: string;
  /** I have opened it. Private to me. */
  opened: boolean;
  /** Does nothing while the report is provisional. */
  react(r: ReactionId | null): Promise<void>;
  /** Safe to repeat; waits on this phone while the report is provisional. */
  keep(): Promise<void>;
  markOpened(): void;
}

export function useTideReportState(week?: string): TideReportState {
  const { store, version } = useStore();
  const view = useMemo(() => {
    const v = store.reportView(week);
    if (!v.report) return v;
    const names = store.names();
    const { moment, number, suggestion } = v.report;
    const report = { ...v.report, moment: fillCard(moment, names), number: fillCard(number, names), suggestion: fillCard(suggestion, names) };
    return { ...v, report };
    // `version` stands for everything the store read
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, version, week]);
  const id = view.week;
  const react = useCallback(async (r: ReactionId | null) => (id ? store.react(id, r) : undefined), [store, id]);
  const keep = useCallback(async () => (id ? store.keep(id) : undefined), [store, id]);
  const markOpened = useCallback(() => {
    if (id) void store.markOpened(openKey.report(id));
  }, [store, id]);
  const { status, report, reactions, kept, cardId, opened } = view;
  return { status, report, reactions, kept, cardId, opened, react, keep, markOpened };
}

/** The report with names filled; null while loading, when skipped or absent. Default: the most recent due week. */
export function useTideReport(week?: string): TideReport | null {
  return useTideReportState(week).report;
}

/** Ready reports, newest first. */
export function useReportList(): { week: string; reportDay: DayKey; from: DayKey; to: DayKey; kept: boolean }[] {
  const { store, version } = useStore();
  return useMemo(
    () => store.readyReports().map(({ week, reportDay, from, to, kept }) => ({ week, reportDay, from, to, kept: Boolean(kept) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, version],
  );
}

export interface RaftDayCardState {
  status: 'loading' | 'none' | 'ready';
  card: RaftDayCardData | null;
  reactions: Record<MemberId, ReactionId>;
  /** Its page in the Logbook, once that is made. */
  cardId?: string;
  opened: boolean;
  react(r: ReactionId | null): Promise<void>;
  markOpened(): void;
}
/** Our card for a Raft Day, by default the latest. The day itself, its question and answers: useRaftDay of @/core/almanac. */
export function useRaftDayCard(month?: string): RaftDayCardState {
  const { store } = useStore();
  const { status, doc, opened } = store.raftDayView(month);
  const id = doc?.month;
  const react = useCallback(async (r: ReactionId | null) => (id ? store.reactRaftDay(id, r) : undefined), [store, id]);
  const markOpened = useCallback(() => {
    if (id) void store.markOpened(openKey.raftDay(id));
  }, [store, id]);
  return { status, card: doc?.card ?? null, reactions: doc?.reactions ?? {}, cardId: doc?.cardId, opened, react, markOpened };
}

export function useReportSettings(): {
  dow: number; weekly: boolean; set(p: { dow?: number; weekly?: boolean }): Promise<void>;
} {
  const { store } = useStore();
  return { ...store.settings(), set: store.setSettings };
}

/** My three cards while a welcome-back moment is active, else null. */
export function useAshoreCards(): ReportCard[] | null {
  const { store, version } = useStore();
  return useMemo(() => {
    const view = store.ashoreView();
    return view ? view.cards.map((card) => fillCard(card, store.names())) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, version]);
}

/** Private to me; on by default. */
export function useWelcomeBackSetting(): [boolean, (on: boolean) => void] {
  const { store } = useStore();
  return [store.welcomeBack(), (on) => void store.setWelcomeBack(on)];
}
