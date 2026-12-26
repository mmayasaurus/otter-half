// Code: find the hidden word from letter marks (spec 3.3 and 4.3).
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { LetterKeyboard, MarkLegend, mergeKeyMarks, useWordEntry, WordRow, WordToastHost } from '@/kits/word-play-kit';
import { BiteFrame, type BiteRoom } from './BiteFrame';
import { LINES } from './content';
import { codeMarks } from './Paths';
import { codeGiveUp, codeStep } from './reducers';
import { codeDrops, codeGuesses, MODULE } from './rules';

/** Eight rows, or a short phone, need the small tiles. */
function useShortScreen(): boolean {
  const [short, setShort] = useState(() => window.innerHeight < 700);
  useEffect(() => {
    const measure = () => setShort(window.innerHeight < 700);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  return short;
}

export function CodeBite({ room }: { room: BiteRoom<'code'> }): ReactElement {
  const { table, dict, run, update, mode } = room;
  const { len, answer } = table.code;
  const still = useReducedMotion();
  const short = useShortScreen();
  const guesses = useMemo(() => run?.guesses ?? [], [run]);
  const marks = useMemo(() => codeMarks(guesses, answer), [guesses, answer]);
  // Rows whose marks have finished washing in. The key colours and the end panel wait for them; typing does not.
  const [shown, setShown] = useState(guesses.length);
  const over = run?.endedAt !== undefined;
  const [readOnly] = useState(over);
  const settled = shown >= guesses.length;

  const entry = useWordEntry(dict, { minLength: len, maxLength: len, seen: new Set(guesses) }, {
    moduleId: MODULE, maxLength: len, recordFinds: mode === 'scored',
    messages: { 'too-short': `Needs ${len} letters`, repeat: LINES.guessRepeat },
    onAccept: ({ word }) => update((before) => codeStep(before, word, now(), table.code).state),
  });

  const landed = (row: number): void => {
    setShown((n) => Math.max(n, row + 1));
    if (guesses[row] === answer) {
      sfx.play('success');
      haptics.success();
      celebrate('shells');
    }
  };

  const rows = codeGuesses(len);
  const size = rows >= 8 || short ? 'sm' : 'md';
  const last = shown > 0 ? guesses[shown - 1] : undefined;
  const keyMarks = mergeKeyMarks(guesses.slice(0, shown), marks.slice(0, shown));
  return (
    <BiteFrame
      bite="code" room={room} readOnly={readOnly}
      drops={over && settled ? codeDrops(len, guesses.length, run.solved === true) : null}
      onGiveUp={() => update((before) => codeGiveUp(before, now()))}
      input={
        <div className="relative flex flex-col gap-2">
          <MarkLegend variant="compact" />
          <WordToastHost />
          <LetterKeyboard
            onKey={entry.type} onBackspace={entry.backspace} onClear={entry.clear} onEnter={() => entry.submit()}
            keyMarks={keyMarks} disabled={over}
          />
        </div>
      }
    >
      <ol className="mx-auto my-auto flex w-full max-w-90 flex-col gap-1.5" aria-label={`${rows} guesses`}>
        {Array.from({ length: rows }, (_, i) => {
          const guess = guesses[i];
          const typing = !over && i === guesses.length;
          const won = guess === answer && i < shown && !readOnly;
          return (
            <motion.li key={i} animate={won && !still ? { y: [0, -14, 3, 0] } : { y: 0 }} transition={{ duration: 0.55 }}>
              <WordRow
                length={len} size={size} letters={[...(guess ?? (typing ? entry.value : ''))]} marks={guess ? marks[i] : undefined}
                active={typing} shake={typing ? entry.shakeKey : false} onRevealDone={() => landed(i)}
              />
            </motion.li>
          );
        })}
      </ol>
      <p className="sr-only" aria-live="polite">
        {last && !readOnly ? [...last].map((ch, i) => `${ch.toUpperCase()} ${marks[shown - 1]![i]}`).join(', ') : ''}
      </p>
    </BiteFrame>
  );
}
