// One word, and the first three things it brings to mind (spec 3.10).
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, TextField, toast } from '@/core/ui';
import { PartyError, useSealedStep } from '@/kits/party-play-kit';
import { PromptCard, SealButton, partySfx } from '@/kits/party-stage-kit';
import { ECHO_WORD_MAX } from '../config';
import { WORD_HINTS, checkWord, cleanWord } from '../logic/echo';

const FIELDS = ['First', 'Second', 'Third'] as const;
/** Room to see that a word is too long, instead of losing its end. */
const TYPE_MAX = ECHO_WORD_MAX + 8;

export function useEchoAnswer(p: {
  sessionId: string; index: number; word: string; onSeal: (words: string[] | null) => void; onUnsealed: () => void;
}): { body: ReactNode; footer: ReactNode } {
  const sealed = useSealedStep<string[]>(p.sessionId, p.index);
  const [words, setWords] = useState<string[]>(['', '', '']);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const { mine } = sealed;
  const shown = mine ? FIELDS.map((_, i) => mine.answer?.[i] ?? '') : words;
  // Against the words before it only, so that the hint sits at the newer of two equal ones.
  const issues = shown.map((w, i) => checkWord(w, p.word, shown.slice(0, i)));
  const kept = shown.map(cleanWord).filter(Boolean);
  const ready = kept.length > 0 && issues.every((i) => i === undefined);

  const seal = (): void => { if (ready) p.onSeal(kept); };
  const unseal = async (): Promise<void> => {
    const before = FIELDS.map((_, i) => mine?.answer?.[i] ?? '');
    try {
      await sealed.unseal();
      setWords(before);
      p.onUnsealed();
    } catch (err) {
      const code = err instanceof PartyError ? err.code : '';
      toast(code === 'offline' ? 'That needs a connection. Try again in a moment.' : 'Sealed for good. Theirs is in too.', { tone: 'warn' });
    }
  };

  const body = (
    <>
      <PromptCard eyebrow="Echo" text={p.word} size="lg" note="First things that surface. Don't overthink it." />
      {mine?.answer === null ? <p className="text-center text-[0.9375rem] text-ink-2">You let this one swim by.</p> : (
        <div className="flex flex-col gap-3">
          {FIELDS.map((label, i) => (
            <TextField key={label} label={label} value={shown[i]!} disabled={Boolean(mine)} maxLength={TYPE_MAX} ref={(el) => { inputs.current[i] = el; }}
              autoCapitalize="off" autoComplete="off" enterKeyHint={i < 2 ? 'next' : 'done'} error={issues[i] ? WORD_HINTS[issues[i]] : undefined}
              onChange={(v) => setWords((l) => l.map((w, k) => (k === i ? v : w)))}
              onSubmit={() => { if (i < 2) inputs.current[i + 1]?.focus(); else if (ready) { seal(); partySfx.seal(); } }} />
          ))}
        </div>
      )}
    </>
  );
  const footer = mine ? (
    <SealButton ready sealed onSeal={() => {}} onUnseal={sealed.canUnseal ? () => void unseal() : undefined}
      labels={{ sealed: sealed.canUnseal ? 'Sealed' : 'Sealed for good.' }} />
  ) : (
    <>
      <SealButton ready={ready} sealed={false} onSeal={seal} labels={{ notReady: kept.length ? 'One of those needs another look' : 'One word is enough' }} />
      <Button variant="ghost" block className="mt-1" onClick={() => p.onSeal(null)}>Skip</Button>
    </>
  );
  return { body, footer };
}
