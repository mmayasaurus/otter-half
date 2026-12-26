// Writing a note (spec 3.2): one page, a live look at what the squid will do, and a private draft that saves itself.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Eraser, Feather } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { newId } from '@/core/sdk';
import { notify } from '@/core/services';
import {
  Badge, Button, Card, EmptyState, Menu, PartnerGate, Screen, Section, SegmentedControl, Skeleton, Stepper, Switch, TextArea, TextField, confirmDialog,
  cx, toast,
} from '@/core/ui';
import { DuoError } from '@/kits/word-duo-kit';
import { hashSeed } from '@/kits/word-kit';
import { forgeRng } from '@/kits/word-puzzle-kit';
import { cipherWords, tideWords } from '../cells';
import { CIPHER_FORECASTS, FORECASTS, PROMPTS, REFUSALS, SEAL_NAME, t } from '../copy';
import { forecast } from '../forecast';
import { InkNote } from '../parts/InkNote';
import { OfflineChip, PaperText } from '../parts/common';
import { Squid } from '../parts/Squid';
import { HINT_MAX, MODULE_ID, TITLE_MAX, autoSeal, letterCount, refusal, starterRange, textNotices, tidyText } from '../rules';
import { buildCipher, buildTide } from '../seal';
import type { InkMail, InkPubBase, SealKind } from '../types';
import { draftId, useDraft } from '../useDraft';
import { report } from '../useNote';
import type { Shore } from '../useNote';

const PREVIEW_AFTER_MS = 250;
const PROMPT_EVERY_MS = 6_000;
const SEND_MS = 900;
const SEALS: readonly SealKind[] = ['tide', 'cipher'];

function useDebounced<T>(value: T, ms: number): T {
  const [late, setLate] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setLate(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return late;
}

function usePrompt(running: boolean): string {
  const [at, setAt] = useState(() => Math.floor(Math.random() * PROMPTS.length));
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setAt((n) => (n + 1) % PROMPTS.length), PROMPT_EVERY_MS);
    return () => clearInterval(timer);
  }, [running]);
  return PROMPTS[at];
}

function Preview({ text, seal, start }: { text: string; seal: SealKind; start: number }) {
  const words = useMemo(() => {
    if (seal === 'tide') {
      const { pub } = buildTide(text, start, 'preview');
      return tideWords(pub.sealed, pub.caps, new Set(pub.shown));
    }
    // A sample: the real swap is made on sending, from a seed nobody keeps.
    const { pub } = buildCipher(text, starterRange(text, 'cipher').min + start, forgeRng(hashSeed(MODULE_ID, 'preview')));
    return cipherWords(pub.puzzle.cipherText, pub.puzzle.starters);
  }, [text, seal, start]);
  return (
    <Card padded={false} className="overflow-hidden">
      <div className="sq-paper max-h-64 overflow-y-auto px-4 py-4"><InkNote words={words} layout={seal} label={t('look')} calm /></div>
    </Card>
  );
}

/** Ink takes the paper, the paper rolls away. A tap is enough to skip it. */
function InkedAway({ onDone }: { onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current(), SEND_MS);
    return () => clearTimeout(timer);
  }, []);
  return createPortal(
    <button type="button" aria-label={t('sent')} onClick={() => done.current()} className="oh-night fixed inset-0 z-50 overflow-hidden">
      <span className="sq-flood absolute -inset-x-full -bottom-1/4 h-[160vh] rounded-[50%] bg-bg" />
      <span className="sq-roll absolute inset-0 grid place-items-center"><Squid mood="pleased" size={140} /></span>
    </button>,
    document.body,
  );
}

