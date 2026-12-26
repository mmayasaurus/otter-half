// My side of the raft after sealing: my own spots and words, and something else to do. Nothing here is about my partner.
import { Pencil, Undo2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Card, Menu, PartnerGate, confirmDialog, toast } from '@/core/ui';
import { PartyError, useSealedStep, useSession } from '@/kits/party-play-kit';
import { SealedBubble, SessionShell, WaitingPanel } from '@/kits/party-stage-kit';
import type { WaitingPanelProps } from '@/kits/party-stage-kit';
import { useReducedMotion } from '@/core/fx';
import '../components/float.css';
import { LinePair } from '../components/LinePair';
import { Said } from '../components/Said';
import type { Step } from '../components/QuestionView';
import { usePair } from '../hooks/usePair';
import type { Shelf } from '../hooks/useShelf';
import { MAX_SHOWN, topSet } from '../logic/fuzzies';
import { UNPLACED, spotOf } from '../logic/score';
import { listOf } from '../logic/words';
import type { Entry, FloatAnswer, FloatSession, Quiz } from '../types';

export function useMoreToDo(shelf: Shelf): WaitingPanelProps['actions'] {
  const nav = useNav();
  const last = shelf.readings[0];
  return [
    ...(shelf.canBank ? [{ label: 'Pick another quiz', onPress: () => nav.go('/', { replace: true }) }] : []),
    ...(last ? [{ label: 'Look back at a card', onPress: () => nav.go(shelf.readings.length > 1 ? '/history' : `/r/${last.id}`) }] : []),
    { label: 'Back to the Sandbar', onPress: () => nav.open('party-sandbar') },
    ...(shelf.canBank || last ? [] : [{ label: 'Back to the shelf', onPress: () => nav.go('/', { replace: true }) }]),
  ];
}

/** Takes a sealed quiz back after a question; true when it is gone. */
export function usePutBack(id: string): () => Promise<boolean> {
  const { withdraw } = useSession(id);
  return async () => {
    if (!(await confirmDialog({ title: 'Put this quiz back?', body: 'Your answers go with it. You can start it again any time.', confirmLabel: 'Put it back' }))) return false;
    try {
      await withdraw();
      return true;
    } catch (err) {
      const code = err instanceof PartyError ? err.code : '';
      if (code === 'missing') return true;
      toast(code === 'too-late' ? 'Pop! It was ready already.' : 'That needs a connection. Try again in a moment.', code === 'too-late' ? undefined : { tone: 'warn' });
      return false;
    }
  };
}

export function MySide(p: { session: FloatSession; quiz: Quiz; steps: Step[]; title: string; entries: readonly Entry[]; shelf: Shelf; onEdit: () => void }) {
  const nav = useNav();
  const reduced = useReducedMotion();
  const { me, partner, other } = usePair();
  const { online } = useConnection();
  const { delivery } = useSealedStep<FloatAnswer>(p.session.id, 0);
  const putBack = usePutBack(p.session.id);
  const actions = useMoreToDo(p.shelf);
  const { quiz } = p;
  const home = (): void => nav.go('/', { replace: true });
  const answers = new Map(p.entries.map((e) => [p.session.steps[e.step]!, e]));
  const mine = p.session.createdBy === me.id;

  return (
    <SessionShell title={p.title} me={me} partner={other} onExit={home}
      menu={<Menu label="Quiz options" items={[
        { label: 'Change an answer', icon: Pencil, onSelect: p.onEdit, disabled: !online, hint: online ? undefined : 'When you are back online' },
        mine && { label: 'Put it back', icon: Undo2, onSelect: () => void putBack().then((gone) => { if (gone) home(); }), disabled: !online },
      ]} />}>
      <div className="flex flex-col items-center gap-2 pt-1 text-center">
        <span className={reduced ? 'psk-fade' : 'hwf-rise'}><SealedBubble state="mine" size="md" /></span>
        <h2 className="font-display text-[1.5rem] font-semibold leading-tight text-ink">Your side of the raft</h2>
        <p className="text-[0.9375rem] leading-snug text-ink-2">Just for you. This stays on your phone's side until the bubble pops.</p>
        {delivery === 'queued' ? <p role="status" className="text-[0.9375rem] font-bold leading-snug text-ink">It'll pop the moment you're back online.</p> : null}
      </div>

      {quiz.kind === 'lines' ? quiz.lines.map((line) => {
        const spot = spotOf(quiz.questions, line.id, (id) => answers.get(id)?.answer);
        return (
          <Card key={line.id}>
            <LinePair line={line} markers={spot === null ? [] : [{ who: me, spot }]} />
            <p className="pt-1 text-[0.9375rem] leading-snug text-ink-2">{spot === null ? UNPLACED : "Here's where you floated on this one."}</p>
          </Card>
        );
      }) : <MyWarmers quiz={quiz} entry={answers.get(p.session.steps[0]!)} />}

      <WhatISaid steps={p.steps} answers={answers} />
      <WaitingPanel headline="Sealed and floating." actions={actions} />
      {partner ? null : <PartnerGate>{null}</PartnerGate>}
    </SessionShell>
  );
}

