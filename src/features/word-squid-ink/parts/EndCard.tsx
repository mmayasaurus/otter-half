// The end of a note, for the one who solved it and the one who wrote it (spec 3.5).
import { useEffect, useMemo, useState } from 'react';
import { BookMarked, Check, Megaphone, PenLine } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { keepsakes, useCards } from '@/core/keepsakes';
import { link, useNav } from '@/core/nav';
import { day, notify, useActivity, useMySetting, useNudge } from '@/core/services';
import { now } from '@/core/sdk';
import { Badge, Button, Card, Screen, TextField, cx, formatDate, toast } from '@/core/ui';
import { wordMoment } from '@/kits/word-duo-kit';
import { useCalmMode } from '@/kits/word-play-kit';
import { PAWS, marksPhrase, t, timePhrase } from '../copy';
import { MODULE_ID, PAW_MAX, TIDE_MARKS, askKey, isFinished, resultOf, swapDone, swapOf, wrapLines } from '../rules';
import { cipherWords, tideWords } from '../cells';
import type { InkMail, Paw } from '../types';
import { isCipher, isTide, noteBoard, report, saveProgress, useNoteReward } from '../useNote';
import type { Shore } from '../useNote';
import { titleOf } from '../screens/Note';
import { Rescue } from './Beach';
import { OfflineChip, PaperText, RewardChips, flagOf } from './common';
import { InkNote } from './InkNote';
import { Squid } from './Squid';

/** "Developed with the tide at 3 of 7", or how long it took. Calm mode leaves the time out, except in a swap. */
export function resultLine(mail: InkMail, calm: boolean): string {
  const r = resultOf(mail);
  if (!r) return t('developed');
  if (r.seal === 'tide') return t('developedTide', { n: r.marks ?? 0, max: TIDE_MARKS });
  return calm ? t('developed') : t('developedTime', { t: timePhrase(r.ms) });
}

/** When the newest of my notes that I have seen developed was finished: the lobby announces later ones. */
export const SEEN_SETTING = `${MODULE_ID}.seen`;
export const CARD_KIND = `${MODULE_ID}.note`;

/** Pressing the note into the Logbook and putting its title in the feed: open to both, once each. */
function KeepAndPost({ mail, shore, text }: { mail: InkMail; shore: Shore; text: string | null }) {
  const kept = useCards({ kind: CARD_KIND, includeTucked: true }).some((c) => c.id === mail.id);
  const feed = useActivity(60);
  const [postedNow, setPostedNow] = useState(false);
  const here = link(MODULE_ID, `/note/${mail.id}`);
  const posted = postedNow || feed.some((e) => e.key === `${MODULE_ID}:ms:note.${mail.id}`);
  const writer = mail.from === shore.me.id ? shore.me.name : shore.partner?.name ?? '';
  const keep = async () => {
    if (text === null) return;
    const at = mail.finishedAt ?? mail.sentAt;
    try {
      await keepsakes.saveCard({
        kind: CARD_KIND, id: mail.id, day: day.key(at), title: mail.title ?? t('noteFrom', { p: writer }), art: '🦑', moduleId: MODULE_ID, link: here,
        lines: [...wrapLines(text), `From ${writer}, developed ${formatDate(at)}`.slice(0, 96)], data: { text },
      });
      sfx.play('place');
      haptics.light();
      toast(t('keptToast'), { icon: '📖' });
    } catch (error) {
      report('card not saved')(error);
      toast(t('failed'), { tone: 'warn' });
    }
  };
  const post = async () => {
    setPostedNow(true);
    await wordMoment(MODULE_ID, { type: 'milestone', key: `note.${mail.id}`, feedText: `developed “${mail.title}” in Squid Ink`, link: here, icon: '🦑', together: true });
    toast(t('postedToast'), { icon: '🦑' });
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button className="min-w-36 flex-1" variant="secondary" icon={kept ? Check : BookMarked} disabled={kept || text === null} onClick={() => void keep()}>{t(kept ? 'kept' : 'keep')}</Button>
      {mail.title && mail.status === 'solved' && (
        <Button className="min-w-36 flex-1" variant="secondary" icon={posted ? Check : Megaphone} disabled={posted} onClick={() => void post()}>{t(posted ? 'posted' : 'post')}</Button>
      )}
    </div>
  );
}