export function WriteScreen({ shore, replyTo }: { shore: Shore; replyTo?: InkMail }) {
  const nav = useNav();
  const still = useReducedMotion();
  const { me, partner } = shore;
  const id = draftId(me.id, replyTo?.id);
  const { draft, loading, change, discard } = useDraft(id);
  const [extras, setExtras] = useState<boolean | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const asksSwap = nav.query.get('swap') === '1';
  const [swapTouched, setSwapTouched] = useState(false);
  const prompt = usePrompt(draft.text === '' && !still);

  const text = useMemo(() => tidyText(draft.text), [draft.text]);
  const later = useDebounced(text, PREVIEW_AFTER_MS);
  const seal: SealKind = replyTo ? replyTo.pub.seal : draft.seal ?? autoSeal(text);
  const other: SealKind = seal === 'tide' ? 'cipher' : 'tide';
  const why = refusal(text, seal);
  const otherFits = refusal(text, other) === null;
  const range = starterRange(text, seal);
  const extra = Math.min(draft.start ?? 0, range.max - range.min);
  const swap = !replyTo && (draft.swap ?? (asksSwap && !swapTouched));
  const notices = textNotices(text);
  const letters = letterCount(text);
  const level = why === null ? forecast(text, seal, range.min + extra) : null;
  const showExtras = extras ?? Boolean(draft.title || draft.hint || swap);
  const p = partner?.name ?? 'your partner';

  const send = async () => {
    if (why !== null || !partner || sentId) return;
    setProblem(null);
    const hint = draft.hint?.trim();
    const title = draft.title?.trim();
    const more: Pick<InkPubBase, 'hint' | 'swap'> = {
      ...(hint ? { hint } : {}),
      ...(replyTo?.pub.swap ? { swap: { id: replyTo.pub.swap.id, first: false } } : swap ? { swap: { id: newId(), first: true } } : {}),
    };
    const made = seal === 'tide' ? buildTide(text, extra, newId(), more) : buildCipher(text, range.min + extra, forgeRng(hashSeed(MODULE_ID, newId())), more);
    try {
      const mailId = await shore.mail.send({
        kind: seal, pub: made.pub, secret: made.secret, revealOn: 'solved', ...(title ? { title } : {}),
        notify: false,
      });
      // Under the kit's own key, which it clears on opening. Sent from here because only now is there a note to link to.
      notify.partner({
        feature: MODULE_ID, kind: 'gift', key: `${MODULE_ID}:mail:${mailId}:${partner.id}`, title: t('mailNotice'),
        body: title || t('mailNoticeBody', { me: me.name }), link: link(MODULE_ID, `/note/${mailId}`),
      }).catch(report('notice not sent'));
      discard();
      sfx.play('whoosh');
      sfx.play('splash', { delay: 0.3 });
      haptics.medium();
      if (still) leave(mailId);
      else setSentId(mailId);
    } catch (error) {
      const full = error instanceof DuoError && error.code === 'limit';
      if (!full) report('note not sent')(error);
      setProblem(full ? t('limit', { p }) : t('sendFailed'));
    }
  };
  const leave = (mailId: string) => {
    toast(t('sent'), { icon: '🦑' });
    nav.go(`/note/${mailId}`, { replace: true });
  };
  const clear = async () => {
    if (await confirmDialog({ title: t('clearAsk'), body: t('clearBody'), confirmLabel: t('clear') })) discard();
  };

  if (loading) return <Screen title={t('writeTitle')}><Skeleton lines={6} /></Screen>;

  const notes: string[] = [
    ...(notices.visible ? [t('noticeVisible')] : []), ...(notices.accents ? [t('noticeAccents')] : []), ...(notices.foreign ? [t('noticeForeign')] : []),
  ];
  const outgrown = why !== null && letters > 0 && otherFits && !replyTo;
  let sealNote: ReactNode = seal === 'tide' ? t('tideHint') : t('cipherHint');
  if (replyTo) sealNote = `${t('replyWhy')} ${String(sealNote)}`;
  const reason = !replyTo && letters > 0 && !otherFits && why === null ? REFUSALS[refusal(text, other) ?? 'no-letters'] : null;

  const footer = partner ? (
    <div className="flex flex-col gap-2">
      {problem && <p role="alert" className="text-center text-sm font-bold text-ink">{problem}</p>}
      <Button block size="lg" icon={Feather} disabled={why !== null || sentId !== null} onClick={() => void send()}>{t('send')}</Button>
    </div>
  ) : <PartnerGate compact title={t('gateTitle')} body={t('gateBody')} />;

  return (
    <Screen
      title={replyTo ? t('replyTitle', { p }) : t('writeTitle')} footer={footer}
      actions={<><OfflineChip /><Menu label={t('menu')} items={[{ label: t('clear'), icon: Eraser, disabled: draft.text === '' && !draft.title && !draft.hint, onSelect: () => void clear() }]} /></>}
    >
      {sentId && <InkedAway onDone={() => leave(sentId)} />}
      <TextArea
        label={t('paper')} value={draft.text} onChange={(v) => change({ text: v })} placeholder={prompt} minRows={3} maxRows={8} autoFocus
        hint={<span className="flex flex-wrap justify-between gap-x-3"><span className="min-w-0">{notes.join(' ')}</span><span className="nums font-bold">{letters === 1 ? '1 letter' : t('letters', { n: letters })}</span></span>}
      />
      <Section title={t('sealLabel')}>
        <SegmentedControl
          label={t('sealLabel')} value={seal} onChange={(s) => change({ seal: s, start: 0 })}
          options={SEALS.map((s) => ({ value: s, label: SEAL_NAME[s], disabled: replyTo ? s !== seal : s !== seal && letters > 0 && refusal(text, s) !== null }))}
        />
        <p className="mt-2 text-sm text-ink-2">{sealNote}{reason && ` ${SEAL_NAME[other]}: ${reason}`}</p>
        {outgrown && (
          <Card tone="warn" variant="flat" padded="sm" className="mt-3 flex flex-wrap items-center gap-2">
            <p role="status" className="min-w-40 flex-1 text-sm text-ink">{t(seal === 'tide' ? 'outgrownTide' : 'outgrownCipher')}</p>
            <Button size="sm" variant="secondary" onClick={() => change({ seal: other, start: 0 })}>{t(other === 'tide' ? 'switchTide' : 'switchCipher')}</Button>
          </Card>
        )}
      </Section>
      <Section title={t('look')} description={why === null && seal === 'cipher' ? t('lookCipher') : undefined}>
        {why !== null || refusal(later, seal) !== null ? (
          letters === 0 && text === ''
            ? <PaperText><p className="text-ink-2">{t('lookEmpty')}</p></PaperText>
            : why !== null && <p role="status" className="font-bold text-ink">{REFUSALS[why]}</p>
        ) : <Preview text={later} seal={seal} start={Math.min(extra, 3)} />}
      </Section>
      {level && (
        <Section title={t('hard')}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-forecast={level}>
            <Badge tone={level === 'gentle' ? 'good' : level === 'fair' ? 'primary' : 'warn'}>{FORECASTS[level].chip}</Badge>
            <p className="min-w-48 flex-1 text-ink-2">{(seal === 'cipher' && CIPHER_FORECASTS[level]) || FORECASTS[level].line}</p>
          </div>
          <Stepper className="mt-3" label={t('start')} min={range.min} max={range.max} value={range.min + extra} onChange={(n) => change({ start: n - range.min })} />
        </Section>
      )}
      <Section>
        <button type="button" aria-expanded={showExtras} onClick={() => setExtras(!showExtras)} className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-bold text-ink">
          {t(replyTo ? 'extrasReply' : 'extras')}
          <ChevronDown className={cx('size-5 text-ink-2 transition-transform', showExtras && 'rotate-180')} aria-hidden="true" />
        </button>
        {showExtras && (
          <div className="mt-2 flex flex-col gap-4">
            <TextField label={t('titleField')} hint={t('titleHint')} optional value={draft.title ?? ''} onChange={(v) => change({ title: v })} maxLength={TITLE_MAX} />
            <TextField label={t('hintField')} hint={t('hintHint')} optional value={draft.hint ?? ''} onChange={(v) => change({ hint: v })} maxLength={HINT_MAX} />
            {!replyTo && <Switch label={t('swapSwitch')} description={t('swapSwitchHint', { p })} value={swap} onChange={(on) => { setSwapTouched(true); change({ swap: on }); }} />}
          </div>
        )}
      </Section>
    </Screen>
  );
}

