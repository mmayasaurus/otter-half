// Ten knots against one stopwatch. It starts when I do and never pauses; afterwards the times are compared.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { floatText, haptics, sfx } from '@/core/fx';
import { now, useMe, usePartner } from '@/core/sdk';
import { Button, cx, EmptyState, PartnerGate, Screen } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer, usePuzzle } from '@/kits/word-duo-kit';
import { LetterRack, useRack, useWordEntry } from '@/kits/word-play-kit';
import { Curtain } from '../components/Curtain';
import { Knot, Letters, Vanished, Words } from '../components/Gate';
import { PlayMenu } from '../components/Options';
import { CountIn } from '../components/RackGame';
import { COUNTDOWN_MS, ID, SKIP_AFTER_MS, UNTANGLE_CEILING_MS } from '../config';
import { PLAY } from '../data/copy';
import { puzzleOpts, type RoundRef } from '../hooks/rounds';
import { useHalf } from '../hooks/useHalf';
import { useRackKeys } from '../hooks/useRackKeys';
import { useRoundView } from '../hooks/useRounds';
import { useTick } from '../hooks/useTick';
import type { RoundDoc, RunDoc, UntangleEntry, UntanglePayload } from '../logic/types';
import { buildUntangleEntry, isUntangled, knotIndex, makeUntangle, maySkip, readKnots, skipKnot, solveKnot, startKnots, stopwatch, type Knots } from '../logic/untangle';
import { knotsKey, playedAt, resultPath } from '../logic/views';
import { KeptAsSolo } from './RackPlay';

declare global {
  interface Window {
    /** DEV builds only, for e2e.play.mjs: the answer to the knot on the table. */
    __flotsamKnot?: string;
  }
}

export function UntanglePlay({ roundId }: { roundId: string }) {
  const nav = useNav();
  const me = useMe();
  const { round, run, state, loading } = useRoundView(roundId);
  const keptAsSolo = round !== undefined && state === 'banked' && playedAt(round, me.id) === null;
  const done = round !== undefined && !keptAsSolo && (state === 'sealed' || state === 'reveal-ready' || state === 'revealed' || state === 'banked');
  useEffect(() => {
    if (done && round) nav.go(resultPath(roundId, round), { replace: true });
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen title="Untangle" subtitle={round?.name} back={() => nav.go('/')} actions={<PlayMenu />}>
      <PartnerGate>
        {!round || !state ? (loading ? <PuzzleShimmer /> : <Vanished />)
          : keptAsSolo ? <KeptAsSolo round={round} />
            : done ? <PuzzleShimmer />
              : <Words>{(dict) => <Rope dict={dict} roundId={roundId} round={round} run={run} />}</Words>}
      </PartnerGate>
    </Screen>
  );
}

interface RopeProps {
  dict: Dictionary;
  roundId: string;
  round: RoundDoc;
  run: RunDoc | undefined;
}
function Rope(props: RopeProps) {
  const { dict, roundId } = props;
  const handle = usePuzzle<UntanglePayload>(ID, knotsKey(roundId), (seed) => makeUntangle(dict, seed), puzzleOpts(dict));
  return <Letters handle={handle}>{(payload) => <Loaded {...props} scrambles={payload.scrambles} />}</Letters>;
}

const finished = (k: Knots, run: RunDoc): UntangleEntry =>
  isUntangled(k) ? buildUntangleEntry(k, { startedAt: run.startedAt, endedAt: k.since, endedBy: 'done' }) : buildUntangleEntry(k, { startedAt: run.startedAt, endedAt: run.endsAt, endedBy: 'recovered' });

function Loaded({ dict, roundId, round, run, scrambles }: RopeProps & { scrambles: string[] }) {
  const me = useMe();
  const partner = usePartner();
  const ref = useMemo<RoundRef>(() => ({ roundId, round, me, partner }), [roundId, round, me, partner]);
  const half = useHalf<UntangleEntry, Knots>({ ref, run, read: readKnots, settle: (k, r) => ({ entry: finished(k, r), ghost: null }), isDone: isUntangled });
  if (half.phase === 'failed') return <Knot onRetry={half.retry} />;
  if (half.phase === 'loading') return <PuzzleShimmer />;
  if (half.phase === 'before' || !run) {
    const theirs = playedAt(round, partner?.id ?? null) !== null;
    return (
      <Curtain
        title="Ten knots" lines={[theirs && partner ? `${partner.name} has been here. Same ten, same order.` : 'Short ones first, then the long ones.', 'Put the letters in order. A skip costs 20 seconds.']}
        clockLine={PLAY.knots}
        onStart={() => {
          const at = now() + COUNTDOWN_MS;
          half.begin('ghost', at, UNTANGLE_CEILING_MS / 1000, startKnots(at));
        }}
      />
    );
  }
  if (half.phase === 'lost') {
    return (
      <EmptyState
        icon="⏳" title="Your five minutes have run out" body="Seal it with what was saved (nothing untangled)?"
        action={<Button onClick={() => half.close({ entry: finished(startKnots(run.startedAt), run), ghost: null })}>Seal it</Button>}
      />
    );
  }
  return (
    <Game
      dict={dict} scrambles={scrambles} run={run} initial={half.draft ?? startKnots(run.startedAt)} onKnots={half.keep}
      onEnd={(k, endedBy) => void half.seal({ entry: buildUntangleEntry(k, { startedAt: run.startedAt, endedAt: endedBy === 'done' ? k.since : run.endsAt, endedBy }), ghost: null })}
    />
  );
}

interface GameProps {
  dict: Dictionary;
  scrambles: string[];
  run: RunDoc;
  initial: Knots;
  onKnots(k: Knots): void;
  onEnd(k: Knots, by: 'done' | 'ceiling'): void;
}
function Game({ dict, scrambles, run, initial, onKnots, onEnd }: GameProps) {
  const { startedAt, endsAt } = run;
  const [knots, setKnots] = useState(initial);
  const latest = useRef({ knots, onKnots, onEnd });
  useEffect(() => {
    latest.current = { ...latest.current, onKnots, onEnd };
  });
  const ended = useRef(false);
  const [over, setOver] = useState(false);
  const watch = useRef<HTMLParagraphElement>(null);
  const [said, setSaid] = useState('');
  const at = useTick(100, !over);
  const started = at >= startedAt;
  const index = knotIndex(knots);

  const end = useCallback((by: 'done' | 'ceiling') => {
    if (ended.current) return;
    ended.current = true;
    setOver(true);
    sfx.play(by === 'done' ? 'success' : 'splash');
    latest.current.onEnd(latest.current.knots, by);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => end('ceiling'), Math.max(0, endsAt - now()));
    return () => clearTimeout(timer);
  }, [endsAt, end]);

  const advance = (next: Knots, line: string): void => {
    if (ended.current || next === latest.current.knots) return;
    latest.current.knots = next;
    setKnots(next);
    setSaid(line);
    latest.current.onKnots(next);
    if (isUntangled(next, scrambles.length)) end('done');
  };
  const solved = (answer: string): void => {
    haptics.success();
    sfx.play('match');
    advance(solveKnot(latest.current.knots, answer, now()), `${answer}. ${index + 1} of ${scrambles.length}.`);
  };
  const skip = (): void => {
    const next = skipKnot(latest.current.knots, now());
    if (next === latest.current.knots) return;
    sfx.play('whoosh');
    if (watch.current) floatText('+20 s', watch.current);
    advance(next, `Skipped, plus 20 seconds. ${index + 1} of ${scrambles.length}.`);
  };
  const elapsed = Math.min(UNTANGLE_CEILING_MS, Math.max(0, at - startedAt));
  const skips = knots.times.filter((t) => t === null).length;

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col gap-5" data-testid="untangle" data-index={index}>
      <div className="text-center">
        <p ref={watch} className="nums font-display text-5xl leading-none font-bold" role="timer" aria-label="Stopwatch">{stopwatch(elapsed)}</p>
        <p className="mt-1 min-h-6 text-sm text-ink-2">{skips > 0 && `plus ${skips * 20} s for ${skips === 1 ? 'one skip' : `${skips} skips`}`}</p>
      </div>
      <Pips knots={knots} of={scrambles.length} />
      {started && !over && index < scrambles.length
        ? <OneKnot key={index} dict={dict} scramble={scrambles[index]} since={knots.since} onSolved={solved} onSkip={skip} at={at} />
        : started ? <PuzzleShimmer /> : <div className="relative mt-auto h-48"><CountIn startedAt={startedAt} /></div>}
      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  );
}