function PawPrint({ mail, shore }: { mail: InkMail; shore: Shore }) {
  const paw = shore.progressOf(mail).paw;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<{ e: string | null; t: string }>({ e: null, t: '' });
  if (paw && !editing) {
    return (
      <Card variant="flat" className="flex items-center gap-3">
        <PawLine paw={paw} label={t('pawLeft')} />
        <Button size="sm" variant="ghost" onClick={() => { setDraft({ e: paw.e, t: paw.t ?? '' }); setEditing(true); }}>{t('pawEdit')}</Button>
      </Card>
    );
  }
  const save = () => {
    if (!draft.e) return;
    const line = draft.t.trim();
    saveProgress(mail.id, shore.me.id, { paw: { e: draft.e, ...(line ? { t: line } : { t: '' }) } });
    sfx.play('pop');
    haptics.light();
    setEditing(false);
  };
  return (
    <Card variant="flat">
      <p className="mb-2 font-bold text-ink">{t('pawTitle')}</p>
      <div className="flex justify-between gap-1" role="group" aria-label={t('pawTitle')}>
        {PAWS.map((e) => (
          <button
            key={e} type="button" aria-pressed={draft.e === e} aria-label={e} onClick={() => { sfx.play('tap'); setDraft({ ...draft, e }); }}
            className={cx('grid size-12 place-items-center rounded-full border-2 text-2xl transition-transform', draft.e === e ? 'scale-110 border-tone bg-tone-soft' : 'border-line bg-surface')}
          >
            {e}
          </button>
        ))}
      </div>
      {draft.e && (
        <div className="mt-3 flex flex-col gap-3">
          <TextField label={t('pawLine')} optional value={draft.t} onChange={(v) => setDraft({ ...draft, t: v })} maxLength={PAW_MAX} onSubmit={save} />
          <Button size="sm" className="self-end" onClick={save}>{t('pawSave')}</Button>
        </div>
      )}
    </Card>
  );
}

export function PawLine({ paw, label }: { paw: Paw; label: string }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span className="text-3xl" aria-hidden="true">{paw.e}</span>
      <span className="min-w-0">
        <span className="block text-sm text-ink-2">{label}</span>
        {paw.t && <span className="block font-display text-ink wrap-anywhere">{paw.t}</span>}
      </span>
    </span>
  );
}

function SwapNote({ mail, shore }: { mail: InkMail; shore: Shore }) {
  const nav = useNav();
  const { swap } = mail.pub;
  if (!swap) return null;
  const pair = swapOf(mail, shore.swaps);
  if (!pair) return swap.first && mail.to === shore.me.id ? <p className="text-center text-ink-2">{t('wantsBack', { p: shore.partner?.name ?? '' })}</p> : null;
  if (swapDone(pair)) return <Button block variant="accent" onClick={() => nav.go(`/swap/${pair.id}`)}>{t('seeSwap')}</Button>;
  return (
    <Card variant="flat" className="flex items-center gap-3">
      <span className="text-2xl" aria-hidden="true">📜</span>
      <p className="min-w-0 flex-1 text-sm text-ink">{mail.to === shore.me.id ? t('folded') : t('foldedWriter', { p: shore.partner?.name ?? '' })}</p>
    </Card>
  );
}

function AskToRead({ mail, shore }: { mail: InkMail; shore: Shore }) {
  const nudge = useNudge(askKey(mail.id));
  const p = shore.partner?.name ?? '';
  const asked = shore.progressOf(mail).askedAt !== undefined;
  const ask = async () => {
    saveProgress(mail.id, shore.me.id, { askedAt: now() });
    haptics.light();
    if (nudge.can) {
      await nudge.send({ feature: MODULE_ID, title: t('askNotice'), body: t('askNoticeBody', { me: shore.me.name }), link: link(MODULE_ID, `/note/${mail.id}`) });
    }
  };
  return <Button block size="lg" disabled={asked && !nudge.can} onClick={() => void ask()}>{asked ? t('askedDone', { p }) : t('askToRead', { p })}</Button>;
}

/** Where to answer: the other half of an unanswered swap, or a fresh sheet of paper. */
export function writeBackPath(mail: InkMail, shore: Shore): string {
  const open = mail.pub.swap?.first && mail.to === shore.me.id && !shore.swaps.get(mail.pub.swap.id)?.reply;
  return open ? `/write/back/${mail.id}` : '/write';
}

