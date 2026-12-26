// Tug of Tides: routes, launch links, and the Same Tide run that lives on the lobby's address (spec 3).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import {
  LaunchNotice, ResultsScreen, newSeed, retryRun, submitRun, useArcadeLaunch, useChallenge, type RunContext, type RunOutcome, type RunResult, type Seed,
} from '@/kits/arcade-kit';
import { usePublishLogs, useRopeSweep } from './data';
import { GAME_ID, RULES_VERSION } from './rules/constants';
import type { LocalRun } from './rules/tideLog';
import { AllMatches, Lobby } from './screens/Lobby';
import { PassMatch } from './screens/PassMatch';
import { ResultSplashes, TideReveal } from './screens/TideReveal';
import { TideRun } from './screens/TideRun';
import { MySplash } from './ui/SplashPanels';

type Place =
  | { at: 'lobby' }
  | { at: 'run'; n: number; seed: Seed; context: RunContext }
  | { at: 'results'; result: RunResult; run: LocalRun; outcome?: RunOutcome };

const FREE: RunContext = { kind: 'free' };

function Home() {
  useRopeSweep();
  const nav = useNav();
  const launch = useArcadeLaunch(GAME_ID, RULES_VERSION);
  const [place, setPlace] = useState<Place>({ at: 'lobby' });
  const runs = useRef(0);
  const start = useCallback((seed: Seed, context: RunContext) => {
    runs.current += 1;
    setPlace({ at: 'run', n: runs.current, seed, context });
  }, []);
  const free = useCallback(() => start(newSeed(), FREE), [start]);

  const { clear } = launch;
  const challenge = launch.kind === 'challenge' ? launch.challenge : undefined;
  // The kit lets go of a revealed challenge once I have seen it, which can happen on the results screen.
  const [last, setLast] = useState<string>();
  usePublishLogs([challenge, useChallenge(last)]);

  // A playable challenge link starts its run once, however often the document underneath changes.
  const opened = useRef('');
  const playable = launch.kind === 'challenge' && launch.state === 'play' ? challenge : undefined;
  useEffect(() => {
    if (!playable || opened.current === playable.id) return;
    opened.current = playable.id;
    start(playable.seed, { kind: 'challenge', challengeId: playable.id });
    clear();
  }, [playable, start, clear]);

  const matchId = launch.kind === 'match' ? launch.matchId : null;
  useEffect(() => {
    if (matchId) nav.go(`/pass/m/${matchId}`, { replace: true });
  }, [matchId, nav]);

  const lobby = useCallback(() => {
    opened.current = '';
    setPlace({ at: 'lobby' });
  }, []);

  const finish = (result: RunResult, run: LocalRun): void => {
    if (result.context.kind === 'challenge') setLast(result.context.challengeId);
    setPlace({ at: 'results', result, run });
    submitRun(result).then(
      (outcome) => {
        if (outcome.challenge) setLast(outcome.challenge.id);
        setPlace((now) => (now.at === 'results' && now.result === result ? { ...now, outcome } : now));
      },
      (err: unknown) => console.error('[tug of tides] this dip was not counted', err),
    );
  };

  if (place.at === 'run') {
    return <TideRun key={place.n} seed={place.seed} context={place.context} onDone={finish} onQuit={lobby} onRestart={free} />;
  }
  if (place.at === 'results') {
    const { result, run, outcome } = place;
    const mine = <MySplash run={run} />;
    return (
      <ResultsScreen
        result={result} outcome={outcome} onExit={lobby}
        extra={result.context.kind === 'challenge' && outcome?.countedAs === 'challenge'
          ? <ResultSplashes challengeId={result.context.challengeId} fallback={mine} /> : mine}
        onRetry={() => {
          const next = retryRun(result);
          start(next.seed, next.context);
        }}
      />
    );
  }
  if (launch.kind === 'challenge' && launch.state === 'closed' && launch.challenge) {
    return <TideReveal key={launch.challenge.id} view={launch.challenge} onBack={clear} onFresh={() => { clear(); free(); }} />;
  }
  if ((launch.kind === 'daily' || launch.kind === 'challenge') && launch.state !== 'play') {
    return <LaunchNotice launch={launch} onBack={clear} onFreeRun={(seed) => { clear(); start(seed ?? newSeed(), FREE); }} />;
  }
  return <Lobby tap={launch.kind === 'mode' ? launch.modeId : null} onTapped={clear} onRun={start} />;
}

export default function App() {
  const nav = useNav();
  const match = nav.match('/pass/m/:matchId');
  if (match) return <PassMatch key={match.matchId} id={match.matchId} />;
  if (nav.match('/pass')) return <AllMatches />;
  return <Home />;
}