export function Pips({ knots, of }: { knots: Pick<Knots, 'times'>; of: number }) {
  const done = knots.times.filter((t) => t !== null).length;
  return (
    <div className="flex justify-center gap-1.5" role="img" aria-label={`${done} untangled, ${knots.times.length - done} skipped, ${of - knots.times.length} to go`}>
      {Array.from({ length: of }, (_, i) => {
        const time = knots.times[i];
        return (
          <span
            key={i} aria-hidden="true"
            className={cx(
              'grid h-7 w-7 place-items-center rounded-pill border-2 text-sm font-bold',
              time === undefined ? (i === knots.times.length ? 'flotsam-bob border-primary bg-primary-soft' : 'border-line bg-surface') : time === null ? 'border-dashed border-ink-3 text-ink-2' : 'flotsam-pop border-good bg-surface',
            )}
          >
            {time === undefined ? '' : time === null ? '–' : '✓'}
          </span>
        );
      })}
    </div>
  );
}

function OneKnot({ dict, scramble, since, at, onSolved, onSkip }: { dict: Dictionary; scramble: string; since: number; at: number; onSolved(answer: string): void; onSkip(): void }) {
  const letters = useMemo(() => [...scramble], [scramble]);
  const rack = useRack(letters);
  const n = letters.length;
  const rules = useMemo(() => ({ minLength: n, maxLength: n, multiset: scramble }), [n, scramble]);
  const entry = useWordEntry(dict, rules, { moduleId: ID, clearOn: 'never', praise: false, recordFinds: false, toasts: false });
  const wait = Math.max(0, Math.ceil((since + SKIP_AFTER_MS - at) / 1000));

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__flotsamKnot = dict.anagrams(scramble, 'common')[0] ?? '';
    return () => {
      delete window.__flotsamKnot;
    };
  }, [dict, scramble]);

  const submit = (): void => {
    if (rack.word.length !== n) return;
    const res = entry.submitWord(rack.word);
    if (res.ok) onSolved(res.word);
  };
  // The last letter hands the word in by itself. Once per arrangement, so a wrong one is only refused once.
  const { word } = rack;
  const latest = useRef(submit);
  useEffect(() => {
    latest.current = submit;
  });
  useEffect(() => {
    if (word.length === n) latest.current();
  }, [word, n]);
  useRackKeys(rack, submit, true);

  return (
    <>
      <div className="flotsam-snap mt-auto">
        <LetterRack
          letters={rack.order} picked={rack.picked} onPick={rack.pick} onUnpick={rack.unpick} onShuffle={rack.shuffle} onSubmit={submit} onClear={rack.clear}
          minLength={n} submitLabel="Untangle" shake={entry.shakeKey}
        />
      </div>
      <Button block variant="secondary" disabled={!maySkip({ times: [], answers: [], since }, at)} onClick={onSkip}>{wait > 0 ? `Skip in ${wait}` : 'Skip (+20 s)'}</Button>
    </>
  );
}
