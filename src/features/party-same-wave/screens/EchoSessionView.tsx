// One Echo round, from the first seed to the summary. What is on screen comes from documents (spec 4.6).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Button, IconButton, Skeleton, toast } from '@/core/ui';
import { CardMenu, useResolved } from '@/kits/party-deck-kit';
import type { Deck } from '@/kits/party-deck-kit';
import { barnacle, useSealedAll, useSealedStep, useSession } from '@/kits/party-play-kit';
import { HostLine, SessionShell } from '@/kits/party-stage-kit';
import { Lift, Pill, Waiting } from '../components/Away';
import { echoFollowUp } from '../content/lines';
import { seedDeck } from '../deck';
import { useFinish } from '../hooks/useFinish';
import { useLater } from '../hooks/useLater';
import { useLiveLink } from '../hooks/useLiveLink';
import { usePair } from '../hooks/usePair';
import { useMyView } from '../hooks/useViews';
import { useWaveSessions } from '../hooks/useWaveSessions';
import { matchSeed } from '../logic/echo';
import { echoView, isPassive, sameView } from '../logic/flow';
import type { EchoFlowInput, EchoView } from '../logic/flow';
import { followUpSeed, scoreEcho } from '../logic/score';
import type { EchoPair, EchoSession, EchoSummary, Seat } from '../logic/types';
import { useEchoAnswer } from './EchoAnswer';
import { EchoReveal } from './EchoReveal';
import { EchoSummaryView } from './EchoSummary';

type Shell = Omit<ComponentProps<typeof SessionShell>, 'children'>;

/** Seals one seed as a skip the moment it is mounted, without ever showing it (the late fence guard, spec 4.8). */
function QuietSkip(p: { sessionId: string; step: number }) {
  const { status, mine, seal } = useSealedStep<string[]>(p.sessionId, p.step);
  const sent = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || mine || sent.current) return;
    sent.current = true;
    seal(null).catch((err) => { sent.current = false; console.warn('[party-same-wave] skip', err); });
  }, [status, mine, seal]);
  return null;
}

