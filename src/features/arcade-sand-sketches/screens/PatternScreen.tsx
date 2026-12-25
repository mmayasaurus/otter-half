import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { newId, now } from '@/core/sdk';
import { formatDuration } from '@/core/ui';
import {
  LaunchNotice, ResultsScreen, newSeed, retryRun, submitRun, useArcadeLaunch, useComfort,
  type ComfortLevel, type RunContext, type RunOutcome, type RunResult,
} from '@/kits/arcade-kit';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { SketchTable } from '../board/SketchTable';
import { useSoloGrid } from '../board/grids';
import { COPY } from '../content/copy';
import { packStates, unpackStates, type Puzzle, type WorkDoc, type WorkKey } from '../data/model';
import { dropWork, later, saveWork, useAllWork, useDebouncedSave, usePeople, useWorkLoading } from '../data/store';
import { cluesOf, clueTotal, countTraced, isSolved } from '../logic/clues';
import { GAME_ID, PATTERN_SIZE, RULES_VERSION, VARIANT_ID } from '../logic/constants';
import { generatePattern, type Pattern } from '../logic/pattern';
import { Thumb } from '../render/Thumb';
import { patternPicture } from '../render/palette';
import { Blank, Frame } from '../ui/Frame';

interface Attempt { n: number; key: WorkKey; seed: number; context: RunContext; comfort: ComfortLevel; saved?: WorkDoc }

const keyOf = (c: RunContext): WorkKey => (c.kind === 'daily' ? `t-d-${c.raftDay}` : c.kind === 'challenge' ? `t-c-${c.challengeId}` : 't-free');

export function PatternScreen() {
  const nav = useNav();
  const people = usePeople();
  const launch = useArcadeLaunch(GAME_ID, RULES_VERSION);
  const [comfort] = useComfort(GAME_ID);
  const work = useAllWork();
  const loading = useWorkLoading();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [result, setResult] = useState<{ result: RunResult; pattern: Pattern; outcome?: RunOutcome } | null>(null);
  const count = useRef(0);

  const begin = useCallback((seed: number, context: RunContext, saved?: WorkDoc) => {
    count.current += 1;
    setResult(null);
    setAttempt({ n: count.current, key: keyOf(context), seed, context, comfort: saved?.comfort ?? comfort, saved });
  }, [comfort]);
  /** A new free pattern. Whatever was left of the last one is swept away. */
  const fresh = (seed = newSeed()): void => {
    dropWork(people.me.id, 't-free');
    if (nav.query.size) nav.go('/pattern', { replace: true });
    begin(seed, { kind: 'free' });
  };

  useEffect(() => {
    if (attempt || result || loading) return;
    const context: RunContext | null =
      launch.kind === 'lobby' || launch.kind === 'mode' || launch.kind === 'match' ? { kind: 'free' }
        : launch.state !== 'play' ? null
          : launch.kind === 'daily' ? { kind: 'daily', raftDay: launch.daily.raftDay } : { kind: 'challenge', challengeId: launch.challenge!.id };
    if (!context) return;
    const saved = work.get(keyOf(context));
    const seed = launch.kind === 'daily' ? launch.daily.seed : launch.kind === 'challenge' ? launch.challenge!.seed : undefined;
    const usable = saved && saved.rv === RULES_VERSION && saved.seed !== undefined && (seed === undefined || seed === saved.seed) ? saved : undefined;
    begin(seed ?? usable?.seed ?? newSeed(), context, usable);
  }, [attempt, result, loading, launch, work, begin]);

  if (result) {
    return (
      <ResultsScreen
        result={result.result} outcome={result.outcome} canChallenge onExit={() => nav.go('/', { replace: true })}
        onRetry={() => {
          const next = retryRun(result.result);
          if (next.context.kind === 'free') fresh(next.seed);
          else begin(next.seed, next.context);
        }}
        extra={(
          <figure className="mx-auto flex flex-col items-center gap-2" data-testid="ss-pattern-card">
            <Thumb picture={patternPicture(result.result.seed, result.pattern.mask)} className="w-40 rounded-xl shadow-card" label="The pattern you uncovered" />
            <figcaption className="text-sm text-ink-2">No two tides leave the same pattern.</figcaption>
          </figure>
        )}
      />
    );
  }
  if (attempt) {
    return (
      <Run
        key={attempt.n} attempt={attempt} onQuit={() => nav.go('/', { replace: true })} onRestart={() => fresh()}
        onDone={(run, pattern) => {
          const base = { result: run, pattern };
          setAttempt(null);
          setResult(base);
          later(submitRun(run).then((outcome) => setResult((cur) => (cur?.result === run ? { ...cur, outcome } : cur))));
        }}
      />
    );
  }
  if ((launch.kind === 'daily' || launch.kind === 'challenge') && launch.state !== 'play') {
    return <LaunchNotice launch={launch} onBack={() => nav.go('/', { replace: true })} onFreeRun={(seed) => fresh(seed)} />;
  }
  return <Blank />;
}

/** Active time only: it stands still whenever the clues are covered. */
function useClock(running: boolean, start: number): { ms: number; read: () => number } {
  const total = useRef(start);
  const since = useRef<number | null>(null);
  const [ms, setMs] = useState(start);
  const read = useCallback(() => total.current + (since.current === null ? 0 : performance.now() - since.current), []);
  useEffect(() => {
    if (!running) return undefined;
    since.current = performance.now();
    const timer = setInterval(() => setMs(read()), 250);
    return () => {
      clearInterval(timer);
      total.current = read();
      since.current = null;
      setMs(total.current);
    };
  }, [running, read]);
  return { ms, read };
}

