// One note (spec 3.3 to 3.6): the puzzle or its end for the solver, the progress or its end for the writer.
import { useEffect, useMemo, useState } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { HintGiftSheet, useHintGifts } from '@/kits/word-duo-kit';
import { applyPatch, cleanMap } from '../cipher';
import type { MapPatch } from '../cipher';
import { SEAL_NAME, t } from '../copy';
import { CipherPlay } from '../parts/CipherPlay';
import { Clam, flagOf } from '../parts/common';
import type { OtterHelp } from '../parts/common';
import { EndCard } from '../parts/EndCard';
import { TidePlay } from '../parts/TidePlay';
import { WriterView } from '../parts/WriterView';
import { MODULE_ID, OTTER_LETTERS_NOTE, guessLetter, isFinished, isKnownPub, otterLetter } from '../rules';
import type { InkMail, InkResult, LetterGift, ProgressDoc } from '../types';
import { useActiveTime } from '../useActiveTime';
import { freshProgress, isCipher, isTide, noteBoard, readGiftLetter, report, saveProgress, settleNote, useLinger } from '../useNote';
import type { Shore } from '../useNote';
import { IDEAS_SETTING, LINGER_MS } from './Solo';

export const titleOf = (mail: InkMail, shore: Shore): string =>
  mail.title ?? (mail.from === shore.me.id ? t('noteTo', { p: shore.partner?.name ?? '…' }) : t('noteFrom', { p: shore.partner?.name ?? '…' }));

