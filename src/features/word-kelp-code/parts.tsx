// Pieces shared by Crack and Practice: the board you type on, its counter, the kelp around it and the small notices.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { WifiOff } from 'lucide-react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useConnection } from '@/core/sdk';
import { Badge, Button, Card, cx } from '@/core/ui';
import { matchesSealed, useDictionary } from '@/kits/word-kit';
import type { SealedWord, Word } from '@/kits/word-kit';
import { HowToSheet, LetterKeyboard, WordRow, mergeKeyMarks, useWordEntry, useWordToast } from '@/kits/word-play-kit';
import { HOW_TO, fill, rowQuip, t } from './copy';
import { MODULE_ID } from './game';
import { MAX_GUESSES, holdCourseBreak } from './rules';
import type { BoardView, Row } from './rules';

/** How long a finished board stays on screen before the next view takes over. */
const LINGER_MS = 2200;

export function OfflineChip() {
  const { online } = useConnection();
  return online ? null : <Badge icon={WifiOff} tone="warn">{t('offline')}</Badge>;
}

/** Why Enter is resting: the dictionary is on its way, or could not be fetched. */
export function DictNote({ status, retry }: { status: 'loading' | 'ready' | 'error'; retry: () => void }) {
  if (status === 'ready') return null;
  if (status === 'loading') return <p role="status" className="animate-pulse py-1 text-center text-sm text-ink-2 motion-reduce:animate-none">{t('dictLoading')}</p>;
  return (
    <Card variant="flat" padded="sm" className="mx-3 my-1 flex items-center gap-3">
      <p role="alert" className="min-w-0 flex-1 text-sm text-ink">{t('dictError')}</p>
      <Button size="sm" variant="secondary" onClick={retry}>{t('retry')}</Button>
    </Card>
  );
}

export function Pips({ used, holdCourse }: { used: number; holdCourse: boolean }) {
  const left = MAX_GUESSES - used;
  return (
    <div className="flex min-h-8 flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3">
      <span className="flex gap-1" aria-hidden="true">
        {Array.from({ length: MAX_GUESSES }, (_, i) => (
          <span key={i} className={cx('size-2.5 rounded-full border-2 transition-colors', i < used ? 'border-primary bg-primary' : 'border-ink-3')} />
        ))}
      </span>
      <span className="nums text-sm font-bold text-ink-2">{left === 1 ? t('lastOne') : t('left', { n: left })}</span>
      {holdCourse && <Badge icon="⚓">{t('holdCourse')}</Badge>}
    </div>
  );
}

function Frond({ side, gone, still }: { side: 'left' | 'right'; gone: boolean; still: boolean }) {
  return (
    <svg className="kc-frond" data-side={side} data-gone={gone} viewBox="0 0 26 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <g className={still ? undefined : 'kc-sway'} fill="none" stroke="currentColor" strokeLinecap="round">
        <path d="M13 300C6 250 20 205 12 155S19 60 13 8" strokeWidth="4" />
        <path d="M12 262c-8-3-11-10-10-19M14 222c8-3 11-10 10-19M12 178c-8-3-11-10-10-19M14 132c8-3 11-10 10-19M13 88c-8-3-11-10-10-19M14 46c7-3 9-9 8-16" strokeWidth="6" />
      </g>
    </svg>
  );
}

const spokenRow = (row: Row, index: number): string =>
  `Guess ${index + 1}: ${[...row.word].map((ch, i) => `${ch.toUpperCase()} ${row.marks[i]}`).join(', ')}`;

export interface PlayBoardProps {
  sealed: SealedWord;
  board: BoardView;
  holdCourse: boolean;
  onGuess: (word: Word) => void;
}

