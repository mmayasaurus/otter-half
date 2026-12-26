// Tide 15: fifteen moves on a free board, as a free dip, today's dip, or the answer to a challenge.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, RotateCcw, Sailboat } from 'lucide-react';
import { useSearch } from 'wouter';
import { newId, useDoc, useMe } from '@/core/sdk';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { ListRow, Screen, Skeleton, Switch, confirmDialog, toast } from '@/core/ui';
import {
  ArcadeShell, Hud, LaunchNotice, ResultsScreen, newSeed, retryRun, submitRun, useArcadeLaunch, useComfort, useShellOtter,
  type RunOutcome, type RunResult,
} from '@/kits/arcade-kit';
import { MovesPill, SwapBoard } from '@/kits/arcade-seaglass-kit';
import { HOW_TO, copy } from '../content/copy';
import { BoardSaver, COLL, useVoyageSettings } from '../data/store';
import { COMFORT_HINT_MS, GAME_ID, KEEP_ASK_MOVES, RULES_VERSION, TIDE_VARIANT } from '../logic/constants';
import { tideAttemptKey, unpackAttempt, type AttemptRun } from '../logic/attempt';
import { movesLeftText } from '../logic/levels';
import { isTideOver, newTideRun, tideDetail, tideMove } from '../logic/tide';
import type { AttemptDoc, TideContext } from '../logic/types';
import { BoardFit } from './level/Play';
import { useActiveClock, useBoard } from './useBoard';

interface Session { context: TideContext; seed: number; key: string; }
const session = (context: TideContext, seed: number): Session => ({ context, seed, key: newId() });

export function TideScreen() {
  const nav = useNav();
  const search = useSearch();
  const launch = useArcadeLaunch(GAME_ID, RULES_VERSION);
  // Once a run is on the table it stays there, whatever its own result does to the launch state.
  const [run, setRun] = useState<Session | null>(null);
  const [plain] = useState(() => { const q = new URLSearchParams(search); return !q.has('daily') && !q.has('challenge'); });
  const elsewhere = launch.kind === 'daily' && launch.state === 'other-game';
  useEffect(() => {
    if (run) return;
    if (launch.kind === 'daily' && launch.state === 'play') setRun(session({ kind: 'daily', raftDay: launch.daily.raftDay }, launch.daily.seed));
    else if (launch.kind === 'challenge' && launch.state === 'play' && launch.challenge) setRun(session({ kind: 'challenge', challengeId: launch.challenge.id }, launch.challenge.seed));
    else if (plain) setRun(session({ kind: 'free' }, newSeed()));
    else if (elsewhere) { toast('Today’s dip is a different game.', { key: 'sgv-launch' }); nav.go('/', { replace: true }); }
  }, [launch, plain, elsewhere, run, nav]);

  const toLobby = (): void => nav.go('/', { replace: true });
  if (run) return <TideRoom key={run.key} session={run} onNext={(next) => setRun(session(next.context, next.seed))} />;
  if (plain || elsewhere || launch.kind === 'lobby' || launch.kind === 'mode' || launch.kind === 'match') return <TideWaiting />;
  return (
    <Screen title="Tide 15" back={toLobby} tone="play">
      <LaunchNotice launch={launch} onBack={toLobby} onFreeRun={(seed) => { launch.clear(); setRun(session({ kind: 'free' }, seed ?? newSeed())); }} />
    </Screen>
  );
}

function TideWaiting() {
  return <Screen title="Tide 15" back tone="play"><Skeleton variant="card" height={360} /></Screen>;
}

/** Finds the board that was left here before, then hands over to the table. */
function TideRoom({ session: s, onNext }: { session: Session; onNext(next: { context: TideContext; seed: number }): void }) {
  const me = useMe();
  const id = `${me.id}.${tideAttemptKey(s.context)}`;
  const saved = useDoc<AttemptDoc>(COLL.attempts, id);
  const [comfort] = useComfort(GAME_ID);
  const [first, setFirst] = useState<AttemptRun | null>(null);
  useEffect(() => {
    if (first || saved.loading) return;
    const kept = unpackAttempt(saved.data);
    const usable = kept?.slot === 'tide' && (s.context.kind === 'free' || kept.seed === s.seed) ? kept : null;
    if (saved.data && !usable) toast(copy.board, { key: 'sgv-aside' });
    setFirst(usable ?? newTideRun(s.seed, comfort, s.context, newId()));
  }, [first, saved.loading, saved.data, s, comfort]);
  if (!first) return <TideWaiting />;
  return <TideTable id={id} initial={first} context={s.context} onNext={onNext} />;
}

