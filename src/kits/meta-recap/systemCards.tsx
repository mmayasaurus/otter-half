// The home cards as hooks, for a home that takes `configureHome({ systemCards })`.
import type { HomeCard } from './types';
import { FIRST_SEASON_ID, RECAP_CONFIG } from './config';
import { useStore } from './hooks';
import { openKey } from './store';
import { FirstSeasonTile, RaftDayTile, ReportTile } from './ui/HomeTiles';

const { priority } = RECAP_CONFIG.home;
function useReportHomeCard(): HomeCard | null {
  const week = useStore().store.homeReport()?.week;
  return week ? { id: openKey.report(week), priority: priority.report, dismissible: true, render: () => <ReportTile bare /> } : null;
}
function useRaftDayHomeCard(): HomeCard | null {
  const month = useStore().store.homeRaftDay()?.month;
  return month ? { id: openKey.raftDay(month), priority: priority.raftDay, dismissible: true, render: () => <RaftDayTile bare /> } : null;
}
function useFirstSeasonHomeCard(): HomeCard | null {
  const show = useStore().store.homeFirstSeason() !== null;
  return show ? { id: FIRST_SEASON_ID, priority: priority.firstSeason, dismissible: true, render: () => <FirstSeasonTile bare /> } : null;
}

/** For a home that takes cards as hooks instead of rendering the shell slot 'home.cards'. Use one of the two, never both. */
export const recapSystemCards: readonly (() => HomeCard | null)[] = [useRaftDayHomeCard, useFirstSeasonHomeCard, useReportHomeCard];
