// Seven rounds against the house otter. The run lives on this phone only and survives a reload.
import { useEffect, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { db, newId, useDoc, useMe } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import { Button, EmptyState, Skeleton, toast } from '@/core/ui';
import { barnacle, finishPlay } from '@/kits/party-play-kit';
import { HostLine, SessionShell, SummaryCard, partySfx } from '@/kits/party-stage-kit';
import { useComfort } from '@/kits/party-deck-kit';
import { DUEL_PATTERN, DUEL_ROUNDS, MODULE_ID, SOLO_PAID_RUNS } from '../config';
import { SOLO_QUIPS, type QuipKind } from '../content/quips';
import { keep, recall, recallText } from '../hooks/store';
import { later } from '../hooks/quiet';
import { useBank } from '../hooks/useBank';
import { NoQuestions } from '../logic/draw';
import { makeOffer } from '../logic/duel';
import { COLL } from '../logic/plan';
import { readRun, soloAnswer, soloDeal, soloNext, soloScore, soloStart, type House, type SoloRun } from '../logic/solo';
import { touchesFence } from '../logic/step';
import type { CategoryId, Difficulty, SoloStats } from '../logic/types';
import { CategoryTiles } from '../ui/CategoryTiles';
import { LockBar } from '../ui/LockBar';
import { OptionList } from '../ui/OptionList';
import { PayoffPanel } from '../ui/PayoffPanel';
import { QuestionCard } from '../ui/QuestionCard';
import { ResultList } from '../ui/ResultList';
import { ScoreStrip } from '../ui/ScoreStrip';
import { BARNACLE } from '../ui/who';

const RUN_KEY = 'party-trivia.solo';
const PAID_KEY = 'party-trivia.solo.counted';
const house: House = barnacle;

/** An unfinished spar on this phone. */
export function storedRun(): SoloRun | null {
  const run = readRun(recallText('session', RUN_KEY));
  return run && run.phase !== 'done' ? run : null;
}

/** My private tally and a few Shells, once per run. */
async function finishRun(run: SoloRun, me: string, tier: 'quick' | 'none', before: SoloStats | undefined): Promise<void> {
  if (recall<string>('session', PAID_KEY) === run.id) return;
  keep('session', PAID_KEY, run.id);
  const { me: mine, barnacle: his, correct, answered } = soloScore(run);
  const old = before ?? { runs: 0, wins: 0, level: 0, answered: 0, correct: 0 };
  await db.set<SoloStats>(COLL.solo, me, {
    runs: old.runs + 1, wins: old.wins + (mine > his ? 1 : 0), level: old.level + (mine === his ? 1 : 0),
    answered: old.answered + answered, correct: old.correct + correct,
  }, { private: true });
  await finishPlay({ id: run.id, moduleId: MODULE_ID }, { tier, outcome: { kind: 'shared' }, participants: [me], feed: null });
}

export function Solo() {
  const nav = useNav();
  const me = useMe();
  const bank = useBank();
  const { myFences } = useComfort();
  const { data: stats, loading: statsLoading } = useDoc<SoloStats>(COLL.solo, me.id);
  const [paid, setPaid] = useMySetting('party-trivia.solo-day', { day: '', n: 0 });
  const [run, setRun] = useState<SoloRun | null>(storedRun);
  const [pick, setPick] = useState<number | null>(null);
  const [dealing, setDealing] = useState<CategoryId | null>(null);
  const save = (next: SoloRun): void => { setRun(next); keep('session', RUN_KEY, next); };

  const offerFor = (id: string, round: number, chosen: SoloRun['chosen']): CategoryId[] =>
    makeOffer(id, round, bank.fresh(DUEL_PATTERN[round - 1] as Difficulty), bank.enabled, chosen);
  const begin = (): void => { const id = `solo-${newId()}`; save(soloStart(id, offerFor(id, 1, {}))); };
  const ready = bank.status === 'ready';
  useEffect(() => {
    if (ready && !run) begin();
    // Starts exactly one run, once the bank is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, run === null]);

  const settled = useRef<string | null>(null);
  useEffect(() => {
    if (!run || run.phase !== 'done' || statsLoading || settled.current === run.id) return;
    settled.current = run.id;
    if (recall<string>('session', PAID_KEY) === run.id) return;
    const today = day.today();
    const n = paid.day === today ? paid.n : 0;
    void finishRun(run, me.id, n < SOLO_PAID_RUNS ? 'quick' : 'none', stats ?? undefined)
      .then(() => setPaid({ day: today, n: n + 1 })).catch(later('closing a spar'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run?.id, run?.phase, statsLoading]);

  const deal = async (cat: CategoryId): Promise<void> => {
    if (!run || dealing) return;
    setDealing(cat);
    try {
      save(soloDeal(run, cat, await bank.draw({ tier: DUEL_PATTERN[run.round - 1] as Difficulty, cat, seed: run.id })));
      setPick(null);
    } catch (error) {
      toast(error instanceof NoQuestions ? error.message : 'That door stuck. Give it another push.');
      if (!(error instanceof NoQuestions)) console.error(`[${MODULE_ID}] could not deal`, error);
    } finally {
      setDealing(null);
    }
  };

  const shell = { title: 'Spar', me, partner: BARNACLE, onExit: () => nav.go('/') };
  if (bank.status === 'error') {
    return (
      <SessionShell {...shell}>
        <EmptyState icon="🪢" title="The question bank got tangled." body="Try again, or come back in a moment." action={<Button onClick={bank.retry}>Try again</Button>} />
      </SessionShell>
    );
  }
  if (!run) return <SessionShell {...shell}><div className="flex flex-col gap-3" aria-busy="true"><Skeleton height={64} /><Skeleton height={80} /><Skeleton height={80} /><Skeleton height={80} /></div></SessionShell>;

  const score = soloScore(run);
  const strip = <ScoreStrip people={[me, BARNACLE]} scores={[score.me, score.barnacle]} note={run.phase === 'done' ? '' : `${run.round} of ${DUEL_ROUNDS}`} />;

  if (run.phase === 'done') {
    const kind = score.me > score.barnacle ? 'solo-win' : score.me < score.barnacle ? 'solo-loss' : 'waiting';
    const rows = run.items.map((step, i) => ({
      step, picks: [{ who: me, me: true, pick: run.picks[i]! }, { who: BARNACLE, me: false, pick: run.barnacle[i]! }], ...(i === DUEL_ROUNDS - 1 ? { tag: 'double' } : {}),
    }));
    return (
      <SessionShell {...shell}>
        <div data-result="solo" className="flex flex-col gap-4">
          <HostLine text={barnacle.line(kind, run.id)} />
          <SummaryCard title={`You ${score.me} · Barnacle ${score.barnacle}`} lines={[`You knew ${score.correct} of ${score.answered}.`]}
            primary={{ label: 'Another round', onPress: () => { setPick(null); begin(); } }}
            secondary={{ label: 'Back to the tides', onPress: () => nav.go('/') }} />
          <ResultList rows={rows} />
        </div>
      </SessionShell>
    );
  }

  const double = run.round === DUEL_ROUNDS;
  if (run.phase === 'pick') {
    return (
      <SessionShell {...shell} step={run.round - 1} steps={DUEL_ROUNDS}>
        {strip}
        <h2 className="px-1 font-display text-2xl font-semibold leading-tight text-ink">{double ? 'Spring tide: double points' : 'Your pick'}</h2>
        <CategoryTiles offer={run.offer} tier={DUEL_PATTERN[run.round - 1] as Difficulty} onPick={(cat) => void deal(cat)} busy={dealing} />
      </SessionShell>
    );
  }

  const step = run.items[run.round - 1]!;
  if (run.phase === 'question') {
    if (touchesFence(step, myFences)) {
      return (
        <SessionShell {...shell} step={run.round - 1} steps={DUEL_ROUNDS}
          footer={<Button size="lg" block onClick={() => save({ ...run, phase: 'pick', items: run.items.slice(0, -1) })}>Pick again</Button>}>
          {strip}<EmptyState icon="🌊" title="That one washed out." body="Fresh question coming." />
        </SessionShell>
      );
    }
    return (
      <SessionShell {...shell} step={run.round - 1} steps={DUEL_ROUNDS}
        footer={<LockBar ready={pick !== null} onLock={() => { partySfx.seal(); save(soloAnswer(run, pick!, house)); }} />}>
        {strip}
        <QuestionCard key={step.id} step={step}><OptionList step={step} value={pick} onChange={setPick} /></QuestionCard>
      </SessionShell>
    );
  }

  const mine = run.picks[run.round - 1]!;
  const his = run.barnacle[run.round - 1]!;
  const kind: QuipKind = mine === step.a ? (his === step.a ? 'bothKnew' : 'youKnew') : his === step.a ? 'heKnew' : 'neither';
  return (
    <SessionShell {...shell} step={run.round - 1} steps={DUEL_ROUNDS} footer={(
      <Button size="lg" block onClick={() => { setPick(null); save(soloNext(run, double ? [] : offerFor(run.id, run.round + 1, run.chosen))); }}>{double ? 'See how it went' : 'Next'}</Button>
    )}>
      {strip}
      <QuestionCard step={step}>
        <OptionList step={step} reveal={{ fresh: true, picks: [{ who: me, me: true, pick: mine }, { who: BARNACLE, me: false, pick: his }] }} />
      </QuestionCard>
      <PayoffPanel key={step.id} step={step} correct={mine === step.a} />
      <HostLine text={barnacle.pick(`${run.id}:quip:${run.round}`, SOLO_QUIPS[kind])} />
    </SessionShell>
  );
}
