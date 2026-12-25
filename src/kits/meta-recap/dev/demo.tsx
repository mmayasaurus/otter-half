// Standalone demo: two make-believe phones on one make-believe Raft, no session and no network.
// /src/kits/meta-recap/dev/demo.html?view=home|report|quiet|stacked|sea|raftday|season|shelf|empty|settings|wiped
//   &theme=dark|light   &next=0..3 (presses Next that often)   &season=spring|summer|autumn|winter   &solo=1
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { OtterLook } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Button, Currency, Screen, UiRoot } from '@/core/ui';
import type { SeasonId } from '../types';
import { EngineProvider, type Engine, type Parts } from '../engine';
import { EMPTY_LIVE, type Live } from '../port';
import { createRecapStore } from '../store';
import { createFakeRaft, noon } from '../testing/fake';
import { addDays } from '../logic/dates';
import { AshoreCards } from '../ui/AshoreCards';
import { FirstSeasonTile, RaftDayTile, ReportTile } from '../ui/HomeTiles';
import { TideReportScreen } from '../ui/TideReportScreen';

const query = new URLSearchParams(window.location.search);
const view = query.get('view') ?? 'home';
const theme = query.get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;

const JUNIPER = 'demo-a';
const WREN = 'demo-b';
const LOOKS: Record<string, OtterLook> = {
  [JUNIPER]: { fur: '#a9653a', belly: '#f7e0bb', eyes: 'round', hat: 'beanie', accessory: 'scarf' },
  [WREN]: { fur: '#5f707b', belly: '#e4e9e6', eyes: 'sparkle', hat: 'flower', accessory: 'glasses' },
};
const BOTH = [{ id: JUNIPER, name: 'Juniper' }, { id: WREN, name: 'Wren' }];
const people = query.has('solo') ? BOTH.slice(0, 1) : BOTH;

/** Plain stand-ins for the two pieces other kits draw in the app. */
const parts: Parts = {
  RewardChips: ({ receipt }) => (
    <span className="inline-flex gap-2 py-1">
      {receipt.shells > 0 && <Currency kind="shells" amount={receipt.shells} />}
      {receipt.pearls > 0 && <Currency kind="pearls" amount={receipt.pearls} />}
    </span>
  ),
  KeepsakeCardView: ({ card }) => (
    <article className="w-full rounded-card border-2 border-line bg-surface p-5">
      <h2 className="font-display text-xl font-semibold text-ink">{card.title}</h2>
      <ul className="mt-2 flex flex-col gap-1 text-ink-2">{card.lines.map((line) => <li key={line}>{line}</li>)}</ul>
    </article>
  ),
};

