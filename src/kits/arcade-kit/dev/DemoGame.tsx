// A complete, tiny arcade feature built only on the kit's public API. It is the living version of the skeleton in the
// README: lobby, launch links, free, daily and challenge runs, results, and a live best-of-three.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { newId } from '@/core/sdk';
import { useWallet } from '@/core/services';
import { Button, Spinner } from '@/core/ui';
import {
  ArcadeLobby, ArcadeShell, Hud, LaunchNotice, LiveLobby, PartnerPane, ResultsScreen, SeriesScore, getVariant, newSeed,
  retryRun, submitRun, useArcadeLaunch, useBests, useComfort, useVersusLink,
} from '../index';
import type { HowToStep, RunContext, RunOutcome, RunResult, Seed } from '../index';
import { usePeople } from '../ui/common';

const GAME = 'arcade-tidestack';
const VARIANT = 'sprint';
const RULES_VERSION = 1;
const HOW_TO: HowToStep[] = [{ title: 'Catch', body: 'Tap to catch driftwood. Finish whenever you like.' }];

type Screen =
  | { at: 'lobby' }
  | { at: 'play'; run: number; seed: Seed; context: RunContext }
  | { at: 'results'; result: RunResult; outcome?: RunOutcome }
  | { at: 'live' };

/** The "game": every tap catches a plank worth 100. Same rules whatever the context. */
function Board({ onCatch, onFinish, caught }: { onCatch: () => void; onFinish: () => void; caught: number }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-6">
      <button
        type="button" onClick={onCatch} data-testid="demo-catch"
        className="flex size-48 items-center justify-center rounded-pill border-4 border-tone bg-tone-soft font-display text-4xl"
      >
        🪵 {caught}
      </button>
      <Button block onClick={onFinish} data-testid="demo-finish">Finish</Button>
    </div>
  );
}

function Play({ seed, context, onDone, onQuit, onRestart }: {
  seed: Seed; context: RunContext; onDone: (result: RunResult) => void; onQuit: () => void; onRestart: () => void;
}) {
  const [paused, setPaused] = useState(false);
  const [caught, setCaught] = useState(0);
  const [comfort] = useComfort(GAME);
  const startLevel = useRef(comfort);
  const begun = useRef(Date.now());
  const { mine } = useBests(GAME, VARIANT);
  const finish = (): void => onDone({
    gameId: GAME, variantId: VARIANT, seed, rulesVersion: RULES_VERSION, score: caught * 100, durationMs: Date.now() - begun.current,
    comfort: startLevel.current, detail: { Planks: caught }, context, runId: newId(),
  });
  return (
    <ArcadeShell
      gameId={GAME} paused={paused} onPausedChange={setPaused} onQuit={onQuit} howTo={HOW_TO} context={context} onRestart={onRestart}
      hud={<Hud score={caught * 100} best={mine?.score} moves={caught} spec={getVariant(GAME, VARIANT).score} />}
    >
      <Board caught={caught} onCatch={() => setCaught((n) => n + 1)} onFinish={finish} />
    </ArcadeShell>
  );
}

function Live({ onExit }: { onExit: () => void }) {
  const link = useVersusLink<{ splash: number }, number>({ gameId: GAME, variantId: VARIANT, bestOf: 3, rulesVersion: RULES_VERSION });
  const { me, partner } = usePeople();
  const [caught, setCaught] = useState(0);
  const [splashes, setSplashes] = useState(0);
  const [paused, setPaused] = useState(false);
  const { onEvent, publishView, seed } = link;
  useEffect(() => onEvent((e) => setSplashes((n) => n + e.splash)), [onEvent]);
  useEffect(() => {
    setCaught(0);
    setSplashes(0);
  }, [seed]);
  useEffect(() => publishView(caught), [publishView, caught]);
  const [doneSeed, setDoneSeed] = useState<Seed>();

  if (link.status === 'idle' || link.status === 'waiting' || link.status === 'ended') return <LiveLobby link={link} onSolo={onExit} />;
  return (
    <ArcadeShell
      gameId={GAME} paused={paused} onPausedChange={setPaused} onQuit={onExit} howTo={HOW_TO} link={link}
      hud={<Hud score={caught * 100} objective={me && partner ? <SeriesScore rounds={link.rounds} me={me} partner={partner} /> : null} />}
    >
      <div className="flex h-full flex-col">
        <div className="flex justify-end p-2">
          <div className="h-24 w-24">
            <PartnerPane status={link.status}>
              <p className="flex h-full items-center justify-center font-display text-2xl" data-testid="demo-partner-view">{link.partnerView ?? 0}</p>
            </PartnerPane>
          </div>
        </div>
        <p className="text-center" data-testid="demo-splashes">Splashes: {splashes}</p>
        <Button className="mx-auto" variant="secondary" onClick={() => link.send({ splash: 1 })} data-testid="demo-splash">Splash</Button>
        <div className="min-h-0 flex-1">
          {doneSeed === seed ? <div className="flex h-full items-center justify-center"><Spinner /></div> : (
            <Board
              caught={caught} onCatch={() => setCaught((n) => n + 1)}
              onFinish={() => {
                setDoneSeed(seed);
                link.finishRound({ score: caught * 100, survived: true });
              }}
            />
          )}
        </div>
      </div>
    </ArcadeShell>
  );
}

