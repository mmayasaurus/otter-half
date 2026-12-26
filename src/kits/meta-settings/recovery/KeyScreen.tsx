// My Raft key: make it, look at it, replace it (spec 4.4).
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Volume2 } from 'lucide-react';
import { LABEL } from '@/core/copy';
import { Button, confirmDialog, toast } from '@/core/ui';
import { sfx, useReducedMotion } from '@/core/fx';
import { useConnection } from '@/core/sdk';
import { go } from '@/core/nav';
import { HoldButton, InfoNote } from '../sections/rows';
import { str } from '../strings';
import { LockerPage } from '../screens/LockerPage';
import { Qr } from './Qr';
import { useRaftKey, useRaftKeyStatus } from './key';
import { keyQrPayload, checkQuestions, type CheckQuestion } from './words';

const HIDE_AFTER_MS = 10_000;

function Words({ words, arriving }: { words: readonly string[]; arriving: boolean }): ReactElement {
  useEffect(() => {
    if (arriving) words.forEach((_, i) => sfx.play('tick', { volume: 0.35, delay: i * 0.08 }));
  }, [arriving, words]);
  return (
    <ol className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2">
      {words.map((word, i) => (
        <li
          key={word + i} style={{ ['--i' as string]: i }}
          className={`flex items-baseline gap-2 rounded-control bg-surface-2 px-3 py-3 ${arriving ? 'lk-word' : ''}`}
        >
          <span className="nums text-sm text-ink-2">{i + 1}</span>
          <span className="font-display text-xl">{word}</span>
        </li>
      ))}
    </ol>
  );
}

/** Speaks only when asked, through the phone's own voice. */
function ReadAloud({ words }: { words: readonly string[] }): ReactElement | null {
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  if (!('speechSynthesis' in window)) return null;
  const read = () => {
    speechSynthesis.cancel();
    const line = new SpeechSynthesisUtterance(words.join('. '));
    line.lang = 'en';
    line.rate = 0.8;
    speechSynthesis.speak(line);
  };
  return <Button variant="ghost" icon={Volume2} onClick={read}>{str('key.aloud')}</Button>;
}

function Check({ words, onDone }: { words: readonly string[]; onDone(): void }): ReactElement | null {
  const [questions, setQuestions] = useState<CheckQuestion[]>([]);
  const [at, setAt] = useState(0);
  const [missed, setMissed] = useState(false);
  useEffect(() => {
    void import('../content/keywords').then(({ KEYWORDS }) => setQuestions(checkQuestions(words, KEYWORDS)));
  }, [words]);
  if (questions.length === 0) return null;
  const q = questions[at];
  if (!q) return <InfoNote tone="calm">{str('key.check.ok')}</InfoNote>;
  const answer = (choice: string) => {
    if (choice !== words[q.position]) {
      setMissed(true);
      return;
    }
    sfx.play('tick', { volume: 0.5 });
    setMissed(false);
    setAt(at + 1);
  };
  return (
    <section className="mt-6 rounded-card border border-line bg-surface p-4">
      <h2 className="text-lg">{str('key.check.title')}</h2>
      <p className="mt-1">{str('key.check', { n: q.position + 1 })}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {q.choices.map((choice) => (
          <Button key={`${at}${choice}`} variant="secondary" onClick={() => answer(choice)}>{choice}</Button>
        ))}
      </div>
      <p role="status" className="mt-2 min-h-6 text-sm text-ink-2">{missed ? str('key.check.no') : ''}</p>
      <Button variant="ghost" size="sm" onClick={onDone}>{LABEL.notNow}</Button>
    </section>
  );
}

export default function KeyScreen(): ReactElement {
  const { available } = useRaftKeyStatus();
  const { online } = useConnection();
  const key = useRaftKey();
  const still = useReducedMotion();
  const [shown, setShown] = useState(false);
  /** The words this visit made: shown straight away, before the phone has read them back. */
  const [fresh, setFresh] = useState<string[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const hide = () => {
      setShown(false);
      setFresh(null);
    };
    const onHide = () => document.visibilityState === 'hidden' && hide();
    window.addEventListener('blur', hide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('blur', hide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  useEffect(() => {
    if (!available) go('/settings/recovery', { replace: true });
  }, [available]);

  const words = fresh ?? key.wordsOnThisPhone;
  const open = shown || fresh !== null;
  const make = async (replacing: boolean) => {
    if (replacing && !(await confirmDialog({ title: str('key.replace.title'), body: str('key.replaceWarn'), confirmLabel: str('key.replace') }))) return;
    setBusy(true);
    setFailed(false);
    try {
      setFresh(await key.make());
      setChecking(true);
    } catch (err) {
      console.warn('[meta-settings] Raft key', err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const reveal = () => {
    setShown(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(false), HIDE_AFTER_MS);
  };
  const copy = async () => {
    if (!words) return;
    try {
      await navigator.clipboard.writeText(words.join(' '));
      toast(str('key.copied'));
    } catch {
      toast(str('key.copy.failed'), { tone: 'warn' });
    }
  };

  const makeButton = (replacing: boolean, quiet: boolean) => (
    <Button block variant={quiet ? 'ghost' : 'primary'} loading={busy} disabled={!online || !available} onClick={() => void make(replacing)}>
      {busy ? str('key.making') : str(replacing ? 'key.new' : 'key.make')}
    </Button>
  );
  return (
    <LockerPage title={str('key.title')}>
      <p className="mb-5 text-ink-2">{str('key.why')}</p>
      {words ? (
        <>
          {open ? (
            <div className="flex flex-col gap-5">
              <Words words={words} arriving={fresh !== null && !still} />
              <figure className="text-center">
                <Qr value={keyQrPayload(window.location.origin, words)} label={str('key.qr')} />
                <figcaption className="mt-2 text-sm text-ink-2">{str('key.qr')}</figcaption>
              </figure>
            </div>
          ) : (
            <p className="rounded-card bg-surface-2 px-4 py-6 text-center text-ink-2">{str('key.hidden')}</p>
          )}
          {fresh && checking && <Check words={words} onDone={() => setChecking(false)} />}
          <div className="mt-5 flex flex-col gap-2">
            {!open && <HoldButton label={str('key.show')} holdMs={600} onConfirm={reveal} />}
            <Button block variant="secondary" onClick={() => void copy()}>{str('key.copy')}</Button>
            <ReadAloud words={words} />
            {makeButton(true, true)}
          </div>
          <InfoNote>{str('key.keep')}</InfoNote>
        </>
      ) : key.has ? (
        <>
          <p className="mb-5 rounded-card bg-surface-2 px-4 py-4">{str('key.elsewhere')}</p>
          {makeButton(true, false)}
        </>
      ) : (
        makeButton(false, false)
      )}
      {failed && <p role="alert" className="mt-3 lk-clay">{str('key.failed')}</p>}
      {!online && <InfoNote>{str('offline.needs')}</InfoNote>}
    </LockerPage>
  );
}
