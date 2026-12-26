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
import { newDipAsks, tideAttemptKey, unpackAttempt, type AttemptRun } from '../logic/attempt';
import { movesLeftText } from '../logic/levels';
import { isTideOver, newTideRun, tideDetail, tideLink, tideMove } from '../logic/tide';
import type { AttemptDoc, TideContext } from '../logic/types';
import { BoardFit } from './level/Play';
import { useActiveClock, useBoard } from './useBoard';

interface Session {
  context: TideContext; seed: number; key: string;
  /** A new board was asked for: a free one that is still lying here is not simply picked up again. */
  fresh: boolean;
}
const session = (context: TideContext, seed: number, fresh = false): Session => ({ context, seed, key: newId(), fresh });
const FREE: TideContext = { kind: 'free' };
const LINK_WAIT_MS = 4000;

export function TideScreen() {
  const nav = useNav();
  const search = useSearch();
  const launch = useArcadeLaunch(GAME_ID, RULES_VERSION);
  const wanted = tideLink(search);
  const address = tideAttemptKey(wanted);
  const plain = wanted.kind === 'free';
  // Once a run is on the table it stays there, whatever its own result does to the launch state.
  const [run, setRun] = useState<Session | null>(null);
  // Only another address (a challenge opened from a notice, say) clears the table for its own board.
  const [laidFor, setLaidFor] = useState(address);
  if (laidFor !== address) {
    setLaidFor(address);
    if (run && tideAttemptKey(run.context) !== address) setRun(null);
  }
  const elsewhere = launch.kind === 'daily' && launch.state === 'other-game';
  useEffect(() => {
    if (run) return;
    if (launch.kind === 'daily' && launch.state === 'play') setRun(session({ kind: 'daily', raftDay: launch.daily.raftDay }, launch.daily.seed));
    else if (launch.kind === 'challenge' && launch.state === 'play' && launch.challenge) setRun(session({ kind: 'challenge', challengeId: launch.challenge.id }, launch.challenge.seed));
    else if (plain) setRun(session(FREE, newSeed()));
    else if (elsewhere) { toast('Today’s dip is a different game.', { key: 'sgv-launch' }); nav.go('/', { replace: true }); }
  }, [launch, plain, elsewhere, run, nav]);

  // A day that never was: nothing will come of waiting for it.
  const nowhere = !run && !plain && launch.kind === 'lobby';
  useEffect(() => {
    if (!nowhere) return undefined;
    const timer = setTimeout(() => { toast(copy.noSuchDip, { key: 'sgv-launch' }); nav.go('/', { replace: true }); }, LINK_WAIT_MS);
    return () => clearTimeout(timer);
  }, [nowhere, nav]);

  const next = (context: TideContext, seed: number): void => {
    setRun(session(context, seed, true));
    // A free board lives at the plain address, so a reload comes back to it and not to the link it followed.
    if (context.kind === 'free' && !plain) nav.go('/tide', { replace: true });
  };
  const toLobby = (): void => nav.go('/', { replace: true });
  if (run) return <TideRoom key={run.key} session={run} onNext={next} />;
  if (plain || elsewhere || launch.kind === 'lobby' || launch.kind === 'mode' || launch.kind === 'match') return <TideWaiting />;
  return <LaunchNotice launch={launch} onBack={toLobby} onFreeRun={(seed) => next(FREE, seed ?? newSeed())} />;
}

function TideWaiting() {
  return <Screen title="Tide 15" back tone="play"><Skeleton variant="card" height={360} /></Screen>;
}

/** Finds the board that was left here before, then hands over to the table. */
function TideRoom({ session: s, onNext }: { session: Session; onNext(context: TideContext, seed: number): void }) {
  const me = useMe();
  const id = `${me.id}.${tideAttemptKey(s.context)}`;
  const saved = useDoc<AttemptDoc>(COLL.attempts, id);
  const [comfort] = useComfort(GAME_ID);
  const [first, setFirst] = useState<AttemptRun | null>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (first || saved.loading || asked.current) return;
    const kept = unpackAttempt(saved.data);
    const usable = kept?.slot === 'tide' && (s.context.kind === 'free' || kept.seed === s.seed) ? kept : null;
    if (saved.data && !usable) toast(copy.board, { key: 'sgv-aside' });
    const deal = (): void => setFirst(newTideRun(s.seed, comfort, s.context, newId()));
    if (!usable) { deal(); return; }
    if (!s.fresh || s.context.kind !== 'free') { setFirst(usable); return; }
    if (!newDipAsks(usable)) { deal(); return; }
    asked.current = true;
    void confirmDialog({
      title: copy.replaceTitle, body: copy.newDipReplaces(usable.state.movesLeft), confirmLabel: 'New board', cancelLabel: 'Back to that one',
    }).then((yes) => { if (yes) deal(); else setFirst(usable); });
  }, [first, saved.loading, saved.data, s, comfort]);
  if (!first) return <TideWaiting />;
  return <TideTable id={id} initial={first} context={s.context} onNext={onNext} />;
}

function TideTable({ id, initial, context, onNext }: { id: string; initial: AttemptRun; context: TideContext; onNext(context: TideContext, seed: number): void }) {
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
  const { run, hud, busy } = board;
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
    submitRun(final).then((o) => { setOutcome(o); saver.dropRun(ended.runId); }, (err: unknown) => {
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
  if (result) return <ResultsScreen result={result} outcome={outcome} onRetry={() => { const next = retryRun(result); onNext(next.context as TideContext, next.seed); }} onExit={exit} canChallenge />;

  const startOver = async (): Promise<void> => {
    if (run.state.movesMade >= KEEP_ASK_MOVES && !(await confirmDialog({ title: 'Start over?', body: 'You get a new board and fifteen fresh moves.', confirmLabel: 'New board' }))) return;
    saver.drop();
    onNext(FREE, newSeed());
  };
  return (
    <ArcadeShell
      gameId={GAME_ID} saved={context.kind === 'free'} paused={paused} onPausedChange={setPaused} onQuit={exit} howTo={HOW_TO} context={context}
      hud={<Hud score={hud.score} objective="Most points" />}
      settings={(
        <div className="-mx-4 -my-2 flex flex-col">
          <div className="px-4 py-1"><Switch label="Idle hint" description="A gentle nudge when you have been looking for a while." leading={<Lightbulb size={20} />} value={hint} onChange={setHint} /></div>
          {context.kind === 'free' && <p className="px-4 pb-2 text-sm text-ink-2">{copy.comfortTide}</p>}
          {context.kind === 'free' && <ListRow leading={<RotateCcw size={20} />} title="Start over" subtitle="A new board and fifteen fresh moves" onClick={() => void startOver()} />}
          <ListRow leading={<Sailboat size={20} />} title="Save for later" subtitle="Your board will keep." onClick={exit} />
        </div>
      )}
    >
      <div className="mx-auto flex h-full w-full max-w-md flex-col gap-2 px-3 pb-3 pt-1" data-testid="sgv-tide">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 text-balance text-sm font-bold text-ink-2">{context.kind === 'free' ? 'Fifteen moves, all yours' : 'Same board for you both'}</span>
          <span className="shrink-0 whitespace-nowrap"><MovesPill movesLeft={hud.movesLeft} label={movesLeftText(hud.movesLeft)} /></span>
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