function TideTable({ id, initial, context, onNext }: { id: string; initial: AttemptRun; context: TideContext; onNext(next: { context: TideContext; seed: number }): void }) {
  const nav = useNav();
  const [comfort] = useComfort(GAME_ID);
  const { hint, setHint } = useVoyageSettings();
  const otter = useShellOtter();
  const [paused, setPaused] = useState(false);
  const saver = useMemo(() => new BoardSaver(id), [id]);
  const clock = useActiveClock(!paused, initial.activeMs);
  const board = useBoard<AttemptRun>(initial, tideMove, ({ run }) => {
    const kept = { ...run, activeMs: clock.read() };
    saver.save(kept);
    if (context.kind !== 'free' || isTideOver(run.state)) saver.flush();       // a sealed dip is never replayed from an older board
    const left = run.state.movesLeft;
    if (left > 0 && left <= 3) { sfx.play('tick'); haptics.light(); }
  });
  const { run, busy } = board;
  const over = isTideOver(run.state);
  useEffect(() => () => saver.flush(), [saver]);
  useEffect(() => { if (paused) saver.flush(); }, [paused, saver]);

  const [result, setResult] = useState<RunResult | null>(null);
  const [outcome, setOutcome] = useState<RunOutcome | undefined>(undefined);
  const submitted = useRef(false);
  const submit = useCallback((ended: AttemptRun) => {
    if (submitted.current) return;
    submitted.current = true;
    const { bestMove, longestChain } = tideDetail(ended);
    const final: RunResult = {
      gameId: GAME_ID, variantId: TIDE_VARIANT, seed: ended.seed, rulesVersion: RULES_VERSION, score: ended.state.score,
      durationMs: Math.max(1, clock.read()), comfort: ended.comfort, context,
      detail: { 'Best move': bestMove, 'Longest chain': longestChain }, ...(ended.runId ? { runId: ended.runId } : {}),
    };
    setResult(final);
    submitRun(final).then((o) => { setOutcome(o); saver.drop(); }, (err: unknown) => {
      // The finished board stays saved, so opening Tide 15 again sends it once more.
      console.warn(`${GAME_ID}: submit a dip`, err);
      toast('That score could not be sent yet. Open Tide 15 again to send it.');
    });
  }, [clock, context, saver]);
  useEffect(() => {
    if (!over || busy) return undefined;
    const timer = setTimeout(() => submit(board.peek()), 450);
    return () => clearTimeout(timer);
  }, [over, busy, submit, board]);

  const exit = (): void => nav.go('/', { replace: true });
  if (result) return <ResultsScreen result={result} outcome={outcome} onRetry={() => { const next = retryRun(result); onNext({ seed: next.seed, context: next.context as TideContext }); }} onExit={exit} canChallenge />;

  const startOver = async (): Promise<void> => {
    if (run.state.movesMade >= KEEP_ASK_MOVES && !(await confirmDialog({ title: 'Start over?', body: 'You get a new board and fifteen fresh moves.', confirmLabel: 'New board' }))) return;
    saver.drop();
    onNext({ context: { kind: 'free' }, seed: newSeed() });
  };
  return (
    <ArcadeShell
      gameId={GAME_ID} paused={paused} onPausedChange={setPaused} onQuit={exit} howTo={HOW_TO} context={context}
      hud={<Hud score={run.state.score} objective="Most points" />}
      settings={(
        <div className="-mx-4 -my-2 flex flex-col">
          <div className="px-4 py-1"><Switch label="Idle hint" description="A gentle nudge when you have been looking for a while." leading={<Lightbulb size={20} />} value={hint} onChange={setHint} /></div>
          {context.kind === 'free' && <ListRow leading={<RotateCcw size={20} />} title="Start over" subtitle="A new board and fifteen fresh moves" onClick={() => void startOver()} />}
          <ListRow leading={<Sailboat size={20} />} title="Save for later" subtitle="Your board will keep." onClick={exit} />
        </div>
      )}
    >
      <div className="mx-auto flex h-full w-full max-w-md flex-col gap-2 px-3 pb-3 pt-1" data-testid="sgv-tide">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-ink-2">{context.kind === 'free' ? 'Fifteen moves, all yours' : 'Fifteen moves, same board for you both'}</span>
          <MovesPill movesLeft={run.state.movesLeft} label={movesLeftText(run.state.movesLeft)} />
        </div>
        <div className="min-h-0 flex-1">
          <BoardFit>
            <SwapBoard
              {...board.boardProps} disabled={paused || over} hintAfterMs={hint ? COMFORT_HINT_MS[comfort] : null}
              onBeat={(beat) => { if (beat === 'chain3' || beat === 'chain5' || beat === 'special' || beat === 'combo') otter.cheer(); }}
            />
          </BoardFit>
        </div>
      </div>
    </ArcadeShell>
  );
}
