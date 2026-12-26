// Writing a crossing for each other (spec 3.9): pick both banks, tuck a note under the last stone.
import { useEffect, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import type { Member } from '@/core/sdk';
import { Button, PartnerGate, Screen, SegmentedControl, TextArea, cx, toast } from '@/core/ui';
import { normalizeWord, useDictionary } from '@/kits/word-kit';
import type { Word } from '@/kits/word-kit';
import { LetterKeyboard, VouchPrompt, WordRow } from '@/kits/word-play-kit';
import { warmUp } from '@/kits/word-puzzle-kit';
import { pairLine, t } from './copy';
import { IDEAS } from './data/ideas';
import { MODULE_ID } from './game';
import { canSend, checkPair, crossingFromPair } from './generate';
import type { PairCheck } from './generate';
import { DictNote, OfflineChip } from './parts';
import { LENGTHS, NOTE_MAX } from './rules';
import type { Len } from './rules';
import { report, sendMail } from './store';
import type { Stream } from './store';

type Bank = 'near' | 'far';
const CHECK_MS = 150;

function Form({ stream, partner }: { stream: Stream; partner: Member }) {
  const nav = useNav();
  const { dict, status, retry } = useDictionary();
  const [len, setLen] = useState<Len>(4);
  const [words, setWords] = useState<Record<Bank, Word>>({ near: '', far: '' });
  const [at, setAt] = useState<Bank>('near');
  const [note, setNote] = useState('');
  const [writing, setWriting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [idea, setIdea] = useState(() => Math.floor(Math.random() * IDEAS.length));
  const [checked, setChecked] = useState<{ of: string; is: PairCheck }>({ of: '', is: { kind: 'incomplete' } });
  const full = stream.full.mail;

  const pair = `${words.near}-${words.far}`;
  const whole = words.near.length === len && words.far.length === len;
  // Vouching for a word changes the dictionary object, which checks the pair again.
  useEffect(() => {
    if (!dict || !whole) return;
    const timer = setTimeout(() => {
      warmUp(dict, len === 4 ? 'ladder4' : 'ladder5');
      setChecked({ of: pair, is: checkPair(dict, normalizeWord(words.near) ?? '', normalizeWord(words.far) ?? '', len) });
    }, CHECK_MS);
    return () => clearTimeout(timer);
  }, [dict, whole, pair, words, len]);
  const check: PairCheck = whole && checked.of === pair ? checked.is : { kind: 'incomplete' };
  const ready = canSend(check);

  const type = (letter: string) => {
    if (words[at].length >= len) return;
    const next = words[at] + letter;
    setWords({ ...words, [at]: next });
    if (at === 'near' && next.length === len && words.far.length < len) setAt('far');
  };
  const erase = () => {
    if (words[at]) setWords({ ...words, [at]: words[at].slice(0, -1) });
    else if (at === 'far') setAt('near');
  };
  const inspire = () => {
    const [near, far] = IDEAS[idea % IDEAS.length];
    setIdea(idea + 1);
    sfx.play('pop');
    setLen(near.length === 5 ? 5 : 4);
    setWords({ near, far });
    setAt('far');
    setWriting(false);
  };
  const send = async () => {
    const x = dict && ready ? crossingFromPair(dict, normalizeWord(words.near) ?? '', normalizeWord(words.far) ?? '') : null;
    if (!x) return;
    setBusy(true);
    try {
      await sendMail(stream.mail, x, note);
      sfx.play('whoosh');
      toast(t('sent', { p: partner.name }));
      nav.go('/', { replace: true });
    } catch (error) {
      report('crossing not sent')(error);
      toast('That did not send. It is all still here, so try once more.');
      setBusy(false);
    }
  };

  const row = (bank: Bank, label: string) => (
    <button
      type="button" aria-pressed={at === bank} aria-label={`${label}${words[bank] ? `, ${words[bank].toUpperCase()}` : ', empty'}`}
      onClick={() => { setAt(bank); setWriting(false); }}
      className={cx('flex w-full flex-col items-center gap-1 rounded-card border-2 px-3 py-2', at === bank && !writing ? 'border-primary bg-surface' : 'border-line bg-surface-2')}
    >
      <span className="text-sm font-bold text-ink-2">{label}</span>
      <WordRow length={len} letters={[...words[bank]]} size="md" active={at === bank && !writing} />
    </button>
  );
  const unknown = check.kind === 'unknown' ? check.word : null;

  return (
    <Screen title="Write a crossing" back={() => nav.go('/')} scroll={false} padded={false} actions={<OfflineChip />}>
      <div className="flex h-full min-h-0 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
          <div className="mx-auto flex max-w-md flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-44 flex-1">
                <SegmentedControl label="Letters" value={len} options={LENGTHS.map((n) => ({ value: n, label: `${n} letters` }))}
                  onChange={(n: Len) => { setLen(n); setWords({ near: words.near.slice(0, n), far: words.far.slice(0, n) }); }} />
              </div>
              <Button size="sm" variant="ghost" icon={Lightbulb} onClick={inspire}>Need an idea?</Button>
            </div>
            {row('near', 'Near bank')}
            {row('far', 'Far bank')}
            <p role="status" data-testid="check-line" className={cx('min-h-6 text-center font-bold text-balance', ready ? 'text-good' : 'text-ink-2')}>{full ? t('mailFull', { p: partner.name }) : pairLine(check)}</p>
            {unknown && <VouchPrompt key={unknown} word={unknown} moduleId={MODULE_ID} compact />}
            {/* The keys stay away until a bank is tapped: coming back on blur, they would push "Send" from under the finger. */}
            <div onFocus={() => setWriting(true)}>
              <TextArea label="A note for the far bank (optional)" value={note} onChange={setNote} maxLength={NOTE_MAX} minRows={2} showCount placeholder={`Waits under the last stone for ${partner.name}`} />
            </div>
          </div>
        </div>
        <div className="mx-auto w-full max-w-lg flex-none border-t border-line pt-2">
          <DictNote status={status} retry={retry} />
          <div className="px-3 pb-2"><Button block loading={busy} disabled={!ready || full} onClick={() => void send()}>Send to {partner.name}</Button></div>
          {!writing && <LetterKeyboard onKey={type} onBackspace={erase} onEnter={() => setAt(at === 'near' ? 'far' : 'near')} enterLabel="Other bank" />}
        </div>
      </div>
    </Screen>
  );
}

export function Write({ stream }: { stream: Stream }) {
  const nav = useNav();
  if (stream.partner) return <Form stream={stream} partner={stream.partner} />;
  return <Screen title="Write a crossing" back={() => nav.go('/')}><PartnerGate title="Two otters needed" body="A written crossing wants somebody to cross it." /></Screen>;
}