export function EchoSessionView({ session }: { session: EchoSession }) {
  const nav = useNav();
  const { me, partner, other } = usePair();
  const { online } = useConnection();
  const { markWatched } = useSession(session.id);
  const all = useSealedAll<string[]>(session.id);
  const view = useMyView(session.id);
  const { canBank, resumeOf } = useWaveSessions();
  const later = useLater(view);
  const mySeat: Seat = session.createdBy === me.id ? 0 : 1;
  const n = session.steps.length;
  const indexes = useMemo(() => session.steps.map((_, i) => i), [session.steps]);
  const theirs = useMemo(() => (partner ? session.sealed[partner.id] ?? [] : []), [partner, session.sealed]);

  // ---- seeds that rest for both of us
  const done = session.summary !== undefined;
  const ids = useMemo(() => (done ? [] : session.steps.map((s) => s.cardId)), [done, session.steps]);
  const cards = useResolved(seedDeck, ids);
  const resting = useMemo(() => new Set(cards.cards.flatMap((c, i) => (c.source === 'resting' && !c.stale ? [i] : []))), [cards]);
  const visible = useMemo(() => indexes.filter((i) => !resting.has(i)), [indexes, resting]);
  const loaded = useSealedStep<string[]>(session.id, 0).status === 'ready' && !view.loading && (done || cards.status !== 'loading');

  // ---- the state machine
  const [shown, setShown] = useState<EchoView | null>(null);
  const [due, setDue] = useState(false);
  const [justSealed, setJustSealed] = useState<number[]>([]);
  const [kept, setKept] = useState<number[]>([]);
  const [peek, setPeek] = useState<number | null>(null);
  const [reopened, setReopened] = useState<number | null>(null);
  const [passed, setPassed] = useState<number[]>([]);
  const [lift, setLift] = useState(0);
  const [host, setHost] = useState<string | null>(null);

  const answerOf = useCallback((list: typeof all.mine, i: number) => list.find((e) => e.step === i), []);
  const mineSteps = useMemo(() => [...new Set([...all.mine.map((e) => e.step), ...justSealed, ...resting])].filter((i) => i !== reopened), [all.mine, justSealed, resting, reopened]);
  const skips = useMemo(() => indexes.filter((i) => resting.has(i) || answerOf(all.mine, i)?.answer === null || answerOf(all.partner, i)?.answer === null),
    [indexes, resting, all, answerOf]);
  const watched = [...(view.doc.watched ?? []), ...passed, ...skips];
  const link = useLiveLink(session.id, shown?.kind === 'answer' ? 'answer' : 'other', shown?.kind === 'answer' ? shown.step : undefined, shown?.kind === 'answer' && theirs.includes(shown.step));
  const input: EchoFlowInput = {
    steps: n, reveal: session.reveal, live: session.pace === 'live' && link.present, mine: mineSteps, theirs, revealed: all.revealedSteps, watched, keptGoing: [...kept, ...skips],
  };
  const latest = useRef(input);
  latest.current = input;

  const summary = useMemo<EchoSummary | undefined>(() => {
    if (session.summary) return session.summary;
    if (!partner || !all.allRevealed || !loaded) return undefined;
    const mine = indexes.map((i) => answerOf(all.mine, i)?.answer ?? null);
    const their = indexes.map((i) => answerOf(all.partner, i)?.answer ?? null);
    const [x, y] = mySeat === 0 ? [mine, their] : [their, mine];
    return scoreEcho(session.steps.map((s) => s.word), x, y, { seats: mySeat === 0 ? [me.id, partner.id] : [partner.id, me.id], resting });
  }, [session.summary, session.steps, partner, all, loaded, indexes, answerOf, mySeat, me.id, resting]);
  const over = view.doc.finishedAt !== undefined && summary !== undefined;

  useEffect(() => {
    if (!loaded) return;
    const stale = (shown?.kind === 'answer' && peek === null && mineSteps.includes(shown.step)) || (shown?.kind === 'reveal' && resting.has(shown.step));
    if (!(shown === null || due || stale || isPassive(shown))) return;
    const next = over ? { kind: 'summary' as const } : echoView(latest.current);
    if (due) setDue(false);
    if (!shown || !sameView(shown, next)) setShown(next);
  });
  const again = useCallback(() => { setPeek(null); setDue(true); }, []);

  // ---- the result
  const atEnd = shown?.kind === 'summary';
  const firstTime = useRef<boolean | null>(null);
  if (atEnd && firstTime.current === null) firstTime.current = view.doc.finishedAt === undefined;
  const result = useFinish(session, atEnd ? summary : undefined, view);
  useEffect(() => { if (atEnd && over) markWatched().catch((err) => console.warn('[party-same-wave] watched', err)); }, [atEnd, over, markWatched]);
  const ask = summary ? followUpSeed(summary) : undefined;
  const followUp = ask === undefined ? undefined : { step: ask, text: echoFollowUp(session.seed, ask), ...later(ask, `What does “${summary!.rows[ask]!.word}” bring back for you?`) };

  const base: Shell = { title: 'Echo', me, partner: other, partnerState: link.state, onExit: () => nav.go('/', { replace: true }) };
  const quiet = [...resting].filter((i) => !answerOf(all.mine, i)).map((i) => <QuietSkip key={i} sessionId={session.id} step={i} />);

  if (!shown) return <SessionShell {...base}>{quiet}<Skeleton variant="card" height="8rem" /><Skeleton variant="card" height="12rem" /></SessionShell>;

  if (shown.kind === 'answer') {
    const index = peek ?? shown.step;
    const place = visible.indexOf(index);
    return (
      <AnswerStep key={index} session={session} index={index} shell={{ ...base, step: place, steps: visible.length }} quiet={quiet} lift={lift} host={host}
        queued={all.revealedSteps.some((i) => !watched.includes(i)) && session.reveal === 'per-step'}
        onBack={place > 0 ? () => setPeek(visible[place - 1]!) : undefined}
        onForward={peek !== null ? () => { const to = visible[place + 1]; setPeek(to === undefined || to === shown.step ? null : to); } : undefined}
        onUnsealed={() => { setReopened(index); setJustSealed((l) => l.filter((i) => i !== index)); setShown({ kind: 'answer', step: index }); setPeek(null); }}
        onSealed={(skipped) => {
          setJustSealed((l) => [...l, index]);
          setReopened(null);
          setHost(skipped ? barnacle.line('skip', `${session.id}:${index}`) : null);
          if (skipped) setKept((l) => [...l, index]); else setLift((k) => k + 1);
          again();
        }}
        onFailed={() => { setJustSealed((l) => l.filter((i) => i !== index)); setShown({ kind: 'answer', step: index }); }} />
    );
  }

  if (shown.kind === 'reveal') {
    const i = shown.step;
    const mine = answerOf(all.mine, i);
    const their = answerOf(all.partner, i);
    const rest = visible.filter((k) => k > i && all.revealedSteps.includes(k) && !watched.includes(k));
    const last = rest.length === 0 && mineSteps.length === n && all.allRevealed;
    // The last reveal is reported to play-kit only after the finish, so whoever leaves in between still finds it.
    const next = (steps: number[], toEnd: boolean): void => {
      setPassed((l) => [...l, ...steps]);
      view.watch(steps);
      if (!toEnd) markWatched(steps).catch((err) => console.warn('[party-same-wave] watched', err));
      again();
    };
    const pairs = mine?.answer && their?.answer
      ? mySeat === 0 ? matchSeed(mine.answer, their.answer) : matchSeed(their.answer, mine.answer).map(([a, b, near]): EchoPair => [b, a, near]) : [];
    return (
      <SessionShell {...base} step={visible.indexOf(i)} steps={visible.length} footer={(
        <>
          <Button size="lg" block onClick={() => next([i], last)}>{last ? 'See the summary' : 'Next seed'}</Button>
          {!last && all.allRevealed ? <Button variant="ghost" block className="mt-1" onClick={() => next(all.revealedSteps, true)}>Skip to the summary</Button> : null}
        </>
      )}>
        {quiet}
        {mine?.answer && their?.answer ? (
          <EchoReveal key={i} word={session.steps[i]!.word} index={i} seed={session.seed} mine={mine.answer} theirs={their.answer} pairs={pairs} me={me} other={other}
            sealedAt={Math.max(mine.sealedAt, their.sealedAt)} followUp={followUp?.step === i ? followUp : undefined}
            onSeen={() => { view.watch([i]); if (!last) markWatched([i]).catch((err) => console.warn('[party-same-wave] watched', err)); }} />
        ) : <Skeleton variant="card" height="12rem" />}
      </SessionShell>
    );
  }

  if (shown.kind === 'waiting') {
    const { step } = shown;
    const bothIn = step === undefined ? theirs.length === n : theirs.includes(step);
    const headline = bothIn ? (online ? 'Both in. Ready to pop.' : 'Sealed. It surfaces as soon as this phone is back online.')
      : step !== undefined ? "Sealed. Popping when you're both in." : "Sealed and floating. The echoes come back when you're both in.";
    return (
      <SessionShell {...base} {...(step === undefined ? {} : { step: visible.indexOf(step), steps: visible.length })}>
        {quiet}
        <div className="relative flex flex-col gap-4">
          <Lift n={lift} bubbles={3} />
          <Waiting headline={headline} seed={session.id} both={bothIn}
            onKeepGoing={shown.canContinue && step !== undefined && !bothIn ? () => { setKept((l) => [...l, step]); again(); sfx.play('tap'); } : undefined} />
        </div>
      </SessionShell>
    );
  }

  return (
    <SessionShell {...base}>
      {summary ? (
        <EchoSummaryView session={session} summary={summary} mySeat={mySeat} result={result} fresh={firstTime.current === true}
          canStart={canBank && !resumeOf('echo')} followUp={followUp} />
      ) : <Skeleton variant="card" height="14rem" />}
    </SessionShell>
  );
}

