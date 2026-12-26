// /s/:id — one address for the whole life of a quiz: answering, my side, the pop, and on to the saved card.
import { useEffect, useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen } from '@/core/ui';
import { leaveTo, useSealedAll, useSealedStep, useSession } from '@/kits/party-play-kit';
import type { Step } from '../components/QuestionView';
import { Broken, Drifted, Loading, TooNew, useHome } from '../components/Frames';
import { useFinish } from '../hooks/useCards';
import { usePair } from '../hooks/usePair';
import { useQuiz } from '../hooks/useQuiz';
import type { Shelf } from '../hooks/useShelf';
import { buildReading } from '../logic/reading';
import { GUESS_STEP, MODULE_ID, RATE_STEP, TITLE } from '../types';
import type { FloatAnswer, FloatConfig, FloatSession, Quiz, QuizCard, Reading } from '../types';
import { MySide } from './MySide';
import { Play } from './Play';
import { Reveal } from './Reveal';

export function stepsOf(quiz: Quiz, ids: readonly string[]): Step[] | null {
  const steps = ids.map((id): Step | null => {
    if (quiz.kind === 'fuzzies') {
      return id === RATE_STEP ? { id, form: 'rate', quiz, label: 'What melts me' } : id === GUESS_STEP ? { id, form: 'guess', quiz, label: 'A guess at the other side' } : null;
    }
    const q = quiz.questions.find((x) => x.id === id);
    return q ? { id, form: 'ask', q, label: q.label } : null;
  });
  return steps.every((s): s is Step => s !== null) ? steps : null;
}

export function SessionScreen({ id, shelf, editing }: { id: string; shelf: Shelf; editing: boolean }) {
  const nav = useNav();
  const { status, session } = useSession<FloatConfig, string>(id);
  const stored = shelf.stored.find((r) => r.id === id);
  const gone = status === 'missing' || session?.status === 'archived' || (session !== undefined && session.moduleId !== MODULE_ID);
  const toCard = gone && shelf.status !== 'loading' && stored !== undefined && !stored.data.removed;
  useEffect(() => { if (toCard) nav.go(`/r/${id}`, { replace: true }); }, [toCard, id, nav]);

  if (shelf.status === 'error') return <Broken retry={shelf.available.retry} />;
  if (status === 'loading' || shelf.status === 'loading' || toCard) return <Loading />;
  if (gone || !session) return <Drifted />;
  const quizId = session.config?.quizId;
  if (shelf.available.resting.has(quizId)) return <Resting session={session} />;
  const card = shelf.available.byId.get(quizId);
  if (!card) return <TooNew />;
  return <Open key={id} session={session} card={card} shelf={shelf} editing={editing} removed={Boolean(stored?.data.removed)} />;
}

function Open(p: { session: FloatSession; card: QuizCard; shelf: Shelf; editing: boolean; removed: boolean }) {
  const { session, card } = p;
  const q = useQuiz(card.id);
  if (q.status === 'error') return <Broken retry={q.retry} />;
  if (q.status !== 'ready') return <Loading title={card.text} />;
  const steps = stepsOf(q.quiz, session.steps);
  if (!steps) return <TooNew />;
  return <Life {...p} quiz={q.quiz} steps={steps} />;
}

function Life({ session, card, shelf, editing, removed, quiz, steps }: { session: FloatSession; card: QuizCard; shelf: Shelf; editing: boolean; removed: boolean; quiz: Quiz; steps: Step[] }) {
  const { me, partner, other } = usePair();
  const { cursor } = useSession(session.id);
  const all = useSealedAll<FloatAnswer>(session.id);
  const nav = useNav();
  const settle = (): void => { if (editing) nav.go(`/s/${session.id}`, { replace: true }); };
  const phase = cursor?.phase;
  const both = all.allRevealed && all.partner.length === steps.length;
  const [popping, setPopping] = useState(false);
  if (phase === 'reveal' && both && !popping && !removed) setPopping(true);

  // Frozen at the pop: nothing that happens elsewhere may change a card while it is being read out.
  const reading = useMemo((): Reading | null => (both ? buildReading(quiz, session, all.mine, all.partner) : null),
    // Entries never change once both packs are open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [both, quiz, session.id]);

  if (popping && reading && partner) return <Reveal session={session} quiz={quiz} card={card} reading={reading} me={me} other={partner} />;
  if (reading && partner && (phase === 'done' || removed)) return <Settle session={session} quiz={quiz} card={card} reading={reading} removed={removed} members={[me.id, partner.id]} />;
  if (phase === 'answer' || (phase === 'waiting' && editing)) {
    return <Play session={session} steps={steps} title={card.text} entries={all.mine} editing={editing} onSealed={settle} onLeaveSealed={settle} />;
  }
  if (phase === 'waiting' && all.mine.length) {
    return <MySide session={session} quiz={quiz} steps={steps} title={card.text} entries={all.mine} shelf={shelf} onEdit={() => nav.go(`/s/${session.id}/edit`)} />;
  }
  if (phase === 'done' && !reading) return <Drifted />;
  return <Loading title={card.text} />;
}

/** Already watched, or taken off the raft by either of us: make sure it is written and paid, then go where it lives now. */
function Settle(p: { session: FloatSession; quiz: Quiz; card: QuizCard; reading: Reading; removed: boolean; members: [string, string] }) {
  const nav = useNav();
  useFinish({ ...p, due: true, kept: !p.removed });
  const { id } = p.session;
  useEffect(() => {
    if (p.removed) return undefined;
    // The card appears in the list as soon as it is written on this phone.
    const timer = setTimeout(() => nav.go(`/r/${id}`, { replace: true }), 60);
    return () => clearTimeout(timer);
  }, [p.removed, id, nav]);
  return p.removed ? <Drifted /> : <Loading title={p.card.text} />;
}

/** The quiz is not to be shown any more. No reason is ever given (spec 4.9). */
function Resting({ session }: { session: FloatSession }) {
  const home = useHome();
  const { cursor, markWatched } = useSession(session.id);
  const { mine } = useSealedAll(session.id);
  const ports = session.steps.map((_, i) => useSealedStep(session.id, i)); // a session's steps never change
  const [busy, setBusy] = useState(false);
  const leave = (): void => (session.launch ? leaveTo(session.launch.returnTo) : home());
  const next = async (): Promise<void> => {
    setBusy(true);
    try {
      if (cursor?.phase === 'answer') {
        const have = new Set(mine.map((e) => e.step));
        for (const [i, port] of ports.entries()) if (!have.has(i)) await port.seal(null);
      } else if (cursor?.phase === 'reveal') await markWatched();
    } catch (err) {
      console.warn('[party-how-we-float] passing a resting quiz', err); // it stays hidden either way
    }
    leave();
  };
  return (
    <Screen title={TITLE} back={home}>
      <EmptyState icon="🛟" title="This one is resting. On to the next." action={<Button loading={busy} onClick={() => void next()}>Next</Button>} />
    </Screen>
  );
}
