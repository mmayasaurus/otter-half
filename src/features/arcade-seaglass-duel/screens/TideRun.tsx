// A Same Tide dip: 20 swaps on a seeded board (spec 3.5).
import { useEffect, useMemo, useRef, useState } from 'react';
import { newId } from '@/core/sdk';
import { Switch } from '@/core/ui';
import { ArcadeShell, Hud, useBests, useComfort, useShellOtter, type RunContext, type RunResult, type Seed } from '@/kits/arcade-kit';
import {
  CurrentMarker, MovesPill, SgSettingsRows, SwapBoard, freePlayLevel, hintMove, serializeState, useSwapGame, type BoardBeat,
} from '@/kits/arcade-seaglass-kit';
import { TIDE_HOWTO, settingsCopy, tide } from '../content';
import { saveRun, useReplays } from '../data';
import { useDevHook } from '../devHook';
import { GAME_ID, HINT_MS, RULES_VERSION, TIDE_MOVES, VARIANT_ID } from '../rules/constants';
import { bestCascade, encodeMoves, type LocalRun } from '../rules/tideLog';
import { BoardBox } from '../ui/parts';

/** Status bar, HUD, the row of pills and the gaps around the board. */
const CHROME_PX = 190;

/** Milliseconds of play, pauses left out. */
function useActiveMs(running: boolean): () => number {
  const spent = useRef(0);
  const since = useRef<number | null>(null);
  useEffect(() => {
    if (!running) return undefined;
    since.current = performance.now();
    return () => {
      if (since.current !== null) spent.current += performance.now() - since.current;
      since.current = null;
    };
  }, [running]);
  return () => Math.round(spent.current + (since.current === null ? 0 : performance.now() - since.current));
}

export function ReplaySwitch() {
  const [replays, setReplays] = useReplays();
  return (
    <Switch label={settingsCopy.replays} description={settingsCopy.replaysHint} value={replays} onChange={(on) => void setReplays(on).catch(() => undefined)} />
  );
}

export function TideRun({ seed, context, onDone, onQuit, onRestart }: {
  seed: Seed; context: RunContext; onDone: (result: RunResult, run: LocalRun) => void; onQuit: () => void; onRestart: () => void;
}) {
  const level = useMemo(() => freePlayLevel(seed, TIDE_MOVES), [seed]);
  const game = useSwapGame(level, seed);
  const { state, hud, animating, moves, totals } = game;
  const [comfort] = useComfort(GAME_ID);
  const startLevel = useRef(comfort);
  const [runId] = useState(newId);
  const [paused, setPaused] = useState(false);
  const { mine } = useBests(GAME_ID, VARIANT_ID);
  const otter = useShellOtter();
  const over = state.status !== 'playing';
  const activeMs = useActiveMs(!paused && !over);

  const finish = useRef<() => void>(() => undefined);
  finish.current = () => {
    const run: LocalRun = { seed, rules: RULES_VERSION, score: state.score, moves: encodeMoves(moves) };
    saveRun(run);
    onDone({
      gameId: GAME_ID, variantId: VARIANT_ID, seed, rulesVersion: RULES_VERSION, score: state.score, durationMs: activeMs(),
      comfort: startLevel.current, context, runId,
      detail: { [tide.chain]: totals.bestChain, [tide.pieces]: totals.tiles, [tide.splash]: bestCascade(seed, moves)?.tally.points ?? 0 },
    }, run);
  };
  const ended = useRef(false);
  useEffect(() => {
    if (!over || animating || ended.current) return;
    ended.current = true;
    finish.current();
  }, [over, animating]);

  useDevHook({
    hint: () => hintMove(state),
    play: (move) => { game.play(move); return Promise.resolve(); },
    packed: () => serializeState(state),
    meters: () => [state.score],
    rested: () => !animating,
  });

  const onBeat = (beat: BoardBeat): void => {
    if (beat === 'chain3' || beat === 'chain5' || beat === 'special' || beat === 'combo') otter.cheer();
  };

  return (
    <ArcadeShell
      gameId={GAME_ID} context={context} paused={paused} onPausedChange={setPaused} onQuit={onQuit} howTo={TIDE_HOWTO} onRestart={onRestart}
      hud={<Hud score={hud.score} best={mine?.score} />}
      settings={<div className="flex flex-col gap-1"><SgSettingsRows /><ReplaySwitch /></div>}
    >
      <div className="mx-auto flex h-full w-full max-w-lg flex-col gap-3 px-2 pb-3 pt-2" data-testid="tot-tide">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <MovesPill movesLeft={hud.movesLeft} />
          {level.current && <CurrentMarker spec={level.current} movesUntil={hud.currentIn} />}
        </div>
        <div className="flex min-h-0 flex-1 items-center">
          <BoardBox chrome={CHROME_PX}>
            <SwapBoard {...game.boardProps} disabled={paused || over} hintAfterMs={HINT_MS[comfort]} onBeat={onBeat} />
          </BoardBox>
        </div>
      </div>
    </ArcadeShell>
  );
}
