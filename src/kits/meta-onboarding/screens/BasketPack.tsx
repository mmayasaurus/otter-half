// S7 /welcome/basket for the packer: three cards in a wicker frame. A draft is kept as you type; tucking in is a
// separate, deliberate tap. Once the basket was opened everything is read-only.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Gift, MessageCircleQuestion, StickyNote } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Badge, Button, TextArea, TextField, confirmDialog, toast } from '@/core/ui';
import { BasketArt, GiftArt } from '../art/things';
import { useBasket } from '../basket';
import { GIFTS, giftById } from '../content/gifts';
import { NOTE_PLACEHOLDERS, questionById } from '../content/questions';
import { LIMIT } from '../docs';
import { useBasketDocs, useBusy, useJourneyDoc, useRaft } from '../hooks';
import { lateDrafts, offeredQuestions } from '../logic/basket';
import { pairStateOf } from '../logic/pairing';
import { clipTo, hash } from '../logic/text';
import { handOver, isOffline, saveDraft, untuck } from '../ops/basket';
import { useEnv } from '../ports';
import { t } from '../strings';
import type { BasketKind, ItemState } from '../types';
import { Frame } from './parts';

/** Saves a little after the last key, and at once when the field goes away. */
export function useDraftSaver(kind: BasketKind): (value: unknown, now?: boolean) => void {
  const env = useEnv();
  const [box] = useState<{ timer?: ReturnType<typeof setTimeout>; value?: unknown; dirty: boolean }>(() => ({ dirty: false }));
  const flush = () => {
    clearTimeout(box.timer);
    if (!box.dirty) return;
    box.dirty = false;
    void saveDraft(env, kind, box.value).catch((error: unknown) => console.warn('[meta-onboarding] draft:', error));
  };
  useEffect(() => flush, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (value, now) => {
    box.value = value;
    box.dirty = true;
    clearTimeout(box.timer);
    if (now) flush();
    else box.timer = setTimeout(flush, 400);
  };
}

function Compartment({ icon, title, state, opened, view, edit, kind, value, canTuck, canGive }: {
  icon: ReactNode; title: string; state?: ItemState; opened: boolean; view: ReactNode; edit: ReactNode; kind: BasketKind; value: unknown; canTuck: boolean;
  /** Kept back when my person came aboard, and still welcome over there. */
  canGive: boolean;
}): ReactElement {
  const env = useEnv();
  const { tuck } = useBasket();
  const { busy, run } = useBusy();
  const reduced = useReducedMotion();
  const [changing, setChanging] = useState(false);
  const tucked = state === 'tucked';
  const say = (key: Parameters<typeof t>[0]): void => { toast(t(key), { key: 'basket' }); };
  const guarded = (job: () => Promise<void>) => run(() => job().catch((error: unknown) => {
    if (!isOffline(error)) throw error;
    say('basket.offline');
  }));
  const onTuck = () => guarded(async () => {
    await saveDraft(env, kind, value);
    const res = await tuck(kind);
    if (!res.ok) return say(res.reason === 'opened' ? 'basket.opened' : 'basket.answer.pick');
    sfx.play('place');
    haptics.light();
  });
  const onSave = () => guarded(async () => {
    if (await saveDraft(env, kind, value)) {
      setChanging(false);
      sfx.play('place');
    } else say('basket.opened');
  });
  const onGive = () => guarded(async () => {
    if ((await handOver(env, kind)) === 0) return;
    sfx.play('place');
    haptics.light();
    say('confirm.late.done');
  });
  const onDrop = () => guarded(async () => {
    if (!(await confirmDialog({ title: t('basket.drop.title'), body: t('basket.drop.body'), confirmLabel: t('basket.btn.drop'), cancelLabel: t('invite.new.btn.no') }))) return;
    await saveDraft(env, kind, null);
    say('basket.dropped');
  });
  const onOut = () => guarded(async () => say((await untuck(env, kind)) ? 'basket.untucked' : 'basket.opened'));

  return (
    <section className="rounded-card bg-surface p-4 shadow-card" data-basket={kind}>
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg text-ink">{icon}{title}</h2>
        {tucked && <motion.span initial={reduced ? { opacity: 0 } : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><Badge tone="good">{t('basket.tucked')}</Badge></motion.span>}
      </div>
      <div className="mt-3">{opened || (tucked && !changing) ? view : edit}</div>
      {opened && state === 'draft' && (
        <div className="mt-3 flex flex-wrap gap-2">
          {canGive && <Button size="sm" variant="secondary" loading={busy} onClick={() => void onGive()}>{t('basket.btn.give')}</Button>}
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void onDrop()}>{t('basket.btn.drop')}</Button>
        </div>
      )}
      {!opened && (
        <div className="mt-3 flex flex-wrap gap-2">
          {!tucked && <Button size="sm" variant="secondary" disabled={!canTuck} loading={busy} onClick={() => void onTuck()}>{t('basket.btn.tuck')}</Button>}
          {tucked && changing && <Button size="sm" variant="secondary" disabled={!canTuck} loading={busy} onClick={() => void onSave()}>{t('basket.btn.save')}</Button>}
          {tucked && !changing && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setChanging(true)}>{t('basket.btn.change')}</Button>
              <Button size="sm" variant="ghost" loading={busy} onClick={() => void onOut()}>{t('basket.btn.out')}</Button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export function BasketPack(): ReactElement {
  const env = useEnv();
  const raft = useRaft();
  const { basket, canPack } = useBasket();
  const opened = basket.openedAt !== undefined || !canPack;
  const [note, setNote] = useState(basket.note?.text ?? '');
  const [gift, setGift] = useState(basket.gift?.giftId ?? '');
  const [tag, setTag] = useState(basket.gift?.tag ?? '');
  const [questionId, setQuestionId] = useState(basket.answer?.questionId ?? '');
  const [answer, setAnswer] = useState(basket.answer?.text ?? '');
  const noteSaver = useDraftSaver('note');
  const giftSaver = useDraftSaver('gift');
  const answerSaver = useDraftSaver('answer');
  // Something already tucked in is only changed by its own button, never while typing.
  const keep = (state: ItemState | undefined, save: () => void) => { if (state !== 'tucked') save(); };
  const seed = hash(raft?.id ?? '');
  const question = questionById(questionId);
  const chosenGift = giftById(basket.gift?.giftId);
  const { journey } = useJourneyDoc();
  const { firstq } = useBasketDocs(raft?.me);
  const paired = pairStateOf(raft) === 'paired';
  const late = paired ? lateDrafts(basket, { answered: firstq.some((d) => d.memberId === raft?.me), chosenId: journey?.firstQuestionId }) : [];
  const kept = opened && [basket.note, basket.gift, basket.answer].some((item) => item?.state === 'draft');

  return (
    <Frame title={t('basket.title')} back={() => env.nav.go('/welcome/invite')}>
      <div className="mx-auto flex max-w-[26rem] flex-col gap-4 pb-safe-4">
        <div className="flex items-center gap-4">
          <BasketArt open={basket.tuckedCount > 0} size={104} />
          <div>
            <p className="text-ink-2">{t(kept ? 'basket.kept' : basket.openedAt !== undefined ? 'basket.opened' : opened ? 'basket.aboard' : 'basket.lead')}</p>
            {!opened && <p className="mt-1 font-bold text-ink" aria-live="polite">{t('invite.basket.count', { n: basket.tuckedCount })}</p>}
          </div>
        </div>
        {(!opened || basket.answer) && (
          <Compartment
            canGive={late.includes('answer')} kind="answer" icon={<MessageCircleQuestion size={20} aria-hidden="true" />} title={t('basket.answer')} state={basket.answer?.state} opened={opened}
            value={{ questionId, text: answer }} canTuck={Boolean(question) && answer.trim() !== ''}
            view={<Words head={questionById(basket.answer?.questionId)?.text}>{basket.answer?.text}</Words>}
            edit={question ? (
              <div className="flex flex-col gap-2">
                <TextArea
                  label={question.text} hint={t('basket.answer.help')} value={answer} minRows={2} showCount maxLength={LIMIT.answer}
                  onChange={(v) => { const text = clipTo(v, LIMIT.answer); setAnswer(text); keep(basket.answer?.state, () => answerSaver({ questionId, text })); }}
                />
                <Button size="sm" variant="ghost" className="self-start" onClick={() => setQuestionId('')}>{t('basket.answer.other')}</Button>
              </div>
            ) : (
              <div className="flex flex-col items-start gap-2">
                <p className="text-ink-2">{t('basket.answer.pick')}</p>
                {offeredQuestions(raft?.id ?? '').map((q) => <QuestionPick key={q.id} text={q.text} onPick={() => setQuestionId(q.id)} />)}
              </div>
            )}
          />
        )}
        {(!opened || basket.note) && (
          <Compartment
            canGive={late.includes('note')} kind="note" icon={<StickyNote size={20} aria-hidden="true" />} title={t('basket.note')} state={basket.note?.state} opened={opened} value={note} canTuck={note.trim() !== ''}
            view={<Words>{basket.note?.text}</Words>}
            edit={(
              <TextArea
                label={t('basket.note.field')} hideLabel placeholder={NOTE_PLACEHOLDERS[seed % NOTE_PLACEHOLDERS.length]} value={note} minRows={3} showCount maxLength={LIMIT.note}
                onChange={(v) => { const text = clipTo(v, LIMIT.note); setNote(text); keep(basket.note?.state, () => noteSaver(text)); }}
              />
            )}
          />
        )}
        {(!opened || basket.gift) && (
          <Compartment
            canGive={late.includes('gift')} kind="gift" icon={<Gift size={20} aria-hidden="true" />} title={t('basket.gift')} state={basket.gift?.state} opened={opened} value={{ giftId: gift, tag }} canTuck={Boolean(giftById(gift))}
            view={chosenGift && (
              <div className="flex items-center gap-4"><GiftArt id={chosenGift.id} size={64} /><div><p className="font-bold text-ink">{chosenGift.name}</p>{basket.gift?.tag && <p className="text-ink-2">{basket.gift.tag}</p>}</div></div>
            )}
            edit={(
              <div className="flex flex-col gap-3">
                <div role="radiogroup" aria-label={t('basket.gift')} className="grid grid-cols-3 gap-2">
                  {GIFTS.map((g) => (
                    <button
                      key={g.id} type="button" role="radio" aria-checked={gift === g.id}
                      onClick={() => { sfx.play('pop'); setGift(g.id); keep(basket.gift?.state, () => giftSaver({ giftId: g.id, tag }, true)); }}
                      className={`flex min-h-[104px] flex-col items-center justify-center gap-1 rounded-control border-[3px] bg-surface-2 p-1.5 text-center text-sm font-bold leading-tight text-ink active:scale-95 ${gift === g.id ? 'border-primary' : 'border-transparent'}`}
                    >
                      <GiftArt id={g.id} />{g.name}
                    </button>
                  ))}
                </div>
                {giftById(gift) && <p className="text-ink-2">{giftById(gift)?.line}</p>}
                {giftById(gift) && (
                  <TextField
                    label={t('basket.gift.tag')} hint={t('basket.gift.tag.hint')} optional value={tag} maxLength={LIMIT.tag}
                    onChange={(v) => { const text = clipTo(v, LIMIT.tag); setTag(text); keep(basket.gift?.state, () => giftSaver({ giftId: gift, tag: text })); }}
                  />
                )}
              </div>
            )}
          />
        )}
        {!opened && <p className="pb-4 text-center text-[0.95rem] text-ink-2">{t('basket.foot')}</p>}
      </div>
    </Frame>
  );
}

export function Words({ head, children }: { head?: string; children: ReactNode }): ReactElement {
  return (
    <div>
      {head && <p className="mb-1 text-[0.95rem] font-bold text-ink-2">{head}</p>}
      <p className="whitespace-pre-wrap break-words text-ink">{children}</p>
    </div>
  );
}
export function QuestionPick({ text, onPick }: { text: string; onPick(): void }): ReactElement {
  return (
    <button type="button" onClick={onPick} className="min-h-[52px] w-full rounded-control bg-surface-2 px-4 py-2.5 text-left font-bold leading-snug text-ink active:scale-[0.985]">{text}</button>
  );
}
