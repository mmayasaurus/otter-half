// The player for a Daily Six and a Duel leg: question, payoff, waiting, result. Restorable at every point.
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection, useMe, usePartner } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, EmptyState, Screen, Skeleton, toast } from '@/core/ui';
import { useComfort } from '@/kits/party-deck-kit';
import { notifyPartner, useSealedAll, useSealedStep, useSession } from '@/kits/party-play-kit';
import { SealedBubble, SessionShell, SummaryCard, WaitingPanel, partySfx } from '@/kits/party-stage-kit';
import { DAILY_N, DUEL_ROUNDS, MODULE_ID } from '../config';
import { useBank } from '../hooks/useBank';
import { useCarried } from '../hooks/useCarried';
import { useFinish } from '../hooks/useFinish';
import { useLiveLink } from '../hooks/useLiveLink';
import { later } from '../hooks/quiet';
import { useStart } from '../hooks/useStart';
import { dailyId, useTriviaSessions, type TriviaSession } from '../hooks/useTriviaSessions';
import { nextView } from '../logic/flow';
import { planDaily, planDuel } from '../logic/plan';
import { scoreDaily, scoreDuelLeg, seatsOf } from '../logic/score';
import { touchesFence } from '../logic/step';
import type { DailyConfig, DailySummary, DuelSummary, OptionIndex, StepItem, TriviaAnswer } from '../logic/types';
import { ShellDot } from '../ui/glyphs';
import { LockBar } from '../ui/LockBar';
import { NumberPad } from '../ui/NumberPad';
import { OptionList } from '../ui/OptionList';
import { PayoffPanel, withUnit } from '../ui/PayoffPanel';
import { QuestionCard } from '../ui/QuestionCard';
import { ResultList } from '../ui/ResultList';
import { BARNACLE } from '../ui/who';
import { DailyResult } from './DailyResult';
import { DuelResult } from './DuelResult';
import { OfflineDaily } from './OfflineDaily';

export function Drifted({ title, line }: { title: string; line: string }) {
  const nav = useNav();
  return (
    <Screen title={title} back={() => nav.go('/')}>
      <EmptyState icon="🌊" title={line} action={<Button onClick={() => nav.go('/')}>Back to the tides</Button>} />
    </Screen>
  );
}
export function Loading({ title }: { title: string }) {
  const nav = useNav();
  return (
    <Screen title={title} back={() => nav.go('/')}>
      <div className="flex flex-col gap-4" aria-busy="true"><Skeleton height={150} /><Skeleton height={56} /><Skeleton height={56} /><Skeleton height={56} /></div>
    </Screen>
  );
}

export function SessionScreen({ id }: { id: string }) {
  const { status, session } = useSession<DailyConfig, StepItem, DailySummary | DuelSummary>(id);
  const { online } = useConnection();
  const { all: carried } = useCarried();
  const today = useToday();
  const [held, setHeld] = useState(false);
  const dayKey = id.startsWith(dailyId('')) ? id.slice(dailyId('').length) : null;
  const local = dayKey !== null && (held || carried.some((c) => c.day === dayKey) || (dayKey === today && status === 'missing' && !online));
  if (status === 'loading') return <Loading title="Trivia Tides" />;
  if (local) return <OfflineDaily dayKey={dayKey} hold={setHeld} />;
  if (status === 'missing' || !session || session.status === 'archived') return <Drifted title="Trivia Tides" line="This one drifted off." />;
  return <Player key={id} session={session} />;
}

export interface Feedback { step: number; answer: TriviaAnswer }

/** One question: choose, lock in, and then the payoff until "Next". */
export function StepView({ shell, steps, at, done, daily, feedback, busy, onLock, onNext }: {
  shell: Omit<ComponentProps<typeof SessionShell>, 'children' | 'footer' | 'step' | 'steps'>;
  steps: readonly StepItem[]; at: number; done: readonly number[]; daily: boolean; feedback: Feedback | null; busy: boolean;
  onLock: (answer: TriviaAnswer) => void; onNext: () => void;
}) {
  const me = useMe();
  const [pick, setPick] = useState<number | null>(null);
  const [guess, setGuess] = useState('');
  const step = steps[at]!;
  const next = (): void => { setPick(null); setGuess(''); onNext(); };
  const lock = (): void => onLock(step.num ? { id: step.id, n: Number(guess) } : { id: step.id, pick: pick as OptionIndex });
  const correct = feedback && !step.num ? feedback.answer.pick === step.a : null;
  const off = feedback?.answer.n !== undefined && step.num ? Math.abs(feedback.answer.n - step.num.value) : null;
  const footer = feedback ? <Button size="lg" block onClick={next}>{at === steps.length - 1 ? 'Done' : 'Next'}</Button>
    : <LockBar ready={step.num ? guess !== '' : pick !== null} busy={busy} onLock={lock} />;
  return (
    <SessionShell {...shell} step={at} steps={steps.length} footer={footer}>
      {daily ? (
        <div className="flex justify-between px-1" aria-hidden="true">
          {steps.map((s, i) => <ShellDot key={s.id} state={done.includes(i) ? 'done' : 'todo'} />)}
        </div>
      ) : null}
      <QuestionCard key={step.id} step={step}
        {...(step.num ? { eyebrow: 'One for the tide. It only counts if you finish level.' } : {})}
        {...(!daily && at === DUEL_ROUNDS - 1 ? { badge: <span className="flex-none rounded-full bg-tone-soft px-2.5 py-0.5 text-sm font-bold text-ink">Counts double</span> } : {})}>
        {step.num ? (
          feedback ? null : <NumberPad value={guess} onChange={setGuess} {...(step.num.unit ? { unit: step.num.unit } : {})} disabled={busy} />
        ) : feedback ? (
          <OptionList step={step} reveal={{ fresh: true, picks: [{ who: me, me: true, pick: feedback.answer.pick ?? null }] }} />
        ) : (
          <OptionList step={step} value={pick} onChange={setPick} locked={busy} />
        )}
      </QuestionCard>
      {feedback ? (
        <PayoffPanel step={step} correct={correct}
          {...(off !== null ? { extra: off === 0 ? 'Spot on.' : `You said ${withUnit(feedback.answer.n!)}. You were ${off.toLocaleString('en-GB')} away.` } : {})} />
      ) : null}
    </SessionShell>
  );
}