export function EndCard({ mail, shore }: { mail: InkMail; shore: Shore }) {
  const nav = useNav();
  const { me, partner, online } = shore;
  const mine = mail.to === me.id;
  const solved = mail.status === 'solved';
  const text = shore.textOf(mail);
  const [calm] = useCalmMode();
  const moment = useNoteReward(mail, shore);
  const r = resultOf(mail);
  const helped = r !== null && r.gifts + r.otter + r.ideas > 0;
  const progress = shore.progressOf(mail);
  const p = partner?.name ?? '';
  const inSwap = swapOf(mail, shore.swaps) !== null;
  // In an open swap the writer still has a note to solve, so the numbers of this one stay folded.
  const folded = inSwap && !mine && !swapDone(swapOf(mail, shore.swaps)!);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!mine) notify.clear(askKey(mail.id), { who: 'me' }).catch(report('notice not cleared'));
  }, [mine, mail.id]);
  const [seen, setSeen] = useMySetting(SEEN_SETTING, 0);
  const endedAt = mail.finishedAt ?? 0;
  useEffect(() => {
    if (!mine && endedAt > seen) setSeen(endedAt).catch(report('note not marked as seen'));
  }, [mine, endedAt, seen, setSeen]);

  const blanks = useMemo(() => {
    const board = noteBoard(mail, progress, shore.giftsOf(mail).opened);
    if (board?.seal === 'tide' && isTide(mail)) return tideWords(mail.pub.sealed, mail.pub.caps, board.state.open);
    return board?.seal === 'cipher' && isCipher(mail) ? cipherWords(mail.pub.puzzle.cipherText, board.board.guess) : null;
  }, [mail, progress, shore]);

  const letRead = async () => {
    setBusy(true);
    try {
      await shore.mail.revealSecret(mail.id);
      sfx.play('flip');
      haptics.success();
    } catch (error) {
      report('note not opened to the reader')(error);
      toast(t('failed'), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };

  const hero = solved
    ? <Squid mood="sheepish" size={92} />
    : <Rescue flag={flagOf(mine ? partner ?? me : me)} />;
  const paper = text !== null
    ? <PaperText><p className="sq-develop font-display text-2xl sq-ruled whitespace-pre-wrap text-ink select-text wrap-anywhere">{text}</p></PaperText>
    : blanks && <PaperText wavy><InkNote words={blanks} layout={mail.pub.seal} label={t('note')} calm /></PaperText>;

  return (
    <Screen
      title={titleOf(mail, shore)} subtitle={formatDate(mail.finishedAt ?? mail.sentAt)} actions={<OfflineChip />}
      footer={mine ? <Button block size="lg" variant={solved || mail.secretOpen ? 'primary' : 'secondary'} icon={PenLine} onClick={() => nav.go(writeBackPath(mail, shore))}>{t('writeBack')}</Button> : undefined}
    >
      <div className="flex flex-col gap-5">
        <div className="flex justify-center pt-1">{hero}</div>
        {!solved && mine && (
          <div className="text-center">
            <h2 className="font-display text-xl font-bold text-ink">{mail.secretOpen ? t('openedToYou', { p }) : t(r?.seal === 'cipher' || (r?.marks ?? 0) < TIDE_MARKS ? 'letGoTitle' : 'lostTitle')}</h2>
            {!mail.secretOpen && <p className="text-ink-2">{t('lostBody', { p })}</p>}
          </div>
        )}
        {!solved && !mine && (
          <div className="text-center">
            <h2 className="font-display text-xl font-bold text-ink">{t('tideHasIt')}</h2>
            <p className="text-ink-2">{mail.secretOpen ? t('canRead', { p }) : t('lostWriter')}</p>
          </div>
        )}
        {paper}
        {solved && mail.pub.accents && mine && !mail.secretOpen && <p className="text-center text-sm text-ink-2">{t('accentsLater', { p })}</p>}
        {solved && (
          <div className="flex flex-col items-center gap-2 text-center">
            <p className="font-bold text-ink">{folded ? t('developed') : resultLine(mail, calm && !inSwap)}</p>
            {!folded && r?.seal === 'tide' && r.marks === 0 && <Badge tone="good" icon="🏖️">{t('dryFeet')}</Badge>}
            {!folded && helped && <Badge icon="🦦">{t('withHelp')}</Badge>}
          </div>
        )}
        <RewardChips moment={moment} />
        <SwapNote mail={mail} shore={shore} />
        {mine && !solved && !mail.secretOpen && (
          <>
            <AskToRead mail={mail} shore={shore} />
            <Button block variant="ghost" onClick={() => nav.go('/solo')}>{t('soloLine')}</Button>
          </>
        )}
        {!mine && !solved && !mail.secretOpen && (
          <Button block size="lg" loading={busy} disabled={!online} onClick={() => void letRead()}>{online ? t('letRead') : t('needsNet')}</Button>
        )}
        {mine && isFinished(mail) && text !== null && <PawPrint mail={mail} shore={shore} />}
        {!mine && progress.paw && <Card variant="flat"><PawLine paw={progress.paw} label={t('pawFrom', { p })} /></Card>}
        {text !== null && <KeepAndPost mail={mail} shore={shore} text={text} />}
      </div>
    </Screen>
  );
}

/** The result in a few words, for lists. */
export function resultShort(mail: InkMail, calm: boolean): string {
  if (mail.status !== 'solved') return t('tideHasIt');
  const r = resultOf(mail);
  if (!r) return t('developed');
  return r.seal === 'tide' ? marksPhrase(r.marks ?? 0) : calm ? t('developed') : timePhrase(r.ms);
}
