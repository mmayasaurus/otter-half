// One dilemmas session, from the first card to the summary. What is on screen comes from documents (spec 4.5).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { rng } from '@/core/gamekit';
import { Button, IconButton, Skeleton, toast } from '@/core/ui';
import { CardMenu, useComfort } from '@/kits/party-deck-kit';
import type { Deck, Topic } from '@/kits/party-deck-kit';
import { barnacle, notifyPartner, useSealedAll, useSealedStep, useSession } from '@/kits/party-play-kit';
import { HostLine, SessionShell } from '@/kits/party-stage-kit';
import { FOLLOW_UPS, openerFor } from '../content/followups';
import { dilemmaDeck } from '../deck';
import { useFinish } from '../hooks/useFinish';
import { useLater } from '../hooks/useLater';
import { useLiveLink } from '../hooks/useLiveLink';
import { nameOf, usePair } from '../hooks/usePair';
import { useRatherSessions } from '../hooks/useRatherSessions';
import { useMyView } from '../hooks/useViews';
import { nextView, sameView } from '../logic/flow';
import type { View } from '../logic/flow';
import { scoreDilemmas } from '../logic/score';
import type { DilemmaSession, DilemmaStep, DilemmaSummary, Pick } from '../logic/types';
import { Waiting } from '../parts/Away';
import { Lift } from '../parts/Lift';
import { useDilemmaAnswer } from './DilemmaAnswer';
import { DilemmaReveal } from './DilemmaReveal';
import { DilemmaSummaryView } from './DilemmaSummary';

type Seal = (answer: Pick | null, extra?: { prediction?: Pick; note?: string }) => void;

/** Seals one step as a skip the moment it is mounted, without ever showing it (the late fence guard, spec 4.6). */
function QuietSkip(p: { sessionId: string; step: number }) {
  const { status, mine, seal } = useSealedStep<Pick, Pick>(p.sessionId, p.step);
  const sent = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || mine || sent.current) return;
    sent.current = true;
    seal(null).catch((err) => { sent.current = false; console.warn('[party-rather] skip', err); });
  }, [status, mine, seal]);
  return null;
}