function Player({ session }: { session: TriviaSession }) {
  const { id, steps } = session;
  const daily = session.mode === 'daily';
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { myFences } = useComfort();
  const all = useSealedAll<TriviaAnswer>(id);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);

  const mine = useMemo(() => all.mine.map((s) => s.step), [all.mine]);
  const hidden = useMemo(() => (daily ? [] : steps.flatMap((step, i) => (touchesFence(step, myFences) ? [i] : []))), [daily, steps, myFences]);
  const view = nextView({ steps: steps.length, mine, revealedAll: all.allRevealed, hiddenForMe: hidden });
  const mineDone = mine.length === steps.length;
  const partnerDone = !!partner && (session.sealed[partner.id]?.length ?? 0) === steps.length;

  // A question I may not be shown is answered with a pass straight away; it counts for neither of us.
  const toPass = hidden.find((i) => !mine.includes(i));
  const passing = useSealedStep<TriviaAnswer>(id, toPass ?? 0);
  useEffect(() => {
    if (toPass === undefined || passing.mine) return;
    void passing.seal({ id: steps[toPass]!.id, pass: true }).catch(later('sitting a question out'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toPass, passing.mine]);

  const link = useLiveLink(id, view.kind === 'question' && !feedback ? 'question' : 'other', partnerDone);

  // One notice, from whoever locks in the last question.
  const wasOpen = useRef(!mineDone);
  useEffect(() => {
    if (!mineDone || !wasOpen.current) return;
    wasOpen.current = false;
    if (!partner || link.present()) return;
    const text = partnerDone ? 'A Trivia Tides result is ready to pop.' : daily ? "Today's Daily Six is ready when you are." : 'A Duel leg is waiting in Trivia Tides.';
    void notifyPartner({ id, moduleId: MODULE_ID }, partnerDone ? 'reveal' : 'waiting', text).catch(later('a notice'));
  }, [mineDone, partner, partnerDone, daily, id, link]);

  const at = feedback?.step ?? (view.kind === 'question' ? view.step : 0);
  const sealed = useSealedStep<TriviaAnswer>(id, at);
  const lock = async (answer: TriviaAnswer): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      await sealed.seal(answer);
      partySfx.seal();
      haptics.light();
      setFeedback({ step: at, answer });
    } catch (error) {
      console.error(`[${MODULE_ID}] could not lock in`, error);
      toast('That did not lock in. Give it another try.');
    } finally {
      setBusy(false);
    }
  };

  const title = daily ? 'Daily Six' : 'Duel';
  const shell = {
    title, me, partner: partner ?? BARNACLE, onExit: () => nav.go('/'),
    ...(partner ? { partnerState: link.partnerState } : {}),
  };

  if (session.status === 'finished' && !all.allRevealed && !session.summary && !feedback) {
    // Closed for one of us alone: a daily from an earlier day.
    return mineDone ? <SessionShell {...shell}><OwnResult session={session} answers={all.mine.map((s) => s.answer)} /></SessionShell>
      : <Drifted title={title} line="This one drifted off." />;
  }

  if (feedback || view.kind === 'question') {
    return (
      <StepView shell={shell} steps={steps} at={at} done={mine} daily={daily} feedback={feedback} busy={busy}
        onLock={(answer) => void lock(answer)} onNext={() => setFeedback(null)} />
    );
  }
  if (view.kind === 'waiting') return <SessionShell {...shell}><Waiting session={session} answers={all.mine.map((s) => s.answer)} /></SessionShell>;
  return <SessionShell {...shell}><PairResult session={session} mine={all.mine.map((s) => s.answer)} theirs={all.partner.map((s) => s.answer)} /></SessionShell>;
}

type Answers = readonly (TriviaAnswer | null)[];

