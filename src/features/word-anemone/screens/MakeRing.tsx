// Hide a word of your own in a ring for your partner.
import { useDeferredValue, useMemo, useState } from 'react';
import { link, useNav } from '@/core/nav';
import { newId, useConnection } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { notify } from '@/core/services';
import { celebrate, sfx } from '@/core/fx';
import { Button, Card, EmptyState, PartnerGate, Screen, TextArea, TextField } from '@/core/ui';
import { sealWord } from '@/kits/word-kit';
import { usePuzzleMail } from '@/kits/word-duo-kit';
import { GEN_VERSION, ringFromWord } from '@/kits/word-puzzle-kit';
import { GIFT_NOTE_MAX, GIFT_TITLE_MAX, MAX_OPEN_GIFTS, MODULE } from '../config';
import { copy } from '../data/copy';
import { MiniRing } from '../components/AnemoneRing';
import { DictionaryTrouble } from '../components/parts';
import { warn } from '../hooks/report';
import { usePeople } from '../hooks/usePeople';
import { useWords } from '../hooks/useWords';
import { secretShape } from '../logic/gift';
import { payloadFor, ringLetters } from '../logic/ring';
import type { GiftPub, GiftSecret } from '../types';

export function MakeRing() {
  return <Screen title={copy.makeTitle}><PartnerGate>{(partner) => <Maker partner={partner} />}</PartnerGate></Screen>;
}

function Maker({ partner }: { partner: Member }) {
  const nav = useNav();
  const words = useWords();
  const { me } = usePeople();
  const { online } = useConnection();
  const mail = usePuzzleMail<GiftPub, GiftSecret>(MODULE);
  const [raw, setRaw] = useState('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [state, setState] = useState<'edit' | 'sending' | 'failed' | 'sent'>('edit');

  const shape = secretShape(raw);
  const word = useDeferredValue(shape.ok ? shape.word : null);
  const made = useMemo(() => (word && words.core ? ringFromWord(words.core, word) : null), [word, words.core]);
  const fits = shape.ok && word === shape.word && made?.ok ? made : null;
  const open = mail.sent.filter((m) => m.status === 'sent' || m.status === 'opened').length;

  let hint: string = copy.secretStart;
  let error: string | undefined;
  if (!shape.ok) {
    if (shape.reason === 'not-letters') error = copy.secretLetters;
    else if (shape.reason === 'too-long') error = copy.secretLong;
    else if (shape.reason === 'few') hint = copy.secretFew(shape.distinct);
    else if (shape.reason === 'many') error = copy.secretMany(shape.distinct);
  } else if (!made || word !== shape.word) hint = copy.secretChecking;
  else if (!made.ok) error = made.reason === 'too-many-answers' ? copy.secretTooMany : made.reason === 'too-few-answers' ? copy.secretTooFew : copy.secretStart;
  else hint = copy.secretOk(made.requiredCount);

  const blocked = open >= MAX_OPEN_GIFTS ? copy.sendFull(partner.name) : !online ? copy.sendOffline : null;

  const send = async (): Promise<void> => {
    if (!fits || !shape.ok || !words.core || blocked) return;
    setState('sending');
    try {
      const payload = payloadFor(words.core, fits.puzzle, -1);
      const pub: GiftPub = {
        letters: ringLetters(fits.puzzle), requiredCount: payload.requiredCount, maxScore: payload.maxScore,
        len: shape.word.length, sealed: sealWord(shape.word, newId()), genVersion: GEN_VERSION, dictVersion: words.core.version,
      };
      const name = title.trim() || copy.giftTitleDefault(partner.name);
      const id = await mail.send({
        kind: 'ring', title: name, pub, notify: false,
        secret: { word: shape.word, ...(note.trim() ? { note: note.trim() } : {}) },
      });
      void notify
        .partner({
          feature: MODULE, kind: 'gift', title: copy.noteMailTitle(me.name), body: name,
          link: link(MODULE, `/ring/${id}`), key: `${MODULE}:mail:${id}:${partner.id}`,
        })
        .catch(warn('the ring was not announced'));
      sfx.play('success');
      celebrate('hearts');
      setState('sent');
    } catch (problem) {
      warn('a ring was not sent')(problem);
      setState('failed');
    }
  };

  if (state === 'sent') {
    return (
      <EmptyState
        icon={fits ? <MiniRing letters={ringLetters(fits.puzzle)} size={140} /> : '🌱'}
        title={copy.sentTitle}
        body={copy.sentBody(partner.name)}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="secondary" onClick={() => { setRaw(''); setTitle(''); setNote(''); setState('edit'); }}>{copy.makeAnother}</Button>
            <Button onClick={() => nav.go('/', { replace: true })}>{copy.backToday}</Button>
          </div>
        }
      />
    );
  }
  if (words.status === 'error') return <DictionaryTrouble retry={words.retry} />;
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <p className="text-ink-2">{copy.makeIntro(partner.name)}</p>
      <TextField label={copy.secretLabel} value={raw} onChange={setRaw} hint={hint} error={error} maxLength={24} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
      <Card variant="inset" className="flex min-h-44 flex-col items-center justify-center gap-2 text-center">
        {fits && shape.ok ? (
          <>
            <MiniRing letters={ringLetters(fits.puzzle)} size={150} className="wan-pop" />
            {!fits.seedIsWord && <p className="text-sm text-ink-2">{copy.secretOurs}</p>}
          </>
        ) : (
          <MiniRing letters="" size={150} className="opacity-40" />
        )}
      </Card>
      <TextField label={copy.giftTitleLabel} value={title} onChange={setTitle} maxLength={GIFT_TITLE_MAX} placeholder={copy.giftTitleDefault(partner.name)} showCount />
      <TextArea label={copy.giftNoteLabel} value={note} onChange={setNote} maxLength={GIFT_NOTE_MAX} hint={copy.giftNoteHint} showCount />
      {(blocked ?? (state === 'failed' ? copy.sendFailed : null)) && <p role="status" className="text-sm font-bold text-warn">{blocked ?? copy.sendFailed}</p>}
      <Button type="submit" size="lg" block loading={state === 'sending'} disabled={!fits || blocked !== null}>{copy.sendRing}</Button>
    </form>
  );
}
