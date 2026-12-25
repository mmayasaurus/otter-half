// Tide Table: three small puzzles a day, sealed until you have both played. Spec: docs/specs/word/word-tide-table.md
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Archive } from './Archive';
import { PracticeBite, ReplayBite, ScoredBite } from './Bites';
import { Redirect, Reveal } from './Reveal';
import { useHubReset } from './hub';
import { isBite, isDayKey } from './rules';
import { Shoreline } from './Shoreline';
import { Today } from './Today';

export default function App(): ReactElement {
  const { path, match } = useNav();
  useHubReset();
  if (path === '/') return <Today />;
  if (path === '/archive') return <Archive />;

  const scored = match('/bite/:dayKey/:bite');
  if (scored && isDayKey(scored.dayKey) && isBite(scored.bite)) return <ScoredBite key={scored.dayKey} dayKey={scored.dayKey} bite={scored.bite} />;
  const replay = match('/replay/:dayKey/:bite');
  if (replay && isDayKey(replay.dayKey) && isBite(replay.bite)) return <ReplayBite key={replay.dayKey} dayKey={replay.dayKey} bite={replay.bite} />;
  const practice = match('/practice/:n/:bite');
  if (practice && /^\d{1,6}$/.test(practice.n!) && isBite(practice.bite)) return <PracticeBite key={practice.n} n={Number(practice.n)} bite={practice.bite} />;
  const reveal = match('/reveal/:dayKey');
  if (reveal && isDayKey(reveal.dayKey)) return <Reveal key={reveal.dayKey} dayKey={reveal.dayKey} />;
  const shore = match('/shore/:dayKey');
  if (shore && isDayKey(shore.dayKey)) return <Shoreline key={shore.dayKey} dayKey={shore.dayKey} />;
  return <Redirect to="/" />;
}
