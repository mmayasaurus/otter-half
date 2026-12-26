// The first question together: pick one of three (or take the one that is there), answer, and both open at once.
// Used by the arrival beats and standalone at /welcome/first-question.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { semitones, sfx, useReducedMotion } from '@/core/fx';
import { Button, Card, Spinner, TextArea } from '@/core/ui';
import { ClamArt } from '../art/things';
import { useFirstQuestion } from '../basket';
import { ConceptLine } from '../concepts';
import { questionById } from '../content/questions';
import { LIMIT } from '../docs';
import { useBasketDocs, useBusy, useCrew, useJourneyDoc } from '../hooks';
import { clipTo } from '../logic/text';
import { isOffline } from '../ops/basket';
import { useEnv } from '../ports';
import { t } from '../strings';
import type { RewardReceipt } from '../types';
import { QuestionPick, useDraftSaver } from './BasketPack';
import { Frame } from './parts';

function Clam({ name, color, text, waiting }: { name: string; color: string; text?: string; waiting: string }): ReactElement {
  const reduced = useReducedMotion();
  const open = text !== undefined;
  return (
    <div className="flex min-w-0 gap-3 rounded-card bg-surface p-4 shadow-card">
      <ClamArt color={color} open={open} size={60} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-ink-2">{name}</p>
        {open ? (
          <motion.p className="mt-1 whitespace-pre-wrap break-words text-[1.06rem] leading-snug text-ink" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 0.35 }}>{text}</motion.p>
        ) : <p className="mt-1 text-ink-2">{waiting}</p>}
      </div>
    </div>
  );
}

/** Two clams that open together with two clicks a third apart. */
export function Answers(): ReactElement | null {
  const crew = useCrew();
  const { question, mine, theirs, theirsWaiting } = useFirstQuestion();
  const both = mine !== undefined && theirs !== undefined;
  const was = useRef(both);
  useEffect(() => {
    if (both && !was.current) [0, 4].forEach((n, i) => sfx.play('flip', { pitch: semitones(n), delay: i * 0.12 }));
    was.current = both;
  }, [both]);
  if (!crew || !question) return null;
  return (
    <div className="flex flex-col gap-3" data-both={both}>
      <h2 className="text-center text-xl leading-snug text-ink">{question.text}</h2>
      <Clam name={crew.me.name} color={crew.me.color} text={mine} waiting="" />
      {crew.partner && <Clam name={crew.partner.name} color={crew.partner.color} text={theirs} waiting={theirsWaiting ? t('first.waiting', { name: crew.partner.name }) : t('first.tucked')} />}
      {both && <p className="text-center font-bold text-ink-2" role="status">{t('first.open')}</p>}
    </div>
  );
}

export function FirstQuestionBeat({ onAnswered }: { onAnswered?(): void }): ReactElement {
  const env = useEnv();
  const crew = useCrew();
  const { question, offered, mine, theirsWaiting, choose, answer } = useFirstQuestion();
  const { docs } = useBasketDocs(crew?.raft.me);
  const draft = docs.answerDraft;
  const [picked, setPicked] = useState<string | null>(null);
  const [text, setText] = useState('');
  const keep = useDraftSaver('answer');
  // Words I left here (or in the basket) are back in the field, unless they answer another question.
  const [restored, setRestored] = useState(false);
  if (!restored && draft?.text && !text && mine === undefined && (!question || question.id === draft.questionId)) {
    setRestored(true);
    setPicked(draft.questionId);
    setText(draft.text);
  }
  const [note, setNote] = useState('');
  const [receipt, setReceipt] = useState<RewardReceipt | null>(null);
  const { busy, failed, run } = useBusy();
  const shown = question ?? questionById(picked ?? undefined);
  const name = crew?.partner?.name ?? t('friend');

  // Their pick arrived while I was still writing for another one: the words stay, the prompt changes.
  const raced = question !== null && picked !== null && picked !== question.id && mine === undefined;
  if (raced) {
    setPicked(question.id);
    setNote(crew?.partner ? t('first.race', { name }) : t('first.race.solo'));
  }
  if (mine !== undefined) {
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="w-full"><Answers /></div>
        <env.parts.Chips receipt={receipt} />
        {receipt && receipt.shells > 0 && <ConceptLine concept="shells" />}
      </div>
    );
  }
  if (!shown) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-center text-ink-2">{t('first.choose')}</p>
        {offered.map((q) => (
          <QuestionPick
            key={q.id} text={q.text}
            onPick={() => {
              sfx.play('pop');
              setPicked(q.id);
              if (text) keep({ questionId: q.id, text });
            }}
          />
        ))}
      </div>
    );
  }
  const write = (v: string) => {
    const next = clipTo(v, LIMIT.answer);
    setRestored(true);
    setText(next);
    keep({ questionId: shown.id, text: next });
  };
  const send = () => run(async () => {
    setNote('');
    keep({ questionId: shown.id, text }, true); // nothing of the draft is left to save once the answer is in
    if (!question) {
      try {
        // First pick wins on the server; if theirs got there first the prompt changes and nothing is sent.
        if ((await choose(shown.id)).id !== shown.id) return;
      } catch (error) {
        if (!isOffline(error)) throw error;
        setNote(t('first.offline'));
        return;
      }
    }
    setReceipt(await answer(text));
    sfx.play('place');
    onAnswered?.();
  });
  return (
    <div className="flex flex-col gap-4">
      {theirsWaiting && <p className="rounded-card bg-primary-soft p-3 text-center text-ink">{t('first.waiting', { name })}</p>}
      <TextArea label={shown.text} value={text} minRows={3} showCount maxLength={LIMIT.answer} onChange={write} />
      {!question && <Button size="sm" variant="ghost" className="self-start" onClick={() => setPicked(null)}>{t('basket.answer.other')}</Button>}
      <p aria-live="polite" className="text-[0.95rem] text-ink-2 empty:hidden">{note || (failed ? t('error.retry') : '')}</p>
      <Button size="lg" block loading={busy} disabled={text.trim() === ''} onClick={() => void send()}>{t('first.btn')}</Button>
    </div>
  );
}

/** S14: for whoever still has to answer, and afterwards the place where both answers live. */
export function FirstQuestion(): ReactElement {
  const env = useEnv();
  const crew = useCrew();
  const { loading } = useBasketDocs(crew?.raft.firstAboard);
  const { loading: reading } = useJourneyDoc();
  return (
    <Frame title={t('first.title')} back={() => env.nav.go('/')}>
      <div className="mx-auto max-w-[26rem] pb-safe-4 pt-2">
        {!crew || loading || reading ? <div className="grid place-items-center py-16"><Spinner /></div> : crew.partner ? <FirstQuestionBeat /> : (
          <Card>
            <p className="text-ink">{t('first.solo')}</p>
            <Button className="mt-4" onClick={() => env.nav.go('/welcome/basket')}>{t('invite.basket')}</Button>
          </Card>
        )}
      </div>
    </Frame>
  );
}
