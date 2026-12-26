// One storm: ready, run, waiting, result. A run lives in memory until all twenty are sealed as one answer (spec 4.2).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { now, useConnection } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Skeleton, toast } from '@/core/ui';
import { useComfort } from '@/kits/party-deck-kit';
import type { Topic } from '@/kits/party-deck-kit';
import { notifyPartner, useSealedStep } from '@/kits/party-play-kit';
import { SessionShell } from '@/kits/party-stage-kit';
import { PACE_SETTING } from '../config';
import { useFinish } from '../hooks/useFinish';
import { useLater } from '../hooks/useLater';
import { useLiveLink } from '../hooks/useLiveLink';
import { usePair } from '../hooks/usePair';
import { useRatherSessions } from '../hooks/useRatherSessions';
import { useMyView } from '../hooks/useViews';
import type { SplitPace } from '../logic/run';
import { scoreSplit } from '../logic/score';
import type { SplitAnswer, SplitSession, SplitSummary } from '../logic/types';
import { Waiting, useStartSplit } from '../parts/Away';
import { SplitReady, StartButton } from './SplitReady';
import { SplitResult } from './SplitResult';
import { SplitRun } from './SplitRun';

export function SplitSessionView({ session }: { session: SplitSession }) {
  const nav = useNav();
  const { me, partner, other, seats, seat } = usePair();
  const { online } = useConnection();
  const { myFences } = useComfort();
  const [pace] = useMySetting<SplitPace>(PACE_SETTING, 'brisk');
  const sealed = useSealedStep<SplitAnswer>(session.id, 0);
  const view = useMyView(session.id);
  const later = useLater(view);
  const { canBank, resumeOf } = useRatherSessions();
  const again = useStartSplit();
  const { pairs } = session.steps[0]!;

  const [run, setRun] = useState<{ goAt?: number } | null>(null);
  const [unsent, setUnsent] = useState<{ answer: SplitAnswer; failed: boolean } | null>(null);
  const hidden = useMemo(() => pairs.map((q) => Boolean(q.topics?.some((t) => (myFences as ReadonlySet<Topic>).has(t)))), [pairs, myFences]);

  const ready = sealed.status === 'ready' && !view.loading;
  const done = Boolean(sealed.mine) || Boolean(session.summary);
  const start = useCallback((at?: number) => {
    const wait = at === undefined ? 0 : at - now();
    setRun((r) => r ?? (wait > 0 ? { goAt: performance.now() + wait } : {}));
  }, []);
  const live = useLiveLink(session.id, ready && !done && !run ? 'ready' : 'other', undefined, sealed.partnerSealed,
    (at) => { if (ready && !done) start(at); });

  const { seal, partnerSealed } = sealed;
  const finishRun = useCallback((a: SplitAnswer) => {
    setUnsent({ answer: a, failed: false });
    seal(a).then(() => setUnsent(null)).catch((err) => {
      console.warn('[party-rather] seal', err);
      setUnsent({ answer: a, failed: true });
      toast('That did not seal. Try once more.', { tone: 'warn' });
    });
    if (session.pace !== 'async' || !partner || (partnerSealed && live.present)) return;
    notifyPartner(session, partnerSealed ? 'reveal' : 'waiting', partnerSealed ? 'A Rather Otter reveal is ready to pop.' : 'A 60-second storm is waiting in Split Second.')
      .catch((err) => console.warn('[party-rather] notice', err));
  }, [seal, session, partner, partnerSealed, live.present]);

  const summary = useMemo<SplitSummary | undefined>(() => {
    if (session.summary) return session.summary;
    if (!seats || !sealed.mine?.answer || !sealed.partner?.answer) return undefined;
    const [x, y] = seat === 0 ? [sealed.mine.answer, sealed.partner.answer] : [sealed.partner.answer, sealed.mine.answer];
    return scoreSplit(pairs, seats, x, y);
  }, [session.summary, seats, seat, sealed.mine, sealed.partner, pairs]);

  const atEnd = ready && Boolean(summary);
  const firstTime = useRef<boolean | null>(null);
  if (atEnd && firstTime.current === null) firstTime.current = view.doc.finishedAt === undefined;
  const result = useFinish(session, atEnd ? summary : undefined, view);
  const { markWatched } = sealed;
  const ended = view.doc.finishedAt !== undefined; // reported after the finish, so the lobby keeps it until then
  useEffect(() => {
    if (atEnd && ended) markWatched().catch((err) => console.warn('[party-rather] watched', err));
  }, [atEnd, ended, markWatched]);

  const exit = (): void => nav.go('/', { replace: true });
  const base = { title: 'Split Second', me, partner: other, partnerState: live.state, onExit: exit };

  if (!ready || (!done && unsent && !unsent.failed)) return <SessionShell {...base}><Skeleton variant="card" height="14rem" /></SessionShell>;
  if (summary) {
    return (
      <SessionShell {...base}>
        <SplitResult session={session} summary={summary} result={result} fresh={firstTime.current === true} later={later}
          onAnother={again.open && (canBank || resumeOf('split-second')) ? () => void again.start() : undefined} />
      </SessionShell>
    );
  }
  if (!done && unsent) {
    return (
      <SessionShell {...base} footer={<Button size="lg" block onClick={() => finishRun(unsent.answer)}>Seal my storm</Button>}>
        <SplitReady pace={pace} together={false} />
      </SessionShell>
    );
  }
  if (!done && run) return <SplitRun pairs={pairs} hidden={hidden} pace={pace} goAt={run.goAt} onDone={finishRun} onExit={exit} />;
  if (!done) {
    return (
      <SessionShell {...base} footer={<StartButton together={live.bothReady} onStart={() => start(live.bothReady ? live.startTogether() : undefined)} />}>
        <SplitReady pace={pace} together={live.bothReady} />
      </SessionShell>
    );
  }
  const popping = sealed.partnerSealed;
  return (
    <SessionShell {...base}>
      <Waiting seed={session.id} popping={popping}
        headline={popping && !online ? 'Sealed. It pops as soon as this phone is back online.' : popping ? 'Both in. Ready to pop.' : "Sealed and floating. The meter shows when you've both swiped."} />
    </SessionShell>
  );
}