export function DilemmaSessionView({ session }: { session: DilemmaSession }) {
  const nav = useNav();
  const { me, partner, other, seats, seat } = usePair();
  const { online } = useConnection();
  const { myFences } = useComfort();
  const { markWatched } = useSession(session.id);
  const all = useSealedAll<Pick, Pick>(session.id);
  const view = useMyView(session.id);
  const { canBank, resumeOf } = useRatherSessions();
  const later = useLater(view);
  const loaded = useSealedStep<Pick, Pick>(session.id, 0).status === 'ready' && !view.loading;

  const n = session.steps.length;
  const indexes = useMemo(() => session.steps.map((_, i) => i), [session.steps]);
  const theirs = useMemo(() => (partner ? session.sealed[partner.id] ?? [] : []), [partner, session.sealed]);
  const answerOf = useCallback((list: typeof all.mine, i: number) => list.find((e) => e.step === i), []);

  // ---- which steps I can see at all
  const fenced = useCallback((s: DilemmaStep): boolean => Boolean(s.topics?.some((t) => (myFences as ReadonlySet<Topic>).has(t))), [myFences]);
  const hidden = useMemo(() => indexes.filter((i) => fenced(session.steps[i]!) && (answerOf(all.mine, i)?.answer ?? null) === null),
    [indexes, fenced, session.steps, all.mine, answerOf]);
  const visible = useMemo(() => indexes.filter((i) => !hidden.includes(i)), [indexes, hidden]);

  // ---- the state machine
  const [shown, setShown] = useState<View | null>(null);
  const [due, setDue] = useState(false);
  const [justSealed, setJustSealed] = useState<number[]>([]);
  const [kept, setKept] = useState<number[]>([]);
  const [peek, setPeek] = useState<number | null>(null);
  /** The step I took my answer back from: its old entry may linger for a moment. */
  const [reopened, setReopened] = useState<number | null>(null);
  /** Reveals I am done with but have not reported yet, because they were the last ones (see `next` below). */
  const [passed, setPassed] = useState<number[]>([]);
  const [lift, setLift] = useState(0);
  const [skipLine, setSkipLine] = useState<string | null>(null);

  const partnerSealedHere = shown?.kind === 'answer' && theirs.includes(shown.step);
  const live = useLiveLink(session.id, shown?.kind === 'answer' ? 'answer' : 'other', shown?.kind === 'answer' ? shown.step : undefined, partnerSealedHere);

  const mineSteps = useMemo(() => [...new Set([...all.mine.map((e) => e.step), ...justSealed, ...hidden])], [all.mine, justSealed, hidden]);
  const skips = useMemo(() => indexes.filter((i) => hidden.includes(i) || answerOf(all.mine, i)?.answer === null || answerOf(all.partner, i)?.answer === null),
    [indexes, hidden, all, answerOf]);
  const input = {
    steps: n, reveal: session.reveal, live: session.pace === 'live' && live.present, mine: mineSteps, theirs,
    revealed: all.revealedSteps, watched: [...(session.watched[me.id] ?? []), ...passed, ...skips], finished: view.doc.finishedAt !== undefined,
    keptGoing: [...kept, ...skips],
  };
  const latest = useRef(input);
  latest.current = input;

  useEffect(() => {
    // After a reload my newest answers can arrive a moment after the first ones: never stay on a card that is sealed.
    const stale = shown?.kind === 'answer' && peek === null && reopened !== shown.step && answerOf(all.mine, shown.step) !== undefined;
    if (!loaded || !(shown === null || due || stale || shown.kind === 'waiting')) return;
    const next = nextView(latest.current);
    if (due) setDue(false);
    if (!shown || !sameView(shown, next)) setShown(next);
  });

  // A step somebody skipped has nothing to pop: tick it off, so the lobby never promises a reveal that is not there.
  useEffect(() => {
    if (!loaded || all.allRevealed) return;
    const empty = skips.filter((i) => all.revealedSteps.includes(i) && !(session.watched[me.id] ?? []).includes(i));
    if (empty.length) markWatched(empty).catch((err) => console.warn('[party-rather] watched', err));
  }, [loaded, all, skips, session.watched, me.id, markWatched]);

  const again = useCallback(() => { setPeek(null); setDue(true); }, []);

  // ---- notices: this module sends its own two (spec 4.12)
  const complete = loaded && all.mine.length === n;
  const wasComplete = useRef<boolean | null>(null);
  useEffect(() => {
    if (!loaded) return;
    const before = wasComplete.current;
    wasComplete.current = complete;
    if (before !== false || !complete || session.pace !== 'async' || !partner) return;
    const reveal = theirs.length === n;
    if (reveal && live.present) return;
    notifyPartner(session, reveal ? 'reveal' : 'waiting', reveal ? 'A Rather Otter reveal is ready to pop.' : 'Fresh bubbles are waiting in Rather Otter.')
      .catch((err) => console.warn('[party-rather] notice', err));
  }, [loaded, complete, session, partner, theirs, n, live.present]);

  // ---- the result
  const summary = useMemo<DilemmaSummary | undefined>(() => {
    if (session.summary) return session.summary;
    if (!seats || !all.allRevealed) return undefined;
    const [x, y] = seat === 0 ? [all.mine, all.partner] : [all.partner, all.mine];
    return scoreDilemmas(session.steps, seats, x, y);
  }, [session.summary, session.steps, seats, seat, all]);
  const atEnd = shown?.kind === 'summary';
  const firstTime = useRef<boolean | null>(null);
  if (atEnd && firstTime.current === null) firstTime.current = view.doc.finishedAt === undefined;
  const ended = view.doc.finishedAt !== undefined;
  const result = useFinish(session, atEnd ? summary : undefined, view);
  useEffect(() => {
    if (atEnd && ended) markWatched().catch((err) => console.warn('[party-rather] watched', err));
  }, [atEnd, ended, markWatched]);

  const followUpFor = (i: number) => {
    const step = session.steps[i]!;
    const theirPick = summary ? (seat === 0 ? summary.rows[i]?.y : summary.rows[i]?.x) : undefined;
    return {
      text: step.followUp ?? rng(`${session.seed}:${i}`).pick([...FOLLOW_UPS]),
      ...later(i, theirPick ? `Why “${step[theirPick]}”?` : `Why that one: “${step.a}” or “${step.b}”?`),
    };
  };

  const base = {
    title: 'Rather Otter', me, partner: other, partnerState: live.state, onExit: () => nav.go('/', { replace: true }),
  };
  const quiet = hidden.filter((i) => !answerOf(all.mine, i)).map((i) => <QuietSkip key={i} sessionId={session.id} step={i} />);

  if (!shown) return <SessionShell {...base}>{quiet}<Skeleton variant="card" height="8rem" /><Skeleton variant="card" height="10rem" /></SessionShell>;

  if (shown.kind === 'answer') {
    const index = peek ?? shown.step;
    const place = visible.indexOf(index);
    return (
      <AnswerStep key={index} session={session} index={index} base={base} quiet={quiet} lift={lift} hostLine={skipLine}
        place={place} count={visible.length} name={nameOf(other)}
        ready={all.revealedSteps.some((i) => !input.watched.includes(i)) && session.reveal === 'per-step'}
        onBack={place > 0 ? () => setPeek(visible[place - 1]!) : undefined}
        onForward={peek !== null ? () => setPeek(visible[place + 1] === shown.step ? null : visible[place + 1] ?? null) : undefined}
        onUnsealed={() => { setReopened(index); setJustSealed((l) => l.filter((i) => i !== index)); setShown({ kind: 'answer', step: index }); setPeek(null); }}
        onSealed={(skipped) => {
          setJustSealed((l) => [...l, index]);
          setReopened(null);
          setSkipLine(skipped ? barnacle.line('skip', `${session.id}:${index}`) : null);
          if (skipped) setKept((l) => [...l, index]);
          else setLift((k) => k + 1);
          again();
        }}
        onFailed={() => { setJustSealed((l) => l.filter((i) => i !== index)); setShown({ kind: 'answer', step: index }); }} />
    );
  }

  if (shown.kind === 'reveal') {
    const i = shown.step;
    const mine = answerOf(all.mine, i);
    const their = answerOf(all.partner, i);
    const rest = indexes.filter((k) => k > i && all.revealedSteps.includes(k) && !skips.includes(k) && !(session.watched[me.id] ?? []).includes(k));
    const last = rest.length === 0 && mineSteps.length === n && all.allRevealed;
    // Play-kit lists a session only while something in it is unwatched or it is finished. So the reveal that leads to
    // the summary is reported after the finish, not before: whoever leaves in between still finds it in the lobby.
    const next = (steps: number[], toEnd: boolean): void => {
      haptics.tap();
      if (toEnd) { setPassed(steps); again(); } else void markWatched(steps).then(again, again);
    };
    return (
      <SessionShell {...base} step={visible.indexOf(i)} steps={visible.length} footer={(
        <>
          <Button size="lg" block onClick={() => next([i], last)}>{last ? 'See the summary' : 'Next'}</Button>
          {!last && all.allRevealed ? <Button variant="ghost" block className="mt-1" onClick={() => next(all.revealedSteps, true)}>Skip to the summary</Button> : null}
        </>
      )}>
        {quiet}
        {mine?.answer && their?.answer ? (
          <DilemmaReveal key={i} step={session.steps[i]!} lead={session.steps[i]!.lead ?? openerFor(session.seed, i)} mine={mine} theirs={their} followUp={summary?.sharpest === i ? followUpFor(i) : undefined}
            onSeen={() => { if (!last) markWatched([i]).catch((err) => console.warn('[party-rather] watched', err)); }} />
        ) : <Skeleton variant="card" height="12rem" />}
      </SessionShell>
    );
  }

  if (shown.kind === 'waiting') {
    const step = shown.step;
    const bothIn = step === undefined ? theirs.length === n && complete : theirs.includes(step);
    const headline = bothIn ? (online ? 'Both in. Ready to pop.' : 'Sealed. It pops as soon as this phone is back online.')
      : step !== undefined || (session.pace === 'live' && live.present) ? "Sealed. Popping when you're both in." : 'Sealed and floating.';
    return (
      <SessionShell {...base} {...(step === undefined ? {} : { step: visible.indexOf(step), steps: visible.length })}>
        {quiet}
        <div className="relative flex flex-col gap-4">
          <Lift n={lift} />
          <Waiting headline={headline} seed={session.id} popping={bothIn} short={step !== undefined}
            onKeepGoing={shown.canContinue && step !== undefined ? () => { setKept((l) => [...l, step]); again(); sfx.play('tap'); } : undefined} />
        </div>
      </SessionShell>
    );
  }

  return (
    <SessionShell {...base}>
      {summary ? (
        <DilemmaSummaryView session={session} summary={summary} view={view} result={result} fresh={firstTime.current === true}
          canDeal={canBank && !resumeOf('dilemmas')} followUpFor={followUpFor} />
      ) : <Skeleton variant="card" height="14rem" />}
    </SessionShell>
  );
}