/** The board, its counter and the keyboard. Guesses are checked here; storing them is the caller's business. */
export function PlayBoard({ sealed, board, holdCourse, onGuess }: PlayBoardProps) {
  const { rows, status } = board;
  const length = sealed.n;
  const still = useReducedMotion();
  const { dict, status: dictStatus, retry } = useDictionary();
  const toast = useWordToast();
  // Rows that were here when the screen opened are simply shown; later ones wash in.
  const [before] = useState(rows.length);
  const [settled, setSettled] = useState(rows.length);
  const [ruleShake, setRuleShake] = useState(0);
  const [heard, setHeard] = useState('');
  const open = status === 'open';
  const calm = settled >= rows.length;

  const seen = useMemo(() => new Set(rows.map((r) => r.word)), [rows]);
  const entry = useWordEntry(dict, { minLength: length, maxLength: length, seen }, {
    moduleId: MODULE_ID,
    maxLength: length,
    messages: { 'too-short': t('needsLetters', { n: length }), repeat: t('repeat') },
    onAccept: ({ word }) => onGuess(word),
  });
  const { value } = entry;

  const submit = () => {
    if (!open) return;
    if (value.length === length && !seen.has(value)) {
      const broken = holdCourse ? holdCourseBreak(rows, value) : null;
      if (broken) {
        toast.say('rule', t('holdCourseBreak', { letter: broken.letter.toUpperCase(), n: broken.pos + 1 }));
        setRuleShake((n) => n + 1);
        return;
      }
      // The answer is always a legal guess, even a Raft word that has since left the lexicon.
      if (matchesSealed(sealed, value)) {
        onGuess(value);
        entry.clear();
        return;
      }
    }
    entry.submit();
  };

  const rowDone = (index: number) => {
    setSettled((n) => Math.max(n, index + 1));
    setHeard(spokenRow(rows[index], index));
    if (index !== rows.length - 1) return;
    if (status === 'cracked') {
      sfx.play('success');
      haptics.success();
      celebrate('stars');
    } else if (status === 'washed') sfx.play('splash');
  };

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [rows.length, still]);

  const shown = rows.slice(0, settled);
  const marks = mergeKeyMarks(shown.map((r) => r.word), shown.map((r) => r.marks));
  const last = calm ? rows[rows.length - 1] : undefined;
  const quip = last ? rowQuip(last.marks, rows.length, MAX_GUESSES - rows.length) : null;
  const size = rows.length > 5 ? 'sm' : 'md';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1">
        <Frond side="left" gone={status === 'cracked' && calm} still={still} />
        <Frond side="right" gone={status === 'cracked' && calm} still={still} />
        <div className="absolute inset-0 overflow-y-auto overscroll-contain px-9">
          <div className={cx('mx-auto flex min-h-full max-w-80 flex-col justify-center gap-1.5 py-2', status === 'washed' && calm && 'kc-sink')}>
            {rows.map((row, i) => (
              <div key={i} className={cx(!still && status === 'cracked' && calm && i === rows.length - 1 && i >= before && 'kc-wave')}>
                <WordRow
                  length={length} letters={[...row.word]} marks={row.marks} size={size}
                  reveal={i >= before ? 'mount' : false} onRevealDone={() => rowDone(i)}
                />
              </div>
            ))}
            {open && <WordRow length={length} letters={[...value]} active size={size} shake={entry.shakeKey + ruleShake} />}
            <p className="min-h-6 text-center text-sm text-balance text-ink-2">{quip}</p>
            <div ref={end} />
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{heard}</p>
      <Pips used={rows.length} holdCourse={holdCourse} />
      <DictNote status={dictStatus} retry={retry} />
      <LetterKeyboard
        onKey={entry.type} onEnter={submit} onBackspace={entry.backspace} onClear={entry.clear}
        keyMarks={marks} disabled={!open} enterDisabled={!dict}
      />
    </div>
  );
}

/** True while a board that was open when the screen appeared should stay on view after it closed. */
export function useLinger(open: boolean): boolean {
  const [held, setHeld] = useState(open);
  if (open && !held) setHeld(true);
  useEffect(() => {
    if (open || !held) return;
    const timer = setTimeout(() => setHeld(false), LINGER_MS);
    return () => clearTimeout(timer);
  }, [open, held]);
  return held;
}

/** All rows of a finished board. */
export function StaticBoard({ board, length, size = 'sm' }: { board: BoardView; length: number; size?: 'sm' | 'md' }) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      {board.rows.map((row, i) => <WordRow key={i} length={length} letters={[...row.word]} marks={row.marks} reveal={false} size={size} />)}
    </div>
  );
}

export function HowTo({ open, onClose, partnerName }: { open: boolean; onClose: () => void; partnerName: string | null }) {
  const steps = HOW_TO.map((text) => ({ text: fill(text, { partner: partnerName ?? 'your partner' }) }));
  return <HowToSheet title={t('howTo')} steps={steps} open={open} onClose={onClose} legend />;
}

/** A caption with room to breathe, used under finished boards. */
export function Note({ children }: { children: ReactNode }) {
  return <p role="status" className="text-center text-sm text-balance text-ink-2">{children}</p>;
}
