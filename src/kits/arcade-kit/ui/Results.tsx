// End of a run (spec 3.14, 4.12): the score at once, everything the server knows when it arrives, buttons that never move.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { go } from '@/core/nav';
import { Badge, Button, Card, Currency, OtterAvatar, Screen, cx } from '@/core/ui';
import { getGame, getVariant } from '../catalog';
import { MOMENT_REASON, copy } from '../copy';
import { useChallenge, useDaily } from '../hooks';
import { detailFacts, formatScore, isBetter } from '../logic/scores';
import { isInstalled } from '../store/available';
import { dailyRevealLink } from '../store/daily';
import { keepQuiet } from '../store/quiet';
import type { ChallengeView, DailyView, ResultsScreenProps, RunOutcome, ScoreSpec } from '../types';
import { Clam, Crown } from './art';
import { ChallengeActions, ChallengeButton, ChallengeReveal, DailyResult } from './Challenge';
import { ComfortMark, nameOf, useCalm, useCountUp, usePeople } from './common';
import { dailyLine, openLine, resultLine } from './lines';
import { DetailChips } from './Small';

const TAP_GUARD_MS = 250;
const COUNT_MS = 600;
const STAGGER_S = 0.12;

/** Fades in one after another, without pushing the buttons around (those live in the footer). */
function Late({ order, calm, children }: { order: number; calm: boolean; children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: calm ? 0 : 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: calm ? 0.15 : 0.25, delay: calm ? 0 : order * STAGGER_S }}
    >
      {children}
    </motion.div>
  );
}

/** My own sealed score: shown for a moment, then tucked into the shell. */
function SealedBlock({ score, line, counted, calm }: { score: string; line: string; counted: boolean; calm: boolean }) {
  const [shut, setShut] = useState(calm);
  useEffect(() => {
    if (!counted || shut) return undefined;
    const timer = setTimeout(() => {
      setShut(true);
      sfx.play('flip');
      haptics.light();
    }, 700);
    return () => clearTimeout(timer);
  }, [counted, shut]);
  return (
    <Card tone="play" className="flex flex-col items-center gap-2 text-center" data-testid="ak-sealed">
      <Clam open={!shut} still={calm} size={128}>
        {shut ? undefined : <span className="font-display text-lg nums" aria-hidden="true">{score}</span>}
      </Clam>
      <p className="font-bold" role="status">{line}</p>
    </Card>
  );
}

function ChallengeBlock({ view, score, spec, counted, calm, onExit }: {
  view: ChallengeView; score: number; spec: ScoreSpec; counted: boolean; calm: boolean; onExit: () => void;
}) {
  const { partner } = usePeople();
  if (view.status !== 'open') return <ChallengeReveal view={view} onDone={onExit} />;
  const line = openLine(view, nameOf(partner));
  if (view.style === 'blind' && view.mine) {
    return <SealedBlock score={formatScore(spec, score)} line={line} counted={counted} calm={calm} />;
  }
  const chasing = view.style === 'chase' && view.role === 'answerer' && !!view.theirs;
  const caught = chasing && isBetter(spec, score, view.theirs!.score);
  return (
    <Card tone="play" className="flex flex-col gap-3 text-center" data-testid="ak-chase">
      <p className="font-display text-lg" role="status">
        {caught ? copy.chase.caught(formatScore(spec, score), formatScore(spec, view.theirs!.score)) : line}
      </p>
      <ChallengeActions view={view} onGone={onExit} />
    </Card>
  );
}

function DailyBlock({ view, score, counted, calm }: { view: DailyView; score: string; counted: boolean; calm: boolean }) {
  const { partner } = usePeople();
  if (!view.revealed) return <SealedBlock score={score} line={dailyLine(view, partner?.name)} counted={counted} calm={calm} />;
  if (!isInstalled('arcade-daily-dip')) return <DailyResult view={view} />;
  return (
    <Card tone="play" className="flex flex-col items-center gap-3 text-center" data-testid="ak-daily-ready">
      <Clam open={false} still={calm} wobble size={112} />
      <p className="font-display text-xl">{copy.reveal.ready}</p>
      <Button block onClick={() => go(dailyRevealLink(view), { replace: true })}>{copy.reveal.open}</Button>
    </Card>
  );
}