function useOwn(session: TriviaSession, answers: Answers) {
  const me = useMe();
  const rounds = session.mode === 'daily' ? session.steps : session.steps.slice(0, DUEL_ROUNDS);
  const ok = rounds.filter((step, i) => answers[i]?.id === step.id && answers[i]?.pick === step.a).length;
  const points = rounds.reduce((sum, step, i) => sum + (answers[i]?.pick === step.a ? (i === DUEL_ROUNDS - 1 ? 200 : 100) : 0), 0);
  const rows = session.steps.map((step, i) => {
    const a = answers[i];
    return { step, picks: [{ who: me, me: true, pick: a?.pick ?? a?.n ?? null }], ...(a?.pass ? { washed: true } : {}) };
  }).filter((row) => !row.washed);
  return { ok, points, rows };
}

/** Mine are in. What there is to do now, and never a word about the other phone. */
function Waiting({ session, answers }: { session: TriviaSession; answers: Answers }) {
  const nav = useNav();
  const partner = usePartner();
  const trivia = useTriviaSessions();
  const bank = useBank();
  const { startClimb, startLeg } = useStart(trivia, bank);
  const { ok, points, rows } = useOwn(session, answers);
  const daily = session.mode === 'daily';
  const myClimb = trivia.climbs.find((m) => m.myTurn);
  const ready = bank.status === 'ready';
  return (
    <div data-view="waiting" className="flex flex-col gap-4">
      <div className="flex items-center gap-4 rounded-card bg-surface p-4 shadow-card">
        <SealedBubble state="mine" size="md" />
        <h2 className="min-w-0 font-display text-2xl font-semibold leading-tight text-ink">{daily ? `You knew ${ok} of ${DAILY_N}` : `Your leg: ${points} points`}</h2>
      </div>
      <WaitingPanel
        headline={partner ? "Sealed and floating. The rest pops when you've both played." : 'Sealed and floating. Your partner gets the same six once the two of you are linked.'}
        actions={[
          { label: 'Spar with Barnacle', hint: 'Seven quick ones, no clock', onPress: () => nav.go('/solo') },
          ...(partner && ready ? [
            myClimb ? { label: 'Take your Climb turn', hint: `Step ${myClimb.data.state.step}`, onPress: () => nav.go(`/climb/m/${myClimb.id}`) }
              : { label: 'Start a climb', hint: 'One team, three ropes', onPress: () => void startClimb() },
            ...(daily && !trivia.buckets.myLegs.length && trivia.canBank ? [{ label: 'Start a leg', hint: 'Seven questions, whenever', onPress: () => void startLeg() }] : []),
          ] : []),
          { label: 'Back to the Sandbar', onPress: () => nav.open('party-sandbar') },
        ]}
      />
      <ResultList rows={rows} />
    </div>
  );
}

/** The single-player ending of a daily that closed before the other half was played. */
function OwnResult({ session, answers }: { session: TriviaSession; answers: Answers }) {
  const nav = useNav();
  const { ok, rows } = useOwn(session, answers);
  return (
    <div data-result="own" className="flex flex-col gap-4">
      <SummaryCard title={`You knew ${ok} of ${DAILY_N}.`} lines={[]} primary={{ label: 'Back to the tides', onPress: () => nav.go('/') }} />
      <ResultList rows={rows} />
    </div>
  );
}

function PairResult({ session, mine, theirs }: { session: TriviaSession; mine: Answers; theirs: Answers }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const trivia = useTriviaSessions();
  const bank = useBank();
  const { startClimb, startLeg } = useStart(trivia, bank);
  const { markWatched } = useSession(session.id);
  const summary = useMemo(() => {
    if (session.summary) return session.summary;
    const theirId = partner?.id ?? session.createdBy;
    const seats = seatsOf(me.id, theirId);
    const bySeat = seats[0] === me.id ? [mine, theirs] : [theirs, mine];
    const [x, y] = bySeat.map((list) => list.map((a) => a ?? undefined)) as [(TriviaAnswer | undefined)[], (TriviaAnswer | undefined)[]];
    return session.mode === 'daily' ? scoreDaily(seats, session.steps, x, y) : scoreDuelLeg(seats, session.steps, x, y);
  }, [session, mine, theirs, me.id, partner?.id]);
  const plan = useMemo(() => (summary.kind === 'daily' ? planDaily(session.id, session.config.day ?? '', summary) : planDuel(session.id, summary)), [summary, session]);
  const finish = useFinish(plan);
  const finished = finish.view?.finishedAt !== undefined;
  const watched = useRef(false);
  useEffect(() => {
    if (!finished || watched.current) return;
    watched.current = true;
    void markWatched().catch(later('marking a result as seen'));
  }, [finished, markWatched]);
  if (finish.loading) return <Skeleton height={220} />;
  if (summary.kind === 'daily') return <DailyResult steps={session.steps} summary={summary} finish={finish} {...(partner ? { onClimb: () => void startClimb() } : {})} />;
  const leg = trivia.buckets.myLegs.length > 0;
  return (
    <DuelResult steps={session.steps} summary={summary} finish={finish}
      primary={leg || !trivia.canBank || !partner ? { label: 'Back to the tides', onPress: () => nav.go('/') } : { label: 'Another leg', onPress: () => void startLeg() }} />
  );
}
