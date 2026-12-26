// The kit's parts, one scene at a time: http://127.0.0.1:5173/src/kits/arcade-kit/dev/demo.html?s=<scene>&theme=dark
// Most scenes work signed out; `game` and `lobby` need a session. `&fill=1` writes sample records into the current
// (local development) Raft so the lobby has something to show; `&fill=pin` only makes Tidestack today's dip.
import { StrictMode, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { useFeatures } from '@/core/registry';
import { db, session, useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { day } from '@/core/services';
import { Button, Card, Screen, Section, UiRoot } from '@/core/ui';
import {
  ArcadeLobby, ArcadeShell, ChallengeBanner, ChallengeReveal, GameIcon, GhostBadge, HoldingYourSpot, Hud, KelpRope, LaunchNotice, LiveLobby,
  PartnerPane, ResultCard, ResultsScreen, SeriesScore, SplitScreen, getVariant,
} from '../index';
import type { ArcadeLaunch, ChallengeView, DailyView, KelpTugWeek, RunOutcome, RunResult, VersusLink } from '../index';
import { withControls } from '../store/linkEngine';
import type { LinkControls } from '../store/linkEngine';
import { DailyResult } from '../ui/Challenge';
import { PeopleProvider } from '../ui/common';
import type { People } from '../ui/common';
import { DipCard } from '../ui/Lobby';
import { Clam, Crown, PaperBoat } from '../ui/art';
import { DemoGame } from './DemoGame';

const query = new URLSearchParams(window.location.search);
const theme = query.get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;

const MARA: Member = { id: 'demoA', name: 'Mara', color: '#2a9d8f', otter: { fur: '#8a5a3c', belly: '#e8cfa8', eyes: 'round' }, joinedAt: 1 };
const JO: Member = { id: 'demoB', name: 'Jo', color: '#e76f51', otter: { fur: '#5d4a42', belly: '#f0dcc0', eyes: 'sparkle' }, joinedAt: 2 };
const noop = (): void => {};
const GAME = 'arcade-tidestack';
const spec = getVariant(GAME, 'sprint').score;
const HOW_TO = [{ title: 'Stack', body: 'Turn and drop the driftwood. Full rows wash away.' }, { title: 'Tide', body: 'The water lifts everything one row now and then.' }];

const entry = (score: number) => ({ score, durationMs: 60_000, comfort: 'rolling' as const, at: 1 });
const challenge = (over: Partial<ChallengeView>): ChallengeView => ({
  id: 'demo', gameId: GAME, variantId: 'sprint', seed: 1, rulesVersion: 1, style: 'blind', status: 'open', createdBy: JO.id,
  createdAt: Date.now() - 3_600_000, expiresAt: Date.now() + 200_000_000, role: 'answerer', theirsIn: true, attemptsLeft: 1, canPlay: true,
  seen: false, note: 'Winner picks the film.', ...over,
});
const revealed = (winner: string, mine: number, theirs: number) => challenge({
  status: 'revealed', winner, mine: entry(mine), theirs: { ...entry(theirs), comfort: 'calm' }, attemptsLeft: 0, canPlay: false,
  payout: { shellsEach: 5, pearls: 1, xp: 6 },
});
const daily = (over: Partial<DailyView>): DailyView => ({
  raftDay: '2026-12-25', gameId: GAME, variantId: 'sprint', seed: 1, rulesVersion: 1, theirsIn: false, revealed: false, closed: false, canPlay: true, ...over,
});
const result = (score: number, over: Partial<RunResult> = {}): RunResult => ({
  gameId: GAME, variantId: 'sprint', seed: 1, rulesVersion: 1, score, durationMs: 60_000, comfort: 'rolling',
  detail: { Rows: 41, 'Best swell': 6 }, context: { kind: 'free' }, ...over,
});
const outcome = (over: Partial<RunOutcome>): RunOutcome => ({ personalBest: false, raftBest: false, rewards: [], countedAs: 'free', ...over });
const week: KelpTugWeek = { week: '2026-W52', myKnots: 4, partnerKnots: 2, together: 5, pull: 2, togetherGoal: 7, togetherFull: false, captainLastWeek: JO.id };

function fakeLink(over: Partial<VersusLink<unknown, unknown>>, controls: Partial<LinkControls> = {}): VersusLink<unknown, unknown> {
  return withControls({
    status: 'idle', seed: 1, sharedNow: Date.now, setReady: noop, send: noop, onEvent: () => noop, publishView: noop, finishRound: noop,
    rounds: [], series: { myWins: 0, partnerWins: 0, need: 2 }, rematch: noop, leave: noop, ...over,
  }, {
    gameId: GAME, variantId: 'sprint', versionsDiffer: false, partnerReady: false, freshSeries: noop, backToLobby: noop, continueSolo: noop,
    saveForLater: noop, ...controls,
  });
}

/** The outcome turns up a moment after the results, as it does in a real game. */
function LateResults({ run, late }: { run: RunResult; late: RunOutcome }) {
  const [found, setFound] = useState<RunOutcome>();
  useEffect(() => {
    const timer = setTimeout(() => setFound(late), 500);
    return () => clearTimeout(timer);
  }, [late]);
  return <ResultsScreen result={run} outcome={found} onRetry={noop} onExit={noop} />;
}

function ShellScene({ paused: start = false, saved, context, link, children }: {
  paused?: boolean; saved?: boolean; context?: RunResult['context']; link?: VersusLink<unknown, unknown>; children?: ReactNode;
}) {
  const [paused, setPaused] = useState(start);
  return (
    <ArcadeShell
      gameId={GAME} paused={paused} onPausedChange={setPaused} onQuit={noop} howTo={HOW_TO} context={context} link={link} saved={saved} onRestart={noop}
      hud={<Hud score={12400} best={15200} timerMs={83_400} moves={31} spec={spec} />}
    >
      <div className="flex h-full items-center justify-center text-ink-2">{children ?? 'The board goes here.'}</div>
    </ArcadeShell>
  );
}

function Parts() {
  return (
    <Screen title="Arcade Kit" subtitle="Small parts" tone="play" back={false}>
      <div className="flex flex-col gap-5 py-4">
        <Section title="Kelp Tug">
          <Card><KelpRope week={week} /></Card>
          <Card className="mt-3"><KelpRope week={{ ...week, myKnots: 1, partnerKnots: 9, pull: -7, together: 8, togetherFull: true }} compact animateKnot="theirs" /></Card>
        </Section>
        <Section title="Result cards">
          <div className="flex flex-col gap-3">
            <ResultCard gameId={GAME} variantId="sprint" score={12400} detail={{ Rows: 41 }} who={MARA.id} outcome={outcome({ personalBest: true, raftBest: true, previousBest: 11200 })} />
            <ResultCard gameId="arcade-urchin-hunt" variantId="solo10" sealed who={JO.id} />
          </div>
        </Section>
        <Section title="Ghosts, banners, series">
          <div className="flex flex-col items-start gap-3">
            <GhostBadge who={JO.id} score={11900} spec={spec} />
            <ChallengeBanner view={challenge({ style: 'chase', theirs: entry(12400), attemptsLeft: 2 })} />
            <ChallengeBanner view={challenge({})} />
            <SeriesScore rounds={[{ winner: MARA.id }, { void: true }, { winner: JO.id }, { winner: 'tie' }]} me={MARA} partner={JO} />
          </div>
        </Section>
        <Section title="Partner panes">
          <div className="grid grid-cols-3 gap-2">
            {(['playing', 'partner-away', 'waiting'] as const).map((status) => (
              <div key={status} className="h-32"><PartnerPane status={status}><div className="h-full bg-tone-soft" /></PartnerPane></div>
            ))}
          </div>
        </Section>
        <Section title="Art">
          <div className="flex flex-wrap items-end gap-3">
            <Clam open={false} size={96} /><Clam open size={96}><span className="font-display">900</span></Clam>
            <PaperBoat icon="🪵" /><Crown size={40} />
            {(['arcade-cairn', 'arcade-hold-paws', 'arcade-glass-jars'] as const).map((id) => <GameIcon key={id} gameId={id} />)}
          </div>
        </Section>
        <Section title="Daily cards">
          <div className="flex flex-col gap-3">
            <DipCard view={daily({ theirsIn: true })} />
            <DipCard view={daily({ mine: entry(5000), canPlay: false })} />
          </div>
        </Section>
      </div>
    </Screen>
  );
}

const shell = (body: ReactNode) => <Screen title="Challenge" tone="play" back={false}><div className="pt-4">{body}</div></Screen>;
const notice = (state: Extract<ArcadeLaunch, { kind: 'challenge' }>['state'], view?: ChallengeView) => (
  <LaunchNotice launch={{ kind: 'challenge', state, challenge: view, clear: noop }} onBack={noop} onFreeRun={noop} />
);

const SCENES: Record<string, () => ReactNode> = {
  parts: () => <Parts />,
  game: () => <DemoGame />,
  lobby: () => <SignedIn><ArcadeLobby gameId={GAME} howTo={HOW_TO} modes={[
    { id: 'sprint', title: 'Sprint', blurb: 'Two minutes, rising tide.', model: 'solo', variantId: 'sprint', onSelect: noop },
    { id: 'live', title: 'Side by side', blurb: 'Best of three on the same planks.', model: 'live-versus', badge: 'New', needsPartnerOnline: true, onSelect: noop },
    { id: 'moon', title: 'Moonlit stack', blurb: 'Stack by lantern light.', model: 'async-coop', disabledReason: 'Opens after your tenth sprint.', onSelect: noop },
  ]} /></SignedIn>,
  'lobby-bare': () => <SignedIn><ArcadeLobby gameId="arcade-memory-mosaic" howTo={HOW_TO} modes={[
    { id: 'together', title: 'One table', blurb: 'Build it side by side.', model: 'live-coop', onSelect: noop },
  ]} /></SignedIn>,
  shell: () => <ShellScene />,
  'paused-saved': () => <ShellScene paused saved />,
  paused: () => <ShellScene paused />,
  'paused-daily': () => <ShellScene paused context={{ kind: 'daily', raftDay: '2026-12-25' }} />,
  holding: () => <HoldingYourSpot status="partner-away" awayReason="silent" onKeepWaiting={noop} onContinueSolo={noop} onSaveForLater={noop} />,
  'holding-finished': () => <HoldingYourSpot status="partner-away" awayReason="left" finished onKeepWaiting={noop} onContinueSolo={noop} onSaveForLater={noop} />,
  'holding-void': () => <HoldingYourSpot status="partner-away" awayReason="round-void" onKeepWaiting={noop} onContinueSolo={noop} onSaveForLater={noop} />,
  results: () => <LateResults run={result(12400)} late={outcome({
    personalBest: true, raftBest: true, previousBest: 11200,
    rewards: [{ moment: 'run.first-of-day', shells: 3, pearls: 0, xp: 1 }, { moment: 'run.personal-best', shells: 3, pearls: 0, xp: 1 }],
  })} />,
  'results-plain': () => <LateResults run={result(102349, { gameId: 'arcade-urchin-hunt', variantId: 'solo10', detail: { Flags: 9 } })} late={outcome({ previousBest: 90000 })} />,
  'results-sealed': () => <LateResults run={result(9000, { context: { kind: 'challenge', challengeId: 'demo' } })} late={outcome({ countedAs: 'challenge', challenge: challenge({ mine: entry(9000), theirsIn: false, canPlay: false, attemptsLeft: 0 }) })} />,
  'results-chase': () => <LateResults run={result(9000, { context: { kind: 'challenge', challengeId: 'demo' } })} late={outcome({ countedAs: 'challenge', challenge: challenge({ style: 'chase', mine: entry(9000), theirs: entry(12400), attemptsLeft: 2 }) })} />,
  'results-daily': () => <LateResults run={result(9000, { context: { kind: 'daily', raftDay: '2020-01-01' } })} late={outcome({ countedAs: 'daily', daily: daily({ mine: entry(9000), canPlay: false }) })} />,
  'results-ready': () => <LateResults run={result(11900, { context: { kind: 'challenge', challengeId: 'demo' } })} late={outcome({
    countedAs: 'challenge', personalBest: true, challenge: { ...revealed(JO.id, 11900, 12400), note: 'Winner picks the film' },
    rewards: [{ moment: 'run.first-of-day', shells: 3, pearls: 0, xp: 1 }],
  })} />,
  reveal: () => shell(<ChallengeReveal view={revealed(MARA.id, 12400, 11900)} onDone={noop} />),
  'reveal-them': () => shell(<ChallengeReveal view={revealed(JO.id, 7000, 12400)} onDone={noop} />),
  'reveal-seen': () => shell(<ChallengeReveal view={{ ...revealed(MARA.id, 12400, 11900), seen: true }} onDone={noop} />),
  'reveal-tie': () => shell(<ChallengeReveal view={revealed('tie', 7000, 7000)} onDone={noop} />),
  drift: () => shell(<ChallengeReveal view={challenge({ status: 'drifted', closeReason: 'expired', theirs: entry(12400), attemptsLeft: 0, canPlay: false })} onDone={noop} />),
  'daily-result': () => shell(<DailyResult view={daily({ mine: entry(12400), theirs: entry(7000), theirsIn: true, revealed: true, pairScore: 80, canPlay: false })} />),
  'notice-update': () => notice('update-needed', challenge({ rulesVersion: 2 })),
  'notice-done': () => notice('done', challenge({ mine: entry(400), canPlay: false, theirsIn: false })),
  'notice-gone': () => notice('not-found'),
  live: () => <LiveLobby link={fakeLink({ status: 'waiting' })} onSolo={noop} />,
  'live-ready': () => <LiveLobby link={fakeLink({ status: 'idle', rounds: [{ winner: MARA.id }] }, { partnerReady: true, pickUp: { mine: 1, theirs: 0 } })} />,
  'live-ended': () => <LiveLobby link={fakeLink({ status: 'ended', rounds: [{ winner: MARA.id }, { winner: JO.id }, { winner: MARA.id }], series: { myWins: 2, partnerWins: 1, need: 2, winner: MARA.id } })} />,
  'live-kept': () => <LiveLobby link={fakeLink({ status: 'ended', rounds: [{ void: true }] }, { finished: true, kept: 12400 })} />,
  'live-finishing': () => <LiveLobby link={fakeLink({ status: 'idle', rounds: [{ winner: MARA.id }] }, { partnerFinishing: true })} />,
  split: () => <ShellScene><div className="absolute inset-0"><SplitScreen top={<div className="flex h-full items-center justify-center bg-tone-soft">Jo</div>} bottom={<div className="flex h-full items-center justify-center bg-surface">Mara</div>} divider="First to three" /></div></ShellScene>,
};

/** Real people instead of the demo pair. */
function SignedIn({ children }: { children: ReactNode }) {
  const { status, me, partner } = useSession();
  const { loading } = useFeatures();
  const people = useMemo<People>(() => ({ me, partner }), [me, partner]);
  if (status === 'loading' || loading) return null;
  if (status !== 'ready') return <Screen title="Arcade Kit" back={false}><p className="pt-6">This scene needs a signed-in Raft. Open it with scripts/shot.mjs or after signing in on this address.</p></Screen>;
  return <PeopleProvider value={people}>{children}</PeopleProvider>;
}

async function fill(): Promise<void> {
  const { me, partner } = session.get();
  if (!me || !partner) return;
  const best = (score: number, comfort: string) => ({ score, comfort, at: Date.now(), seed: 1, rulesVersion: 1, runs: 4 });
  const today = day.today();
  const pin = { op: 'set', coll: `arcade-kit.daily.${today.slice(0, 4)}`, id: today, data: { gameId: GAME, variantId: 'sprint', seed: 1 } } as const;
  if (query.get('fill') === 'pin') {
    await db.batch([pin]);
    return;
  }
  await db.batch([
    pin,
    { op: 'set', coll: 'arcade-kit.bests', id: `${GAME}.sprint.${me.id}`, data: best(12400, 'rolling') },
    { op: 'set', coll: 'arcade-kit.bests', id: `${GAME}.sprint.${partner.id}`, data: best(11900, 'calm') },
    { op: 'set', coll: 'arcade-kit.bests', id: `${GAME}.endless.${partner.id}`, data: best(28300, 'choppy') },
    { op: 'set', coll: 'arcade-kit.comfort', id: partner.id, data: { levels: { [GAME]: 'calm' } } },
    { op: 'set', coll: 'arcade-kit.rivalry', id: `${GAME}.${me.id}`, data: { wins: 7 } },
    { op: 'set', coll: 'arcade-kit.rivalry', id: `${GAME}.${partner.id}`, data: { wins: 5 } },
    { op: 'set', coll: 'arcade-kit.rivalry', id: `${GAME}.raft`, data: { ties: 1, coop: 3 } },
    { op: 'set', coll: 'arcade-kit.weeks', id: `${day.weekKey(Date.now() - 7 * 86_400_000)}.${partner.id}`, data: { knots: 3 } },
  ]);
}

function Demo() {
  const [scene] = useState(query.get('s') ?? '');
  const make = SCENES[scene];
  const { status, partner } = useSession();
  useEffect(() => {
    if (query.has('fill') && status === 'ready' && partner) void fill();
  }, [status, partner]);
  if (!make) {
    return (
      <Screen title="Arcade Kit" subtitle="Pick a scene" back={false} tone="play">
        <div className="grid grid-cols-2 gap-2 py-4">
          {Object.keys(SCENES).map((name) => <Button key={name} variant="secondary" onClick={() => window.location.assign(`?s=${name}`)}>{name}</Button>)}
        </div>
      </Screen>
    );
  }
  return scene === 'game' ? <SignedIn><DemoGame /></SignedIn> : make();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PeopleProvider value={{ me: MARA, partner: JO }}>
      <Demo />
      <UiRoot />
    </PeopleProvider>
  </StrictMode>,
);
