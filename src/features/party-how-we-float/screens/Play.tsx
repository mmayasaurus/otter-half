// Answering, the review list and changing an answer (spec 3.4, 4.9, 5.4). The held answer lives here and nowhere else.
import { useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, ListRow, Menu, toast } from '@/core/ui';
import { PartyError, useModuleSessions, usePartnerState, useSealedAll, useSealedStep } from '@/kits/party-play-kit';
import { SealButton, SessionShell } from '@/kits/party-stage-kit';
import { QuestionView, given, halfFrom } from '../components/QuestionView';
import type { Half, Step } from '../components/QuestionView';
import { usePair, nameOf } from '../hooks/usePair';
import { place } from '../logic/held';
import type { Given, Op } from '../logic/held';
import { copiedAnswers, quizIdOf } from '../logic/open';
import { answerText, listOf } from '../logic/words';
import { MODULE_ID } from '../types';
import type { Entry, FloatAnswer, FloatSession } from '../types';

function rowText(s: Step, a: FloatAnswer | null): string {
  if (!a) return 'Skipped';
  if (s.form === 'ask') return answerText(s.q, a) ?? '';
  const text = (id: string): string => s.quiz.gestures.find((g) => g.id === id)?.text ?? '';
  if (a.k === 'guess') return listOf(a.top.map(text));
  if (a.k !== 'rate') return '';
  const loved = s.quiz.gestures.filter((g) => (a.r[g.id] ?? 0) >= 2).map((g) => g.text);
  return loved.length ? `${loved.slice(0, 3).join(' · ')}${loved.length > 3 ? ' · and more' : ''}` : 'Nothing that quite hits the spot';
}

