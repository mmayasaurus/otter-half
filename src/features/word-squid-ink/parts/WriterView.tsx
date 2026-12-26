// What the writer sees while their note is out (spec 3.6): the words, how full the paper is, and letters to give.
import { useMemo, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { OfflineError } from '@/core/sdk';
import { Button, Card, Menu, Screen, Section, Sheet, TextField, confirmDialog, cx, toast } from '@/core/ui';
import { DuoError, useHintGifts } from '@/kits/word-duo-kit';
import { FILL_WORDS, SEAL_NAME, t } from '../copy';
import { GIFTS_MAX, KEEP_HIDDEN, MODULE_ID, PAW_MAX, fillLevel, starterRange } from '../rules';
import type { InkMail, LetterGift } from '../types';
import { titleOf } from '../screens/Note';
import { draftId, hasDraft, saveDraft } from '../useDraft';
import { readGiftLetter, report, writerSees } from '../useNote';
import type { Hidden, Shore } from '../useNote';
import { OfflineChip, PaperText } from './common';
import { Squid } from './Squid';

const foldLetter = (ch: string): string => ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** The words, with what still hides on the other phone faded and underlined with dots. */
function Words({ text, hidden }: { text: string; hidden: ReadonlySet<string> }) {
  return (
    <p className="font-display text-2xl sq-ruled whitespace-pre-wrap text-ink wrap-anywhere">
      {Array.from(text).map((ch, i) => (hidden.has(foldLetter(ch))
        ? <span key={i} className="text-ink-3 underline decoration-dotted decoration-2 underline-offset-4">{ch}</span>
        : ch))}
    </p>
  );
}

export function WriterView({ mail, shore }: { mail: InkMail; shore: Shore }) {
  const nav = useNav();
  const p = shore.partner?.name ?? '';
  const secret = shore.mail.secretOf(mail.id);
  const gifts = useHintGifts(MODULE_ID, mail.id);
  const opened = mail.status !== 'sent';
  const { fill, hidden } = useMemo(() => writerSees(mail, secret, shore.progressOf(mail), shore.giftsOf(mail).opened), [mail, secret, shore]);
  const given = useMemo(() => new Set(gifts.sent.map((g) => readGiftLetter(g.payload)?.p)), [gifts.sent]);
  const [chosen, setChosen] = useState<Hidden | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const toGive = hidden.filter((h) => !given.has(h.p));

  const takeBack = async () => {
    const reply = mail.pub.swap && !mail.pub.swap.first ? shore.swaps.get(mail.pub.swap.id)?.first.id : undefined;
    const id = draftId(shore.me.id, reply);
    const body = t(await hasDraft(id) ? 'takeBackReplace' : 'takeBackBody');
    if (!secret || !(await confirmDialog({ title: t('takeBackAsk'), body, confirmLabel: t('takeBack') }))) return;
    const given = mail.pub.seal === 'tide' ? mail.pub.shown.length : Object.keys(mail.pub.puzzle.starters).length;
    try {
      await shore.mail.recall(mail.id);
      await saveDraft(id, {
        text: secret.text, seal: mail.pub.seal, start: Math.max(0, given - starterRange(secret.text, mail.pub.seal).min),
        ...(mail.title ? { title: mail.title } : {}), ...(mail.pub.hint ? { hint: mail.pub.hint } : {}), ...(mail.pub.swap?.first ? { swap: true } : {}),
      });
      toast(t('takenBack'));
      nav.go(reply ? `/write/back/${reply}` : '/write', { replace: true });
    } catch (error) {
      if (error instanceof DuoError && error.code === 'forbidden') toast(t('tooLate'));
      else if (error instanceof OfflineError) toast(t('needsNet'), { tone: 'warn' });
      else {
        report('note not taken back')(error);
        toast(t('failed'), { tone: 'warn' });
      }
    }
  };

  const give = async () => {
    if (!chosen) return;
    setBusy(true);
    const payload: LetterGift = { p: chosen.p, ...(chosen.c ? { c: chosen.c } : {}) };
    const line = note.trim();
    try {
      await gifts.send('letter', { ...payload }, {
        ...(line ? { note: line } : {}),
        notify: { title: t('hintNotice', { me: shore.me.name }), body: t('hintNoticeBody'), link: link(MODULE_ID, `/note/${mail.id}`) },
      });
      sfx.play('whoosh');
      haptics.success();
      toast(t('giftSent', { l: chosen.p.toUpperCase() }), { icon: '🐚' });
      setChosen(null);
      setNote('');
    } catch (error) {
      report('gift not sent')(error);
      toast(t('failed'), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };

  const giving = () => {
    if (hidden.length < KEEP_HIDDEN) return <p className="text-ink-2">{t('giftFew', { p })}</p>;
    return (
      <>
        {gifts.canSend && (
          <div className="flex flex-wrap gap-2">
            {toGive.map((h) => (
              <button
                key={h.p} type="button" onClick={() => setChosen(h)}
                className="nums min-h-11 min-w-16 rounded-control border-2 border-line-strong bg-surface px-3 font-bold text-ink"
              >
                <span className="font-display text-lg">{h.p.toUpperCase()}</span> <span className="text-sm text-ink-2">× {h.count}</span>
              </button>
            ))}
          </div>
        )}
        <p className="nums mt-2 text-sm text-ink-2">{t('gifted', { n: gifts.sent.length, max: GIFTS_MAX })}</p>
      </>
    );
  };

  const l = chosen?.p.toUpperCase() ?? '';
  return (
    <Screen
      title={titleOf(mail, shore)} subtitle={SEAL_NAME[mail.pub.seal]}
      actions={
        <>
          <OfflineChip />
          {!opened && (
            <Menu label={t('menu')} items={[{ label: t('takeBack'), icon: Undo2, disabled: !shore.online, hint: shore.online ? undefined : t('needsNet'), onSelect: () => void takeBack() }]} />
          )}
        </>
      }
    >
      <Card variant="flat" className="mb-4 flex items-center gap-3">
        <Squid mood={opened ? 'pleased' : 'idle'} size={52} />
        <p role="status" className={cx('min-w-0 flex-1 font-bold text-ink')}>
          {opened ? `${t('isOnIt', { p })} ${FILL_WORDS[fillLevel(fill)]}` : t(shore.online ? 'waitingSand' : 'leavesLater')}
        </p>
      </Card>
      {secret && <PaperText><Words text={secret.text} hidden={opened ? new Set(hidden.map((h) => h.p)) : new Set()} /></PaperText>}
      {mail.pub.hint && <p className="mt-3 text-sm font-bold text-ink-2">{t('hintLine', { h: mail.pub.hint })}</p>}
      {opened && <Section title={t('gift')} description={t('giftHelp')}>{giving()}</Section>}
      <Sheet
        open={chosen !== null} onClose={() => setChosen(null)} title={t('giftSheet', { l, p })}
        footer={<Button block loading={busy} onClick={() => void give()}>{t('giftSend', { l })}</Button>}
      >
        <TextField label={t('giftNote')} optional value={note} onChange={setNote} maxLength={PAW_MAX} onSubmit={() => void give()} />
      </Sheet>
    </Screen>
  );
}