function Solving({ mail, shore }: { mail: InkMail; shore: Shore }) {
  const { me, partner } = shore;
  const nav = useNav();
  const progress = shore.progressOf(mail);
  const gifts = useHintGifts(MODULE_ID, mail.id);
  const opened = useMemo(() => gifts.incoming.filter((g) => g.openedAt !== undefined).map((g) => readGiftLetter(g.payload)).filter((g) => g !== null), [gifts.incoming]);
  const board = useMemo(() => noteBoard(mail, progress, opened), [mail, progress, opened]);
  const [ideas] = useMySetting(IDEAS_SETTING, true);
  const [giftsOpen, setGiftsOpen] = useState(false);
  // Letters that were on the paper when a gift was opened: only then is a gift "had already".
  const [had, setHad] = useState<Record<string, boolean>>({});
  const [arriving] = useState(mail.status === 'sent');
  const over = isFinished(mail);
  const clock = useActiveTime(progress.ms ?? 0, !over, (ms) => saveProgress(mail.id, me.id, { ms }));

  const { markOpened } = shore.mail;
  useEffect(() => {
    if (mail.status !== 'sent') return;
    sfx.play('splash', { volume: 0.4 });
    markOpened(mail.id).catch(report('note not marked as opened'));
  }, [mail.status, mail.id, markOpened]);

  const settle = (fresh: ProgressDoc, letters: readonly LetterGift[], letGo = false) => {
    const now = noteBoard(mail, fresh, letters);
    if (!now) return;
    const solved = now.seal === 'tide' ? now.state.status === 'solved' : now.board.solved;
    const lost = letGo || (now.seal === 'tide' && now.state.status === 'lost');
    if (!solved && !lost) return;
    const ms = clock.total();
    const result: InkResult = {
      v: 1, seal: now.seal, ms, gifts: letters.length, otter: Object.keys(fresh.otter ?? {}).length, ideas: fresh.ideas ?? 0,
      ...(now.seal === 'tide' ? { marks: now.state.marks } : {}),
    };
    saveProgress(mail.id, me.id, { ms });
    void settleNote(shore.mail, mail.id, solved ? 'solved' : 'gave-up', result);
  };

  // A board that is over on an unfinished note: a gift, my other phone, or the app closing after the last letter.
  const terminal = board && (board.seal === 'tide' ? board.state.status !== 'playing' : board.board.solved);
  useEffect(() => {
    if (terminal && !over) settle(progress, opened);
    // settle reads only what is listed here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminal, over]);

  if (!board) return null;
  const letGo = { body: t('letGoBody', { p: partner?.name ?? '' }), run: () => settle(freshProgress(mail.id), opened, true) };
  const extra = gifts.unopened > 0 && !over ? <Clam label={t('giftClam', { p: partner?.name ?? '' })} onClick={() => setGiftsOpen(true)} /> : undefined;
  const common = { title: titleOf(mail, shore), subtitle: mail.title ? t('noteFrom', { p: partner?.name ?? '' }) : SEAL_NAME[mail.pub.seal], hint: mail.pub.hint, letGo, extra, arriving };

  const openGift = (id: string) => {
    const letter = readGiftLetter(gifts.incoming.find((g) => g.id === id)?.payload);
    if (letter) {
      const known = board.seal === 'tide' ? board.state.open.has(letter.p) : letter.c !== undefined && board.board.guess[letter.c] === letter.p;
      setHad((was) => ({ ...was, [id]: known }));
    }
    sfx.play('notify', { volume: 0.4 });
    gifts.open(id).catch(report('gift not opened'));
  };

  let play;
  if (board.seal === 'tide' && isTide(mail)) {
    const { input } = board;
    const used = input.otter.length;
    const otter: OtterHelp = {
      left: Math.max(0, OTTER_LETTERS_NOTE - used), enough: otterLetter(input) === null,
      ask: () => {
        const fresh = freshProgress(mail.id);
        const now = noteBoard(mail, fresh, opened);
        const letter = now?.seal === 'tide' && now.input.otter.length < OTTER_LETTERS_NOTE ? otterLetter(now.input) : null;
        if (!letter) return;
        saveProgress(mail.id, me.id, { otter: { [letter]: 1 } });
      },
    };
    const guess = (letter: string) => {
      const now = noteBoard(mail, freshProgress(mail.id), opened);
      const next = now?.seal === 'tide' ? guessLetter(now.input, letter) : null;
      if (!next || over) return;
      clock.touch();
      saveProgress(mail.id, me.id, { tries: next });
      settle(freshProgress(mail.id), opened);
    };
    play = <TidePlay {...common} input={input} caps={mail.pub.caps} seed={mail.id} flag={flagOf(partner ?? me)} otter={otter} onGuess={guess} />;
  } else if (board.seal === 'cipher' && isCipher(mail)) {
    const patch = (p: MapPatch) => {
      if (over) return;
      clock.touch();
      const fresh = freshProgress(mail.id);
      saveProgress(mail.id, me.id, { map: p });
      settle({ ...fresh, map: applyPatch(cleanMap(fresh.map), p) }, opened);
    };
    play = (
      <CipherPlay
        {...common} puzzle={mail.pub.puzzle} map={cleanMap(progress.map)} locked={board.locked} otter={null} ideas={ideas}
        otterNote={t(ideas ? 'otterCipherNote' : 'otterCipherPlain', { p: partner?.name ?? '' })}
        onIdeas={() => saveProgress(mail.id, me.id, { ideas: (freshProgress(mail.id).ideas ?? 0) + 1 })} onPatch={patch}
      />
    );
  }
  return (
    <>
      {play}
      <HintGiftSheet
        open={giftsOpen} onClose={() => setGiftsOpen(false)} gifts={gifts.incoming} onOpen={openGift} title={t('giftTitle', { p: partner?.name ?? '' })}
        render={(gift) => {
          const letter = readGiftLetter(gift.payload);
          if (!letter) return <Button size="sm" onClick={() => nav.go('/')}>{t('back')}</Button>;
          const l = letter.p.toUpperCase();
          return (
            <div className="flex items-center gap-3">
              <span className="sq-rise font-display text-4xl font-bold text-ink">{l}</span>
              <p className="min-w-0 flex-1 text-ink-2">{had[gift.id] ? t('giftHad', { l }) : t('giftSpot')}</p>
            </div>
          );
        }}
      />
    </>
  );
}

function SolverNote({ mail, shore }: { mail: InkMail; shore: Shore }) {
  const over = isFinished(mail);
  const lingering = useLinger(!over, LINGER_MS);
  useEffect(() => {
    if (!lingering) return;
    if (mail.status === 'solved') {
      sfx.play('success');
      haptics.success();
      celebrate('stars', { count: 28, power: 0.9 });
    } else {
      sfx.play('splash');
      haptics.light();
    }
    // The end is played once, when it happens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lingering]);
  return over && !lingering ? <EndCard mail={mail} shore={shore} /> : <Solving mail={mail} shore={shore} />;
}

export function NoteScreen({ id, shore }: { id: string; shore: Shore }) {
  const nav = useNav();
  const mail = shore.all.find((m) => m.id === id);
  if (!mail) {
    if (shore.loading || !shore.asked) return <Screen title={t('title')}><Skeleton lines={5} /></Screen>;
    return (
      <Screen title={t('title')}>
        <EmptyState icon="🫧" title={t('gone')} body={t('goneBody')} action={<Button onClick={() => nav.go('/', { replace: true })}>{t('back')}</Button>} />
      </Screen>
    );
  }
  if (!isKnownPub(mail.pub)) {
    return (
      <Screen title={t('title')}>
        <EmptyState icon="🦑" title={t('newer')} action={<Button onClick={() => window.location.reload()}>{t('reload')}</Button>} />
      </Screen>
    );
  }
  if (shore.loading) return <Screen title={t('title')}><Skeleton lines={5} /></Screen>;
  if (mail.to === shore.me.id) return <SolverNote key={id} mail={mail} shore={shore} />;
  return isFinished(mail) ? <EndCard key={id} mail={mail} shore={shore} /> : <WriterView key={id} mail={mail} shore={shore} />;
}
