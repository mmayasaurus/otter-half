// The door to every screen under /almanac.
import { type ReactElement, useEffect } from 'react';
import { go, matchPath, useNav } from '@/core/nav';
import { DaysScreen } from './DaysScreen';
import { OnePathScreen, PathsScreen } from './PathScreens';
import { RaftDayScreen, RaftDaysScreen } from './RaftDayScreens';
import { YearScreen } from './YearScreen';

export default function AlmanacScreen(): ReactElement {
  const path = useNav().full.split(/[?#]/)[0];
  const at = (pattern: string) => matchPath(`/almanac${pattern}`, path);
  // Where a cold link to a small tide steps back to: the year, under its own address.
  const bare = at('/tide') !== null;
  useEffect(() => {
    if (bare) go('/almanac', { replace: true });
  }, [bare]);
  if (at('/paths')) return <PathsScreen />;
  const one = at('/paths/:pathId');
  if (one) return <OnePathScreen key={one.pathId} pathId={one.pathId} />;
  const day = at('/days/:id');
  if (day || at('/days')) return <DaysScreen sub={day?.id ?? null} />;
  const raft = at('/raft-days/:n');
  if (raft) return <RaftDayScreen n={Number(raft.n)} />;
  if (at('/raft-days')) return <RaftDaysScreen />;
  return <YearScreen tideId={at('/tide/:id')?.id} />;
}