function MyWarmers({ quiz, entry }: { quiz: Extract<Quiz, { kind: 'fuzzies' }>; entry: Entry | undefined }) {
  const a = entry?.answer;
  const top = a?.k === 'rate' ? topSet(quiz.gestures, a.r) : [];
  const own = a?.k === 'rate' ? a.own : undefined;
  return (
    <Card>
      <h3 className="font-display text-[1.125rem] font-semibold text-ink">What melts you</h3>
      {top.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0 pt-2 text-[1rem] font-bold leading-snug text-ink">
          {top.slice(0, MAX_SHOWN).map((id) => <li key={id}>{quiz.gestures.find((g) => g.id === id)!.text}</li>)}
          {top.length > MAX_SHOWN ? <li className="font-semibold text-ink-2">{top.length === quiz.gestures.length ? 'Honestly? All ten.' : 'and a few more'}</li> : null}
        </ul>
      ) : <p className="pt-1 text-[0.9375rem] leading-snug text-ink-2">Nothing here quite hit the spot, and that's fine.</p>}
      {own ? <p className="pt-2 text-[0.9375rem] leading-snug text-ink">And in your words: “{own}”</p> : null}
    </Card>
  );
}

function WhatISaid({ steps, answers }: { steps: Step[]; answers: ReadonlyMap<string, Entry> }) {
  const asked = steps.flatMap((s) => (s.form === 'ask' ? [{ s, e: answers.get(s.id) }] : []));
  const guess = steps.flatMap((s) => {
    const a = answers.get(s.id)?.answer;
    return s.form === 'guess' && a?.k === 'guess' ? [listOf(a.top.map((id) => s.quiz.gestures.find((g) => g.id === id)?.text ?? ''))] : [];
  })[0];
  if (!asked.length && !guess) return null;
  return (
    <details className="rounded-card border-2 border-line bg-surface">
      <summary className="min-h-12 cursor-pointer px-4 py-3 text-[1rem] font-bold text-ink">What I said</summary>
      {guess ? <p className="px-4 pb-4 text-[0.9375rem] leading-snug text-ink">You guessed: {guess}</p> : (
        <dl className="m-0 flex flex-col gap-4 px-4 pb-4">
          {asked.map(({ s, e }) => (
            <div key={s.id}>
              <dt className="pb-1 text-[0.875rem] font-bold leading-snug text-ink-2">{s.label}</dt>
              <dd className="m-0 text-ink">{e?.answer ? <Said q={s.q} a={e.answer} note={e.note} small /> : <p className="text-[0.9375rem] text-ink-2">Skipped</p>}</dd>
            </div>
          ))}
        </dl>
      )}
    </details>
  );
}