function Rewards({ outcome, calm, from }: { outcome: RunOutcome; calm: boolean; from: number }) {
  if (outcome.rewards.length === 0) return null;
  return (
    <ul className="flex flex-col items-center gap-1.5" data-testid="ak-rewards">
      {outcome.rewards.map((grant, i) => (
        <li key={grant.moment}>
          <Late order={from + i} calm={calm}>
            <span className="flex items-center gap-2 text-sm">
              {grant.shells > 0 && <Currency kind="shells" amount={grant.shells} signed pill size="sm" />}
              {grant.pearls > 0 && <Currency kind="pearls" amount={grant.pearls} signed pill size="sm" />}
              {MOMENT_REASON[grant.moment]}
            </span>
          </Late>
        </li>
      ))}
    </ul>
  );
}

/** Render it in the same frame the run ends, with `outcome` still undefined, and fill the outcome in when it arrives. */
export function ResultsScreen({ result, outcome, onRetry, onExit, canChallenge = true, extra }: ResultsScreenProps) {
  const { me, partner } = usePeople();
  const calm = useCalm();
  const game = getGame(result.gameId);
  const variant = getVariant(result.gameId, result.variantId);
  const spec = variant.score;
  const { context } = result;
  // Counted from the moment the screen is really there: on a slow phone the first render alone can eat the guard.
  const shown = useRef(Infinity);
  useEffect(() => {
    shown.current = performance.now();
  }, []);
  const number = useRef<HTMLParagraphElement>(null);
  // While this is open the run can still be sent as a sealed dip, so a new best is not told to the partner yet.
  useEffect(() => keepQuiet(), []);

  const liveChallenge = useChallenge(context.kind === 'challenge' ? context.challengeId : undefined);
  const liveDaily = useDaily(context.kind === 'daily' ? context.raftDay : undefined);
  const challenge = context.kind === 'challenge' && outcome ? (liveChallenge ?? outcome.challenge) : undefined;
  const daily = context.kind === 'daily' && outcome ? (liveDaily ?? outcome.daily) : undefined;

  // With both dips in, the shells are what this screen is about: my own score steps aside so they fit under it.
  const duel = context.kind === 'challenge' ? (liveChallenge ?? challenge) : undefined;
  const compact = (!!duel && (duel.theirsIn || duel.status !== 'open')) || (context.kind === 'daily' && !!(liveDaily ?? daily)?.theirsIn);

  const count = useCountUp(result.score, { ms: COUNT_MS, run: true, calm, onTick: () => sfx.play('tick', { volume: 0.4 }) });

  // One cheer, once the number has landed and the outcome is in.
  const cheered = useRef(false);
  const won = !!outcome?.personalBest && outcome.previousBest !== undefined;
  useEffect(() => {
    if (!won || !count.done || cheered.current) return;
    cheered.current = true;
    sfx.play('levelup');
    if (!calm) celebrate('stars', { origin: number.current, count: 24 });
  }, [won, count.done, calm]);

  /** The thumb that was still playing must not press anything; a real tap finishes the count. */
  const guard = (event: React.MouseEvent): void => {
    if (performance.now() - shown.current < TAP_GUARD_MS) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    count.finish();
  };

  const sealedOut = context.kind === 'daily' || (context.kind === 'challenge' && !!challenge && !challenge.canPlay);
  const previous = outcome?.previousBest;
  const badges: ReactNode[] = [];
  if (outcome?.raftBest) badges.push(<Badge tone="shell" icon={<Crown size={14} />}>{copy.results.raftBadge}</Badge>);
  if (outcome?.personalBest) badges.push(<Badge tone="good">{copy.results.bestBadge}</Badge>);
  if (previous !== undefined) {
    badges.push(<Badge tone="neutral">{outcome?.personalBest ? copy.results.previous(formatScore(spec, previous)) : copy.results.current(formatScore(spec, previous))}</Badge>);
  }
  const facts = detailFacts(result.detail);
  const text = formatScore(spec, count.value);

  return (
    <div className="contents" onClickCapture={guard}>
      <Screen
        title={game.title} subtitle={variant.title} back={onExit} tone="play"
        footer={(
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onExit} data-testid="ak-exit">{copy.results.back}</Button>
            <Button className="flex-1" size="lg" onClick={onRetry} data-testid="ak-retry">{sealedOut ? copy.results.againFun : copy.results.again}</Button>
          </div>
        )}
      >
        <div className={cx('flex flex-col', compact ? 'gap-4 pt-2' : 'gap-5 pt-5')} data-testid="ak-results">
          <div className={cx('grid items-center', compact ? 'grid-cols-[auto_minmax(0,1fr)] gap-x-3' : 'justify-items-center gap-1 text-center')}>
            <OtterAvatar look={me?.otter} size={compact ? 64 : 92} className={compact ? 'row-span-3' : undefined} mood={outcome?.personalBest ? 'excited' : 'happy'} animated={!calm} />
            <p
              ref={number} className="relative justify-self-start font-display leading-none nums data-[big=true]:justify-self-center" data-big={!compact}
              style={{ fontSize: compact ? '2.25rem' : text.length > 11 ? '2.25rem' : text.length > 7 ? '3rem' : '3.75rem' }}
            >
              {outcome?.raftBest && (
                <motion.span
                  className="absolute -right-5 -top-3" initial={calm ? { opacity: 0 } : { y: -40, rotate: -30, opacity: 0 }}
                  animate={{ y: 0, rotate: 14, opacity: 1 }} transition={calm ? { duration: 0.15 } : { type: 'spring', stiffness: 260, damping: 14 }}
                >
                  <Crown size={30} />
                </motion.span>
              )}
              <span aria-hidden="true">{text}</span>
            </p>
            <p className="sr-only" aria-live="polite">{count.done ? formatScore(spec, result.score) : ''}</p>
            <p className={cx('text-ink-2', compact ? 'mt-1 leading-snug' : 'mt-2 min-h-12 text-balance text-lg')} data-testid="ak-headline">{resultLine(result, spec, outcome)}</p>
            <div className={cx('flex flex-wrap gap-1.5', compact ? 'mt-1.5' : 'min-h-7 justify-center')}>
              {badges.map((badge, i) => <Late key={i} order={i} calm={calm}>{badge}</Late>)}
            </div>
          </div>

          {outcome && <Rewards outcome={outcome} calm={calm} from={badges.length} />}

          {challenge && outcome?.countedAs === 'challenge' && (
            <ChallengeBlock view={challenge} score={result.score} spec={spec} counted={count.done} calm={calm} onExit={onExit} />
          )}
          {daily && outcome?.countedAs === 'daily' && (
            <DailyBlock view={daily} score={formatScore(spec, result.score)} counted={count.done} calm={calm} />
          )}
          {outcome && context.kind !== 'free' && outcome.countedAs === 'free' && (
            <p className="text-center text-sm text-ink-2">{copy.results.freeAnyway}</p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-1.5 text-sm">
            <Badge tone="neutral"><ComfortMark level={result.comfort} word /></Badge>
            <DetailChips facts={facts} />
          </div>

          {canChallenge && variant.duel && context.kind === 'free' && partner && (
            <ChallengeButton gameId={result.gameId} variantId={result.variantId} rulesVersion={result.rulesVersion} fromRun={result} />
          )}
          {extra}
        </div>
      </Screen>
    </div>
  );
}