/** What the kit's rewards really paid: the results list only names credits that were quick to answer. */
function Purse() {
  const { shells, pearls } = useWallet();
  return <p className="text-center text-sm text-ink-2 nums" data-testid="demo-purse">In the shared purse: {shells} Shells, {pearls} Pearls</p>;
}

export function DemoGame() {
  const launch = useArcadeLaunch(GAME, RULES_VERSION);
  const [screen, setScreen] = useState<Screen>({ at: 'lobby' });
  const runs = useRef(0);
  const start = useCallback((seed: Seed, context: RunContext) => {
    runs.current += 1;
    setScreen({ at: 'play', run: runs.current, seed, context });
  }, []);

  const opened = useRef('');
  useEffect(() => {
    const target: { seed: Seed; context: RunContext } | null =
      launch.kind === 'daily' && launch.state === 'play' ? { seed: launch.daily.seed, context: { kind: 'daily', raftDay: launch.daily.raftDay } }
        : launch.kind === 'challenge' && launch.state === 'play' && launch.challenge
          ? { seed: launch.challenge.seed, context: { kind: 'challenge', challengeId: launch.challenge.id } } : null;
    if (!target) return;
    const key = JSON.stringify(target);
    if (opened.current === key) return;
    opened.current = key;
    start(target.seed, target.context);
    launch.clear();
  }, [launch, start]);

  const finish = (result: RunResult): void => {
    setScreen({ at: 'results', result });
    submitRun(result).then(
      (outcome) => setScreen((cur) => (cur.at === 'results' && cur.result === result ? { ...cur, outcome } : cur)),
      (error: unknown) => console.error('demo run', error),
    );
  };
  const lobby = useCallback(() => {
    opened.current = '';
    setScreen({ at: 'lobby' });
  }, []);
  const modes = useMemo(() => [
    { id: 'sprint', title: 'Sprint', blurb: 'Catch as many planks as you like.', model: 'solo' as const, variantId: VARIANT, badge: 'New', onSelect: () => start(newSeed(), { kind: 'free' }) },
    { id: 'live', title: 'Side by side', blurb: 'Best of three, splashing allowed.', model: 'live-versus' as const, needsPartnerOnline: true, onSelect: () => setScreen({ at: 'live' }) },
    { id: 'night', title: 'Moonlit stack', blurb: 'Stack by lantern light.', model: 'async-coop' as const, disabledReason: 'Opens after your tenth sprint.', onSelect: () => {} },
  ], [start]);

  if (screen.at === 'play') {
    return (
      <Play
        key={screen.run} seed={screen.seed} context={screen.context} onDone={finish} onQuit={lobby}
        onRestart={() => start(newSeed(), { kind: 'free' })}
      />
    );
  }
  if (screen.at === 'results') {
    return (
      <ResultsScreen
        result={screen.result} outcome={screen.outcome} onExit={lobby}
        onRetry={() => {
          const next = retryRun(screen.result);
          start(next.seed, next.context);
        }}
      />
    );
  }
  if (screen.at === 'live') return <Live onExit={lobby} />;
  if (launch.kind !== 'lobby' && launch.kind !== 'mode' && !('state' in launch && launch.state === 'play')) {
    return <LaunchNotice launch={launch} onBack={launch.clear} onFreeRun={(seed) => { launch.clear(); start(seed ?? newSeed(), { kind: 'free' }); }} />;
  }
  return <ArcadeLobby gameId={GAME} modes={modes} howTo={HOW_TO} extras={<Purse />} />;
}
