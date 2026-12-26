// The board itself, inside the arcade shell: HUD, star meter, goals, swaps, pause sheet, and the end of the moves.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LifeBuoy, Lightbulb, RotateCcw, Sailboat } from 'lucide-react';
import { sfx } from '@/core/fx';
import { ListRow, Switch, confirmDialog } from '@/core/ui';
import { ArcadeShell, Hud, newSeed, useComfort, useShellOtter } from '@/kits/arcade-kit';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { CurrentMarker, MovesPill, ObjectiveBar, SwapBoard, type BoardBeat, type LevelDef, type Step } from '@/kits/arcade-seaglass-kit';
import { HOW_TO, copy } from '../../content/copy';
import { BoardSaver, recordClear, useVoyageSettings, voyageId, type ClearSummary, type Voyage } from '../../data/store';
import { COMFORT_HINT_MS, GAME_ID, KEEP_ASK_MOVES, RULES_VERSION } from '../../logic/constants';
import { applyAttemptMove, newAttempt, remainingText, type AttemptRun } from '../../logic/attempt';
import { movesLeftText } from '../../logic/levels';
import { starsFor } from '../../logic/stars';
import { now } from '@/core/sdk';
import { RescueSheet, passLevel, passState } from '../RescueSheet';
import { useActiveClock, useBoard, type BoardStep } from '../useBoard';
import { OutOfMoves } from './OutOfMoves';
import { StarMeter } from './StarMeter';

/** Points of the bright finish: everything from the first finale step on. */
export function finaleBonus(steps: readonly Step[]): number {
  const from = steps.findIndex((s) => s.t === 'finale');
  if (from < 0) return 0;
  return steps.slice(from).reduce((sum, s) => sum + ('points' in s ? s.points : 0), 0);
}

export interface Cleared { summary: ClearSummary; bonus: number; }

export function clearRun(n: number, level: LevelDef, run: AttemptRun): ClearSummary {
  const stars = starsFor(level, run.state.score, true) as 1 | 2 | 3;
  return recordClear(n, { stars, score: run.state.score, comfort: run.comfort, helped: run.helped, at: now(), rv: RULES_VERSION });
}

