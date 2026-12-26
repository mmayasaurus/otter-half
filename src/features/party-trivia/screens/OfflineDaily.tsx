// Today's six without a connection: the same questions, answered on this phone and handed over later.
import { useEffect, useState } from 'react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection, useMe, usePartner, useSpace } from '@/core/sdk';
import { Button, EmptyState } from '@/core/ui';
import { SealedBubble, SessionShell, WaitingPanel, partySfx } from '@/kits/party-stage-kit';
import { DAILY_N, MODULE_ID } from '../config';
import { dailySteps } from '../hooks/deal';
import { useCarried } from '../hooks/useCarried';
import type { StepItem, TriviaAnswer } from '../logic/types';
import { ResultList } from '../ui/ResultList';
import { BARNACLE } from '../ui/who';
import { Loading, StepView, type Feedback } from './SessionScreen';

const NONE: TriviaAnswer[] = [];

export function OfflineDaily({ dayKey, hold }: {
  dayKey: string;
  /** True while a payoff line is being read: the shared session takes over only after "Next". */
  hold: (on: boolean) => void;
}) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const space = useSpace();
  const { online } = useConnection();
  const { all, carry } = useCarried();
  const [steps, setSteps] = useState<StepItem[] | 'failed' | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [tries, setTries] = useState(0);
  const carried = all.find((c) => c.day === dayKey);
  const answers = carried?.answers ?? NONE;

  const { id: raft, createdAt } = space;
  useEffect(() => {
    let alive = true;
    dailySteps({ id: raft, createdAt }, dayKey).then((six) => { if (alive) setSteps(six); }, (error: unknown) => {
      console.error(`[${MODULE_ID}] the question bank did not open`, error);
      if (alive) setSteps('failed');
    });
    return () => { alive = false; };
  }, [raft, createdAt, dayKey, tries]);
  useEffect(() => () => hold(false), [hold]);

  const shell = { title: 'Daily Six', me, partner: partner ?? BARNACLE, onExit: () => nav.go('/') };
  if (steps === null) return <Loading title="Daily Six" />;
  if (steps === 'failed') {
    return (
      <SessionShell {...shell}>
        <EmptyState icon="🪢" title="The question bank got tangled." body="Try again, or come back once you are online."
          action={<Button onClick={() => { setSteps(null); setTries(tries + 1); }}>Try again</Button>} />
      </SessionShell>
    );
  }

  const at = feedback?.step ?? answers.length;
  if (at < DAILY_N) {
    const lock = (answer: TriviaAnswer): void => {
      const known = (carried?.known ?? 0) + (answer.pick === steps[at]!.a ? 1 : 0);
      hold(true);
      setFeedback({ step: at, answer });
      carry(dayKey, { day: dayKey, answers: [...answers, answer], known });
      partySfx.seal();
      haptics.light();
    };
    const done = Array.from({ length: at + (feedback ? 1 : 0) }, (_, i) => i);
    return (
      <StepView shell={shell} steps={steps} at={at} done={done} daily feedback={feedback} busy={false} onLock={lock}
        onNext={() => { setFeedback(null); hold(false); }} />
    );
  }
  return (
    <SessionShell {...shell}>
      <div data-view="carried" className="flex flex-col gap-4">
        <div className="flex items-center gap-4 rounded-card bg-surface p-4 shadow-card">
          <SealedBubble state="mine" size="md" />
          <h2 className="min-w-0 font-display text-2xl font-semibold leading-tight text-ink">You knew {carried!.known} of {DAILY_N}</h2>
        </div>
        <WaitingPanel
          headline={online ? 'Sending your six across.' : 'Your six are safe on this phone. They float across once you are back online.'}
          actions={[
            { label: 'Spar with Barnacle', hint: 'Seven quick ones, no clock', onPress: () => nav.go('/solo') },
            { label: 'Back to the tides', onPress: () => nav.go('/') },
          ]}
        />
        <ResultList rows={steps.map((step, i) => ({ step, picks: [{ who: me, me: true, pick: answers[i]?.pick ?? null }] }))} />
      </div>
    </SessionShell>
  );
}