function AnswerStep(p: {
  session: EchoSession; index: number; shell: Shell; quiet: ReactNode; lift: number; host: string | null; queued: boolean;
  onBack?: () => void; onForward?: () => void; onSealed: (skipped: boolean) => void; onUnsealed: () => void; onFailed: () => void;
}) {
  const { session, index } = p;
  const step = session.steps[index]!;
  const { seal } = useSealedStep<string[]>(session.id, index);
  const send = (words: string[] | null): void => {
    seal(words).catch((err) => {
      console.warn('[party-same-wave] seal', err);
      toast('That did not seal. Try once more.', { tone: 'warn' });
      p.onFailed();
    });
    if (words === null) { toast('Passed. Plenty more in the sea.', { key: 'wave-pass' }); sfx.play('splash', { volume: 0.5 }); }
    p.onSealed(words === null);
  };
  const { body, footer } = useEchoAnswer({ sessionId: session.id, index, word: step.word, onSeal: send, onUnsealed: p.onUnsealed });
  return (
    <SessionShell {...p.shell} menu={<CardMenu deck={seedDeck as Deck<unknown>} cardId={step.cardId} />}
      footer={<>{p.queued ? <Pill text="An echo is ready to pop" /> : null}{footer}</>}>
      {p.quiet}
      <div className="relative flex flex-col gap-4">
        <Lift n={p.lift} bubbles={3} />
        {p.onBack || p.onForward ? (
          <div className="-mb-2 flex items-center justify-between">
            {p.onBack ? <IconButton label="Back one seed" icon={ChevronLeft} onClick={p.onBack} /> : <span />}
            {p.onForward ? <Button size="sm" variant="ghost" onClick={p.onForward}>Forward</Button> : null}
          </div>
        ) : null}
        {body}
        {p.host ? <HostLine text={p.host} /> : null}
      </div>
    </SessionShell>
  );
}