export function Play({ n, level, voyage, initial, onCleared, onChart, onMoored }: {
  n: number; level: LevelDef; voyage: Voyage; initial: AttemptRun;
  onCleared(done: Cleared): void; onChart(): void; onMoored(): void;
}) {
  const { me, partner } = voyage;
  const [comfort] = useComfort(GAME_ID);
  const { hint, setHint } = useVoyageSettings();
  const calm = useCalmEffects();
  const otter = useShellOtter();
  const [paused, setPaused] = useState(false);
  const [asking, setAsking] = useState(false);
  const [out, setOut] = useState(false);
  const saver = useMemo(() => new BoardSaver(voyageId(me.id)), [me.id]);
  const clock = useActiveClock(!paused && !out, initial.activeMs);
  const cleared = useRef<Cleared | null>(null);

  const counted = useCallback(({ run, steps }: BoardStep<AttemptRun>) => {
    if (run.state.status === 'playing') saver.save({ ...run, activeMs: clock.read() });
    else {
      // The result is safe the moment the rules have spoken; the animation is only for us.
      if (run.state.status === 'won') cleared.current = { summary: clearRun(n, level, run), bonus: finaleBonus(steps) };
      saver.drop();
    }
  }, [saver, clock, n, level]);
  const board = useBoard<AttemptRun>(initial, applyAttemptMove, counted);
  const { run, hud, busy } = board;
  const { state } = run;

  useEffect(() => () => saver.flush(), [saver]);
  useEffect(() => {
    if (paused || asking) saver.flush();
  }, [paused, asking, saver]);

  const done = useRef(onCleared);
  useEffect(() => { done.current = onCleared; });
  useEffect(() => {
    if (busy || state.status === 'playing') return undefined;
    if (state.status === 'lost') {
      otter.ouch();
      sfx.play('pop', { volume: 0.5, pitch: 0.7 });
      setOut(true);
      return undefined;
    }
    const timer = setTimeout(() => { if (cleared.current) done.current(cleared.current); }, calm ? 150 : 550);
    return () => clearTimeout(timer);
  }, [busy, state.status, otter, calm]);

  const again = (): void => {
    cleared.current = null;
    clock.reset();
    setOut(false);
    setPaused(false);
    board.load(newAttempt(n, level, comfort, newSeed()));
  };
  const startOver = async (): Promise<void> => {
    if (state.movesMade >= KEEP_ASK_MOVES && !(await confirmDialog({ title: 'Start over?', body: 'You get a new board for this level. This one goes back to the sea.', confirmLabel: 'New board' }))) return;
    saver.drop();
    again();
  };
  const onBeat = (beat: BoardBeat): void => {
    if (beat === 'chain3' || beat === 'chain5' || beat === 'special' || beat === 'combo') otter.cheer();
  };

  const pass = passState(voyage, n);
  const { current } = state.level;

  return (
    <>
      <ArcadeShell
        gameId={GAME_ID} saved paused={paused} onPausedChange={setPaused} onQuit={onChart} howTo={HOW_TO}
        hud={<Hud score={hud.score} objective={`Level ${n}`} />}
        settings={(
          <div className="-mx-4 -my-2 flex flex-col">
            <div className="px-4 py-1"><Switch label="Idle hint" description="A gentle nudge when you have been looking for a while." leading={<Lightbulb size={20} />} value={hint} onChange={setHint} /></div>
            <p className="px-4 pb-2 text-sm text-ink-2">{copy.comfortVoyage}</p>
            <ListRow leading={<LifeBuoy size={20} />} title="Ask for a paw…" subtitle="Three free moves, or pass the level along" clamp={false} onClick={() => { setPaused(false); setAsking(true); }} />
            <ListRow leading={<RotateCcw size={20} />} title="Start over" subtitle="A new board for the same level" onClick={() => void startOver()} />
            <ListRow leading={<Sailboat size={20} />} title="Back to the chart" subtitle="Your board will keep." onClick={onChart} />
          </div>
        )}
      >
        <div className="mx-auto flex h-full w-full max-w-md flex-col gap-2 px-3 pb-3 pt-1" data-testid="sgv-play">
          <StarMeter level={level} score={hud.score} cleared={hud.status === 'won'} calm={calm} />
          <div className="flex flex-wrap items-center gap-2">
            <ObjectiveBar state={hud} compact />
            <span className="ml-auto shrink-0 whitespace-nowrap"><MovesPill movesLeft={hud.movesLeft} label={movesLeftText(hud.movesLeft)} /></span>
          </div>
          {current && <div className="flex"><CurrentMarker spec={current} movesUntil={hud.currentIn} /></div>}
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <BoardFit>
              <SwapBoard
                {...board.boardProps} disabled={paused || asking || out} onBeat={onBeat}
                hintAfterMs={hint ? COMFORT_HINT_MS[comfort] : null}
              />
            </BoardFit>
          </div>
        </div>
      </ArcadeShell>
      <OutOfMoves
        open={out} left={out ? remainingText(state) : null} seed={run.seed} key={run.seed} me={me}
        passTo={pass.ok && partner ? partner.name : null}
        onAgain={again} onPass={() => { if (partner) passLevel(n, '', partner.name); }} onChart={onChart}
      />
      <RescueSheet
        open={asking} onClose={() => setAsking(false)} voyage={voyage} level={n} run={run}
        onSent={() => { setAsking(false); onMoored(); }}
      />
    </>
  );
}

/** The largest 7-by-8 box that fits, so the board never spills on a short phone. */
export function BoardFit({ children }: { children: React.ReactNode }) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!box) return undefined;
    const measure = (): void => setWidth(Math.floor(Math.min(box.clientWidth, (box.clientHeight * 362) / 412)));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, [box]);
  return (
    <div ref={setBox} className="flex h-full w-full items-center justify-center">
      {width > 0 && <div className="relative isolate" style={{ width }}>{children}</div>}
    </div>
  );
}
