// "Describe instead": one to three sideways words (spec 4.9).
import { useState } from 'react';
import { Button, TextField } from '@/core/ui';
import { CLUE_WORDS, CLUE_WORD_MAX } from '../config';
import { clueProblems } from '../logic/match';
import type { PickedWord } from '../store/draft';
import type { Frame } from '../ui/Page';
import { WordHeader } from '../ui/WordHeader';

const LABELS = ['First word', 'Second word', 'Third word'];

export function ClueView({ word, initial, frame, sendLabel, locked, onType, onSend, onBack, menu }: {
  word: PickedWord; initial: string[]; frame: Frame; sendLabel: string; locked: boolean;
  onType(words: string[]): void; onSend(words: string[]): Promise<void>; onBack?: () => void; menu?: React.ReactNode;
}) {
  const [words, setWords] = useState(() => Array.from({ length: CLUE_WORDS }, (_, i) => initial[i] ?? ''));
  const [busy, setBusy] = useState(false);
  const problems = clueProblems(words, word.text, word.alts);
  const clue = words.map((w) => w.trim()).filter(Boolean);
  const ready = clue.length > 0 && problems.every((p) => p === null);
  const send = async (): Promise<void> => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      await onSend(clue);
    } finally {
      setBusy(false);
    }
  };
  return frame({
    menu,
    footer: (
      <div className="flex gap-2">
        {!locked && onBack && <Button variant="secondary" onClick={onBack}>Back to words</Button>}
        <Button className="flex-1" size="lg" disabled={!ready} loading={busy} onClick={() => void send()}>{sendLabel}</Button>
      </div>
    ),
    children: (
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <WordHeader word={word} />
        <p className="text-center text-sm font-semibold text-ink-2">Up to three words that hint at it. None of them may be in it.</p>
        {words.map((w, i) => (
          <TextField key={i} label={LABELS[i]!} value={w} maxLength={CLUE_WORD_MAX + 4} autoCapitalize="off" autoComplete="off"
            optional={i > 0} error={problems[i] ?? undefined}
            onChange={(v) => {
              const next = words.map((x, j) => (j === i ? v : x));
              setWords(next);
              onType(next);
            }} />
        ))}
        <button type="submit" hidden />
      </form>
    ),
  });
}
