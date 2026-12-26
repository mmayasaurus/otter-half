// Playing under Tideline (spec 3.3). It is given a board and callbacks, so notes and solo lines share it.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useQuietScreen } from '@/core/keepsakes';
import { Screen } from '@/core/ui';
import { LetterKeyboard, useHowTo } from '@/kits/word-play-kit';
import type { Mark } from '@/kits/word-kit';
import { hashSeed } from '@/kits/word-kit';
import { readAll, tideWords } from '../cells';
import { MISS_LINES, TIDE_LINES, fill, t, timesWord } from '../copy';
import { MODULE_ID, TIDE_MARKS, letterSlots, tideState } from '../rules';
import type { TideInput } from '../rules';
import { Beach } from './Beach';
import type { Flag } from './Beach';
import { HelpSheet, HowTo, OfflineChip, PlayMenu, useCompact, useMoment } from './common';
import type { LetGo, OtterHelp } from './common';
import { InkNote } from './InkNote';

export interface TidePlayProps {
  title: string;
  subtitle?: string;
  input: TideInput;
  caps: readonly number[];
  /** the note or line: both devices of a solver hear the same lines */
  seed: string;
  hint?: string;
  flag: Flag;
  otter: OtterHelp;
  letGo: LetGo;
  onGuess: (letter: string) => void;
  /** something between the beach and the paper: a gift */
  extra?: ReactNode;
  /** a first opening: a blot spreads and leaves the blanks behind */
  arriving?: boolean;
}

const noop = () => undefined;

export function TidePlay({ title, subtitle, input, caps, seed, hint, flag, otter, letGo, onGuess, extra, arriving }: TidePlayProps) {
  useQuietScreen();
  const state = useMemo(() => tideState(input), [input]);
  const { open, misses, marks, status } = state;
  const words = useMemo(() => tideWords(input.sealed, caps, open), [input.sealed, caps, open]);
  const [calm] = useState<ReadonlySet<string>>(() => new Set(open));
  const compact = useCompact();
  const howTo = useHowTo(`${MODULE_ID}.tide`);
  const [help, setHelp] = useState(false);
  const [line, say] = useMoment();
  const [lookAt, setLookAt] = useState<string | null>(null);
  const [lastMiss, setLastMiss] = useState(false);
  const over = status !== 'playing';

  // One place for every way a letter arrives: a guess, a gift, the otter, my other phone.
  const before = useRef({ open, marks });
  const speak = useRef(say);
  useEffect(() => {
    speak.current = say;
  });
  useEffect(() => {
    const was = before.current;
    before.current = { open, marks };
    const found = [...open].filter((ch) => !was.open.has(ch));
    if (found.length > 0) {
      const n = letterSlots(input.sealed).get(found[0])?.length ?? 0;
      for (let i = 0; i < Math.min(n, 5); i++) sfx.play('pop', { pitch: 1 + i * 0.09, delay: i * 0.05 });
      if (n >= 4) sfx.play('splash', { volume: 0.25, delay: 0.2 });
      haptics.light();
      speak.current(t('found', { l: found.map((ch) => ch.toUpperCase()).join(', '), n: timesWord(n) }));
      setLastMiss(false);
    } else if (marks > was.marks) {
      const letter = misses[misses.length - 1];
      sfx.play('slide');
      haptics.medium();
      const quip = MISS_LINES[hashSeed(seed, letter) % MISS_LINES.length];
      speak.current(fill(quip, { l: letter.toUpperCase() }));
      setLastMiss(true);
    }
  }, [open, marks, misses, input.sealed, seed]);

  const keyMarks = useMemo(() => {
    const all: Record<string, Mark> = {};
    for (const ch of open) all[ch] = 'anchored';
    for (const ch of misses) all[ch] = 'gone';
    return all;
  }, [open, misses]);
  const disabled = useMemo(() => [...open, ...Object.keys(input.tries)], [open, input.tries]);
  const tideText = t('tide', { n: marks, max: TIDE_MARKS });

  return (
    <Screen
      title={title} subtitle={subtitle} scroll={false} padded={false}
      actions={<><OfflineChip /><PlayMenu onHelp={() => setHelp(true)} onHowTo={howTo.show} letGo={letGo} /></>}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <Beach marks={marks} flag={flag} compact={compact} lookAt={lookAt} mood={status === 'solved' ? 'sheepish' : lastMiss ? 'pleased' : 'idle'} />
        <p className="flex min-h-9 flex-none flex-wrap items-baseline gap-x-2 border-b border-line bg-surface px-4 py-1.5 leading-6">
          <span className="nums font-bold text-ink">{tideText}</span>
          <span className="min-w-0 text-sm text-ink-2">{line ?? TIDE_LINES[marks]}</span>
        </p>
        <p className="sr-only" role="status">{line && `${line} ${tideText}.`}</p>
        <div className="sq-paper relative min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {/* A short note sits in the middle of its paper, a long one scrolls. */}
          <div className="flex min-h-full flex-col justify-center">
            {extra && <div className="mb-3">{extra}</div>}
            <InkNote words={words} layout="tide" label={t('note')} calm={calm} />
            {hint && <p className="mt-4 text-sm font-bold text-ink-2">{t('hintLine', { h: hint })}</p>}
            {misses.length > 0 && (
              <p className="mt-2 text-sm text-ink-2">
                {t('notIn', { l: '' })}<s className="font-bold tracking-widest">{misses.map((ch) => ch.toUpperCase()).join(', ')}</s>
              </p>
            )}
          </div>
          {arriving && <span className="sq-blot pointer-events-none absolute inset-6 rounded-[45%_55%_60%_40%/55%_45%_55%_45%] bg-ink" aria-hidden="true" />}
          {status === 'solved' && <span className="sq-drain absolute inset-0 bg-gradient-to-b from-transparent to-pearl-soft" aria-hidden="true" />}
        </div>
        <LetterKeyboard
          onKey={(ch) => { setLookAt(ch); onGuess(ch); }} onEnter={noop} onBackspace={noop} enterDisabled
          keyMarks={keyMarks} disabledKeys={disabled} disabled={over} captureHardware={!help && !howTo.open}
        />
      </div>
      <HelpSheet open={help} onClose={() => setHelp(false)} otter={otter} onRead={() => `${readAll(words, 'tide')} ${tideText}.`} />
      <HowTo seal="tide" open={howTo.open} onClose={howTo.hide} />
    </Screen>
  );
}