function AnswerStep(p: {
  session: DilemmaSession; index: number; place: number; count: number; name: string; ready: boolean; lift: number; hostLine: string | null;
  base: Omit<Parameters<typeof SessionShell>[0], 'children'>; quiet: ReactNode;
  onBack?: () => void; onForward?: () => void; onSealed: (skipped: boolean) => void; onUnsealed: () => void; onFailed: () => void;
}) {
  const { session, index } = p;
  const step = session.steps[index]!;
  const { seal } = useSealedStep<Pick, Pick>(session.id, index);
  const send: Seal = (answer, extra) => {
    seal(answer, extra).catch((err) => {
      console.warn('[party-rather] seal', err);
      toast('That did not seal. Try once more.', { tone: 'warn' });
      p.onFailed();
    });
    if (answer === null) { toast('Skip. Plenty more in the sea.', { key: 'rather-skip' }); sfx.play('splash', { volume: 0.5 }); }
    p.onSealed(answer === null);
  };
  const { body, footer } = useDilemmaAnswer({ sessionId: session.id, index, step, lead: step.lead ?? openerFor(session.seed, index), onSeal: send, onUnsealed: p.onUnsealed });
  const pack = step.source !== 'custom';
  return (
    <SessionShell {...p.base} step={p.place} steps={p.count}
      menu={pack ? <CardMenu deck={dilemmaDeck as Deck<unknown>} cardId={step.cardId} onRetired={p.onForward ? undefined : () => send(null)} /> : undefined}
      footer={(
        <>
          {p.ready ? <p role="status" className="mx-auto mb-2 w-fit rounded-pill bg-accent-soft px-4 py-1.5 text-sm font-bold text-ink">A bubble is ready to pop</p> : null}
          {footer}
        </>
      )}>
      {p.quiet}
      <div className="relative flex flex-col gap-4">
        <Lift n={p.lift} />
        {p.onBack || p.onForward ? (
          <div className="-mb-2 flex items-center justify-between">
            {p.onBack ? <IconButton label="Back one card" icon={ChevronLeft} onClick={p.onBack} /> : <span />}
            {p.onForward ? <Button size="sm" variant="ghost" onClick={p.onForward}>Forward</Button> : null}
          </div>
        ) : null}
        {body}
        {p.hostLine ? <HostLine text={p.hostLine} /> : null}
      </div>
    </SessionShell>
  );
}