/** The second half of a swap. Anything that cannot be answered goes to a fresh sheet; an answer goes to itself. */
export function WriteBack({ mailId, shore }: { mailId: string; shore: Shore }) {
  const nav = useNav();
  const first = shore.all.find((m) => m.id === mailId);
  const loading = shore.loading || (!first && !shore.asked);
  const { swap } = first?.pub ?? {};
  const answer = swap ? shore.all.find((m) => m.from === shore.me.id && m.pub.swap?.id === swap.id && !m.pub.swap.first) : undefined;
  // Once this screen has been writing, sending makes the answer: the screen itself then leaves in its own time.
  const [writing, setWriting] = useState(false);
  const ok = first !== undefined && first.to === shore.me.id && swap?.first === true;
  const away = loading || writing ? null : !ok ? '/write' : answer ? `/note/${answer.id}` : null;
  if (!loading && !away && !writing && ok) setWriting(true);
  useEffect(() => {
    if (away) nav.go(away, { replace: true });
  }, [away, nav]);
  if (loading || away || !first) {
    return <Screen title={t('writeTitle')}>{loading || away ? <Skeleton lines={6} /> : <EmptyState icon="🫧" title={t('gone')} />}</Screen>;
  }
  return <WriteScreen key={first.id} shore={shore} replyTo={first} />;
}