function Run({ attempt, onQuit, onRestart, onDone }: {
  attempt: Attempt; onQuit: () => void; onRestart: () => void; onDone: (result: RunResult, pattern: Pattern) => void;
}) {
  const { seed, context, comfort, key, saved } = attempt;
  const people = usePeople();
  const memberId = people.me.id;
  const pattern = useMemo(() => generatePattern(seed), [seed]);
  const puzzle = useMemo<Puzzle>(() => ({ size: PATTERN_SIZE, mask: pattern.mask, clues: cluesOf(pattern.mask, PATTERN_SIZE), givens: [] }), [pattern]);
  const [covered, setCovered] = useState(true);
  const [paused, setPaused] = useState(false);
  const started = useRef({ at: saved?.startedAt ?? now(), run: saved?.runId ?? newId() });
  const finished = useRef<RunResult | null>(null);
  const latest = useRef<Uint8Array | null>(null);

  const readClock = useRef<() => number>(() => saved?.activeMs ?? 0);
  const write = useCallback((cells: Uint8Array) => {
    if (finished.current) return;
    saveWork(memberId, {
      key, size: PATTERN_SIZE, cells: packStates(cells), startedAt: started.current.at, seed, rv: RULES_VERSION, comfort,
      activeMs: Math.round(readClock.current()), runId: started.current.run,
    });
  }, [memberId, key, seed, comfort]);
  const { save, flush } = useDebouncedSave(write);
  const grid = useSoloGrid(
    puzzle, useMemo(() => (saved ? unpackStates(saved.cells, PATTERN_SIZE) : new Uint8Array(PATTERN_SIZE ** 2)), []), save, // eslint-disable-line react-hooks/exhaustive-deps
  );
  const solved = isSolved(grid.cells, puzzle.clues);
  const running = !covered && !paused && !solved;
  const clock = useClock(running, saved?.activeMs ?? 0);
  readClock.current = clock.read;
  latest.current = grid.cells;

  // The clues are never in sight while the clock stands still, and the time so far is safe.
  useEffect(() => { if (paused) setCovered(true); }, [paused]);
  useEffect(() => {
    if (!covered || clock.read() <= 0 || solved) return;
    if (latest.current) save(latest.current);
    flush();
  }, [covered, clock, solved, save, flush]);

  useEffect(() => {
    if (!solved || finished.current) return;
    finished.current = {
      gameId: GAME_ID, variantId: VARIANT_ID, seed, rulesVersion: RULES_VERSION, score: Math.max(1, Math.round(clock.read())),
      durationMs: Math.round(clock.read()), comfort, context, detail: { Depth: pattern.rounds }, runId: started.current.run,
    };
    save(null);
    dropWork(memberId, key);
  }, [solved, clock, seed, comfort, context, pattern, save, memberId, key]);

  const picture = useMemo(() => patternPicture(seed, pattern.mask), [seed, pattern]);
  return (
    <Frame
      title="10×10 · Tide pattern" timerMs={clock.ms} count={covered && !solved ? undefined : `${countTraced(grid.cells)} of ${clueTotal(puzzle.clues)}`}
      paused={paused} onPausedChange={setPaused} onQuit={onQuit} context={context} wakeLock
    >
      <div className={covered && !solved ? 'invisible h-full' : 'h-full'} aria-hidden={covered && !solved}>
        <SketchTable
          puzzle={puzzle} grid={grid} comfort={comfort} paused={paused || covered} solved={solved} still={false} picture={picture}
          outro={<Hold onDone={() => { if (finished.current) onDone(finished.current, pattern); }} time={clock.ms} />}
        />
      </div>
      {covered && !solved && <Cover ms={clock.ms} onOpen={() => { setCovered(false); sfx.play('whoosh'); haptics.medium(); }} />}
    </Frame>
  );
}

function Cover({ ms, onOpen }: { ms: number; onOpen: () => void }) {
  const calm = useCalmEffects();
  return (
    <motion.button
      type="button" onClick={onOpen} data-testid="ss-cover" initial={calm ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}
      className="absolute inset-3 flex flex-col items-center justify-center gap-5 rounded-card bg-shell-soft bg-speckle px-8 text-center shadow-card"
    >
      <svg viewBox="0 0 120 90" className="w-40 text-shell" aria-hidden="true">
        {[18, 34, 50, 66].map((y, i) => <path key={y} d={`M6 ${y} q13.5 ${i % 2 ? 11 : -11} 27 0 t27 0 t27 0 t27 0`} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity={0.35 + i * 0.18} />)}
      </svg>
      <span className="text-balance font-display text-2xl">{ms > 0 ? COPY.coverResume(formatDuration(ms, 'clock')) : COPY.coverStart}</span>
    </motion.button>
  );
}

/** A breath with the finished pattern before the results. */
function Hold({ onDone, time }: { onDone: () => void; time: number }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const timer = setTimeout(() => done.current(), 900);
    return () => clearTimeout(timer);
  }, []);
  return <p className="text-center font-display text-3xl nums">{formatDuration(time, 'clock')}</p>;
}