export function Play(p: {
  session: FloatSession; steps: Step[]; title: string; entries: readonly Entry[];
  /** Opened from "Change an answer": the pack is still sealed until a row is tapped. */
  editing: boolean; onSealed: () => void; onLeaveSealed: () => void;
}) {
  const nav = useNav();
  const { me, partner, other } = usePair();
  const { session, steps } = p;
  const count = steps.length;
  // A session's steps never change, so this is always the same number of hooks in the same order.
  const ports = steps.map((_, i) => useSealedStep<FloatAnswer>(session.id, i));
  const drafted = new Map(p.entries.map((e) => [e.step, e]));
  const firstOpen = steps.findIndex((_, i) => !drafted.has(i));

  const [held, setHeld] = useState<Given | null>(null);
  const [at, setAt] = useState<number | 'review'>(firstOpen < 0 ? 'review' : firstOpen);
  const [half, setHalf] = useState<Half>(() => halfFrom(null));
  const [fromReview, setFromReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const live = usePartnerState(session.id);

  const saidAt = (i: number): Given | undefined => (held?.step === i ? held : drafted.get(i));
  const show = (i: number, review: boolean, said = saidAt(i)): void => { setHalf(halfFrom(said?.answer, said?.note)); setFromReview(review); setAt(i); };
  const home = (): void => nav.go('/', { replace: true });

  const run = async (op: Op): Promise<void> => {
    if (op.do === 'unseal') return ports[op.step]!.unseal();
    return ports[op.step]!.seal(op.answer, op.note ? { note: op.note } : undefined);
  };
  /** One change at a time: a second tap while the draft is being written does nothing. */
  const guarded = async (job: () => Promise<void>): Promise<void> => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try {
      await job();
    } catch (err) {
      const code = err instanceof PartyError ? err.code : '';
      if (code === 'too-late' || code === 'not-ready') { toast('Pop! It was ready already.'); p.onSealed(); }
      else {
        if (code !== 'offline') console.warn('[party-how-we-float] an answer did not stick', err);
        toast(code === 'offline' ? 'That needs a connection. Try again in a moment.' : 'That did not stick. Try once more.', { tone: 'warn' });
      }
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  const give = (next: Given): Promise<void> => guarded(async () => {
    const r = place(count, new Set(drafted.keys()), held, next);
    for (const op of r.ops) await run(op);
    setHeld(r.held);
    if (r.held || fromReview) { setAt('review'); return; }
    const later = next.step + 1 < count ? next.step + 1 : steps.findIndex((_, i) => i !== next.step && !drafted.has(i));
    show(Math.max(0, later), false);
  });

  const copy = (from: Given[]): Promise<void> => guarded(async () => {
    const inDraft = new Set<number>();
    let keep: Given | null = null;
    for (const g of from) {
      const r = place(count, inDraft, keep, g);
      for (const op of r.ops) { await run(op); if (op.do === 'seal') inDraft.add(op.step); }
      keep = r.held;
    }
    setHeld(keep);
    const open = steps.findIndex((_, i) => !inDraft.has(i) && keep?.step !== i);
    if (open < 0) setAt('review'); else show(open, false);
  });

  /** Tapping a row. A sealed pack goes back to being a draft first, with this one answer held. */
  const edit = (i: number): void => {
    if (!p.editing || drafted.size < count) { show(i, true); return; }
    void guarded(async () => {
      const old = drafted.get(i)!;
      await ports[i]!.unseal();
      setHeld({ step: i, answer: old.answer, ...(old.note ? { note: old.note } : {}) });
      show(i, true, old);
    });
  };

  const sealIt = (): Promise<void> => guarded(async () => {
    if (!held) return;
    await run({ do: 'seal', ...held });
    p.onSealed();
  });

  const menu = <Menu label="Quiz options" items={[{ label: 'Leave it for now', icon: LogOut, onSelect: home }]} />;
  const shell = { title: p.title, me, partner: other, menu, ...(session.pace === 'live' && partner ? { partnerState: live.state } : {}) };

  if (at === 'review') {
    const untouched = p.editing && drafted.size === count && !held;
    return (
      <SessionShell {...shell} onExit={untouched ? p.onLeaveSealed : () => show(count - 1, false)}
        footer={untouched ? <Button block size="lg" variant="secondary" onClick={p.onLeaveSealed}>Leave it as it is</Button>
          : <SealButton ready={held !== null && !busy} sealed={false} onSeal={() => void sealIt()} labels={{ notReady: 'One moment' }} />}>
        <div>
          <h2 className="font-display text-[1.375rem] font-semibold leading-tight text-ink">Your side, before it floats off</h2>
          <p className="pt-1 text-[0.9375rem] leading-snug text-ink-2">Tap a row to change it.</p>
        </div>
        <Card padded={false}>
          {steps.map((s, i) => {
            const said = saidAt(i);
            return <ListRow key={s.id} title={s.label} subtitle={`${rowText(s, said?.answer ?? null)}${said?.note ? ` · “${said.note}”` : ''}`} clamp={false} chevron onClick={() => edit(i)} disabled={busy} />;
          })}
        </Card>
      </SessionShell>
    );
  }

  const step = steps[at]!;
  const now = given(step, half);
  const back = fromReview ? () => setAt('review') : at > 0 ? () => show(at - 1, false) : home;
  return (
    <SessionShell {...shell} step={at} steps={count} onExit={back}
      footer={(
        <div className="flex gap-3">
          <Button variant="ghost" size="lg" className="flex-1" disabled={busy} onClick={() => void give({ step: at, answer: null })}>Skip</Button>
          <Button size="lg" className="flex-[2]" disabled={!now.answer || busy} onClick={() => void give({ step: at, ...now })}>Next</Button>
        </div>
      )}>
      <QuestionView key={step.id} step={step} half={half} onChange={(h) => { setHalf(h); live.touch(); }} me={me} partnerName={nameOf(other)}
        above={at === 0 && !drafted.size && !held && !p.editing ? <CopyMine session={session} busy={busy} onCopy={(from) => void copy(from)} /> : null} />
    </SessionShell>
  );
}

/** Both of us sealed the same quiz while apart: offer my answers from my own session (spec 2.6). */
function CopyMine(p: { session: FloatSession; busy: boolean; onCopy: (from: Given[]) => void }) {
  const { mineWaiting } = useModuleSessions(MODULE_ID);
  const twin = mineWaiting.find((s) => s.id !== p.session.id && quizIdOf(s) === quizIdOf(p.session));
  const { mine } = useSealedAll<FloatAnswer>(twin?.id ?? '');
  const from = twin ? copiedAnswers({ steps: twin.steps as string[], entries: mine }, p.session.steps) : [];
  if (!from.length) return null;
  return <Button variant="secondary" block disabled={p.busy} onClick={() => p.onCopy(from)}>Use the answers I already sealed</Button>;
}