async function build(): Promise<Engine> {
  const start = '2026-11-01';
  const raft = createFakeRaft({ createdAt: noon(start), now: noon(start), members: people });
  const phones = people.map((p) => raft.phone(p.id));
  const stores = phones.map((p) => createRecapStore(p.platform, p.services));
  const [mine, theirs = mine] = stores;
  const live: Live = {
    ...EMPTY_LIVE, ready: true, togetherDays: 23, pawHolds: 6, bondLevel: 7, season: (query.get('season') as SeasonId | null) ?? 'winter',
    stats: { 'meta.pairs.question': 14, 'meta.together': 31, 'meta.wake.reactions': 12 },
    features: [{ id: 'word-foam', title: 'Foam Letters', game: true, link: '/f/word-foam', minutes: [5, 10] }],
    raftDay: { n: 1, date: '2026-12-01', question: { id: 'demo-1', text: 'Which part of this month would you happily live twice?' } },
    pairedDay: start,
    waiting: { title: 'Wren left a move in Crab Shuffle', link: '/f/table-crabs' },
  };
  stores.forEach((s) => s.setLive(live));
  mine.start();
  const seen = (from: string, days: number) => {
    for (let i = 0; i < days; i++) raft.marks.set(addDays(from, i), (['both', 'one', 'both', 'none', 'both', 'one', 'ashore'] as const)[i % 7]);
  };
  const run = async (day: string) => {
    raft.clock.now = noon(day);
    stores.forEach((s) => s.setLive({ ...live, raftDay: day >= '2026-12-01' ? live.raftDay : null }));
    for (const s of stores) await s.ensureCurrent();
  };
  if (view !== 'empty' && view !== 'wiped') {
    seen('2026-11-01', 60);
    for (let week = 0; week < 7; week++) {
      const day = addDays('2026-11-04', week * 7);
      if (view !== 'quiet' || week < 6) {
        raft.wake({ id: `g${week}`, at: noon(day), moduleId: 'table-crabs', count: 2, lineMany: '{actors} finished {n} rounds of Crab Shuffle', actorIds: people.map((p) => p.id) });
        raft.wake({ id: `l${week}`, at: noon(addDays(day, 1)), moduleId: 'us-lists', weight: 2, line: '{actors} planned a picnic by the pier', actorIds: people.map((p) => p.id), reactions: { [WREN]: 'heart' } });
      }
      await run(addDays('2026-11-08', week * 7));
    }
    if (view === 'season') {
      raft.clock.now = noon('2026-12-21');
      stores.forEach((s) => s.setLive({ ...live, firstSeasonOpen: true, togetherDays: 61, bondLevel: 20 }));
      await mine.ensureCurrent();
    }
  }
  if (view === 'home') {
    await theirs.react('2026-W51', 'hug');
    raft.clock.now = noon('2026-12-24');
    stores.forEach((s) => s.setLive({ ...live, firstSeasonOpen: true }));
    raft.wake({ id: 'late', at: noon('2026-12-23'), line: '{actors} left a drawing on the pier', actorIds: people.slice(-1).map((p) => p.id), reactions: { [JUNIPER]: 'heart' } });
    await mine.ensureCurrent();
  }
  if (view === 'raftday') await theirs.reactRaftDay('2026-12', 'wow');
  if (view === 'stacked') {
    await theirs.react('2026-W51', 'laugh');
    await mine.react('2026-W51', 'heart');
    await mine.keep('2026-W51');
    await mine.markOpened('report:2026-W51');
  }
  if (view === 'sea') {
    phones[0].setOnline(false);
    raft.wake({ id: 'sea', at: noon('2026-12-23'), actorIds: people.map((p) => p.id) });
    raft.clock.now = noon('2026-12-27');
    await mine.ensureCurrent();
  }
  Object.assign(window, { __demo: { raft, mine, theirs } });
  return { store: mine, parts, useOtters: () => people.map((p) => ({ ...p, look: LOOKS[p.id] })), useAnswersOpen: () => query.has('answered') };
}

const START: Record<string, string> = {
  report: '2026-W51', quiet: '2026-W51', stacked: '2026-W51', sea: '2026-W52', wiped: '2020-W01', raftday: 'raft-day/2026-12',
  season: 'first-season', shelf: '', empty: '', settings: '',
};

function Home() {
  return (
    <Screen title="The Cove">
      <div className="flex flex-col gap-5">
        <AshoreCards />
        <RaftDayTile />
        <FirstSeasonTile />
        <ReportTile />
      </div>
    </Screen>
  );
}

function App() {
  const { full } = useNav();
  const path = full.split('?')[0];
  if (path === '/report' || path.startsWith('/report/')) return <TideReportScreen params={{ '*': path.slice(8) }} />;
  if (path.startsWith('/src/')) return view === 'home' ? <Home /> : <TideReportScreen params={{ '*': START[view] ?? '' }} />;
  return <Screen title="Elsewhere"><p className="text-ink-2">{path}</p><Button onClick={() => window.history.back()}>Back</Button></Screen>;
}

function Demo() {
  const [engine, setEngine] = useState<Engine | null>(null);
  useEffect(() => {
    void build().then(setEngine);
  }, []);
  useEffect(() => {
    const presses = Number(query.get('next') ?? 0);
    if (!engine) return;
    const timers = Array.from({ length: presses }, (_, i) =>
      setTimeout(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Next')?.click(), 500 + i * 450));
    return () => timers.forEach(clearTimeout);
  }, [engine]);
  return engine && <EngineProvider engine={engine}><App /><UiRoot /></EngineProvider>;
}

createRoot(document.getElementById('root')!).render(<Demo />);
