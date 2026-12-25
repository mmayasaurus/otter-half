// How a bite looks once it is played: drops, guess rows, clocks and chains. Shared by Today, the end of a bite,
// the reveal and the shoreline, so the same thing always looks the same.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Check, Leaf, PawPrint, Undo2 } from 'lucide-react';
import { semitones, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { scoreGuess } from '@/kits/word-kit';
import { ResultGlyphs, WordRow } from '@/kits/word-play-kit';
import { changedAt, clock, TANGLE_CAP_MS } from './rules';
import type { CodeResult, Drops, OpenTable, StonesResult, TangleResult } from './types';

/** Counts from 0 to `total`, one step every `ms`. Starts over when `run` changes; finished at once when `still`. */
export function useSteps(total: number, ms: number, still: boolean, onStep?: (step: number) => void): number {
  const [step, setStep] = useState(still ? total : 0);
  useEffect(() => {
    if (step >= total) return;
    const timer = setTimeout(() => {
      onStep?.(step + 1);
      setStep(step + 1);
    }, ms);
    return () => clearTimeout(timer);
    // `onStep` only makes a sound; it must not restart the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, total, ms]);
  return Math.min(step, total);
}

// ---- drops -----------------------------------------------------------------------------------------------------

const DROP = 'M12 2.5 C12 2.5 4.5 11 4.5 15.2 A7.5 7.5 0 0 0 19.5 15.2 C19.5 11 12 2.5 12 2.5 Z';

function Drop({ full, size, pop, still }: { full: boolean; size: number; pop: boolean; still: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="overflow-visible">
      <path d={DROP} className="fill-surface-2 stroke-ink-3" strokeWidth="1.8" strokeDasharray={full ? undefined : '3 2.4'} />
      {full && (
        <motion.g
          initial={pop ? (still ? { opacity: 0 } : { scale: 0, opacity: 0 }) : false}
          animate={{ scale: 1, opacity: 1 }}
          transition={still ? { duration: 0.2 } : { type: 'spring', stiffness: 460, damping: 15 }}
          style={{ transformBox: 'fill-box', transformOrigin: '50% 80%' }}
        >
          <path d={DROP} className="fill-cove stroke-cove" strokeWidth="1.8" />
          <path d="M8.2 14.6 C8.3 16.8 9.6 18.2 11.4 18.6" className="stroke-surface" strokeWidth="1.7" strokeLinecap="round" fill="none" opacity="0.75" />
        </motion.g>
      )}
    </svg>
  );
}

/** Three drops, filled or hollow. `pour` fills them one at a time with a rising blip. */
export function DropGlyphs({ drops, size = 22, pour = false }: { drops: Drops; size?: number; pour?: boolean }): ReactElement {
  const still = useReducedMotion();
  const shown = useSteps(drops, 240, !pour, (n) => sfx.tone(523 * semitones([0, 0, 4, 7][n] ?? 0), 0.14, { volume: 0.5 }));
  return (
    <span role="img" aria-label={`${drops} of 3 drops`} className="inline-flex gap-0.5">
      {[0, 1, 2].map((i) => <Drop key={i} full={i < shown} size={size} pop={pour} still={still} />)}
    </span>
  );
}

// ---- small tags ------------------------------------------------------------------------------------------------

export function Tag({ icon, children, label }: { icon?: ReactNode; children?: ReactNode; label?: string }): ReactElement {
  return (
    <span
      role={label ? 'img' : undefined} aria-label={label}
      className="inline-flex items-center gap-1 rounded-pill bg-surface-2 px-2 py-0.5 text-sm font-bold text-ink-2 [&_svg]:size-3.5"
    >
      {icon}
      {children}
    </span>
  );
}
export const CalmTag = (): ReactElement => <Tag icon={<Leaf aria-hidden="true" />}>Calm</Tag>;

// ---- Code ------------------------------------------------------------------------------------------------------

export const codeMarks = (guesses: readonly string[], answer: string) => guesses.map((g) => scoreGuess(answer, g));

interface CodePathProps {
  result: CodeResult;
  answer: string;
  /** Letters on the tiles, or marks only. */
  letters: boolean;
  /** Only the first rows; the rest hold their place. */
  rows?: number;
  size?: 12 | 16;
}
export function CodePath({ result, answer, letters, rows = Infinity, size = 16 }: CodePathProps): ReactElement {
  const guesses = result.guesses.slice(0, rows);
  const marks = codeMarks(guesses, answer);
  if (!letters) return <ResultGlyphs rows={marks} size={size} />;
  return (
    <div className="flex w-full max-w-52 flex-col gap-1">
      {guesses.map((guess, i) => <WordRow key={guess} length={answer.length} letters={[...guess]} marks={marks[i]} size="sm" reveal={false} />)}
    </div>
  );
}

// ---- Tangle ----------------------------------------------------------------------------------------------------

export function PawTags({ n, what }: { n: number; what: string }): ReactElement | null {
  if (n === 0) return null;
  return (
    <Tag label={`${n} ${what}${n === 1 ? '' : 's'}`} icon={Array.from({ length: n }, (_, i) => <PawPrint key={i} aria-hidden="true" />)} />
  );
}

/** `at` overrides the time on the clock while it counts up in the reveal. */
export function TanglePath({ result, answer, at, letters = true }: { result: TangleResult; answer: string; at?: number; letters?: boolean }): ReactElement {
  const done = at === undefined || at >= result.ms;
  return (
    <div className="flex flex-col items-center gap-2">
      {!result.calm && (
        <span className="nums font-display text-3xl leading-none font-bold" aria-label={`Time ${clock(result.ms)}`}>
          {clock(Math.min(at ?? result.ms, result.ms))}
        </span>
      )}
      <div className={cx('flex flex-wrap items-center justify-center gap-1.5', !done && 'invisible')}>
        {result.calm && <CalmTag />}
        {!result.solved ? <Tag>left tangled</Tag> : result.ms >= TANGLE_CAP_MS && !result.calm ? <Tag>and then some</Tag> : null}
        <PawTags n={result.nudges} what="nudge" />
        {result.found && letters && <Tag>found {result.found.toUpperCase()}</Tag>}
        {result.found && !letters && <Tag>another word</Tag>}
      </div>
      {result.solved && !result.found && letters && done && (
        <span className="font-display font-bold tracking-wide text-ink-2">{answer.toUpperCase()}</span>
      )}
    </div>
  );
}

// ---- Stones ----------------------------------------------------------------------------------------------------

const PEBBLES = ['58% 42% 55% 45% / 60% 55% 45% 40%', '45% 55% 42% 58% / 52% 60% 40% 48%', '55% 45% 60% 40% / 45% 52% 48% 55%'];

/** One stone. Its changed letter is underlined; the otter's own wears a paw print. */
export function Stone({ word, from, letters = true, paw, end, index, size = 'md' }: {
  word: string; from?: string; letters?: boolean; paw?: boolean; end?: boolean; index: number; size?: 'sm' | 'md';
}): ReactElement {
  const changed = from ? changedAt(from, word) : -1;
  return (
    <span
      className={cx(
        'relative inline-flex items-center justify-center border-2 border-b-4 font-display font-bold tracking-widest uppercase',
        size === 'sm' ? 'min-h-7 min-w-22 px-2.5 text-sm' : 'min-h-10 min-w-30 px-4 text-lg',
        end ? 'border-good bg-good-soft text-ink' : 'border-line-strong bg-surface text-ink',
      )}
      style={{ borderRadius: PEBBLES[index % PEBBLES.length] }}
    >
      <span className="sr-only">{word}</span>
      <span aria-hidden="true" className={cx(!letters && 'invisible')}>
        {[...word].map((ch, i) => (
          <span key={i} className={cx(i === changed && 'text-tone underline decoration-2 underline-offset-4')}>{ch}</span>
        ))}
      </span>
      {paw && (
        <span role="img" aria-label="Otter's stone" className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-pill bg-tone text-tone-ink">
          <PawPrint className="size-3.5" aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

interface StonesPathProps {
  result: StonesResult;
  table: OpenTable['stones'];
  letters: boolean;
  /** Only the first stones, for the reveal. */
  stones?: number;
}
export function StonesPath({ result, table, letters, stones = Infinity }: StonesPathProps): ReactElement {
  const still = useReducedMotion();
  const path = result.path.slice(0, stones);
  const done = stones >= result.path.length;
  return (
    <div className="flex flex-col items-center gap-2">
      <ol className="flex flex-col items-center gap-1">
        {path.map((word, i) => (
          <motion.li key={word} initial={still || stones === Infinity ? false : { y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 480, damping: 20 }}>
            <Stone
              size="sm" word={word} from={path[i - 1] ?? table.start} index={i} letters={letters}
              paw={word === result.otterWord} end={word === table.target}
            />
          </motion.li>
        ))}
      </ol>
      <div className={cx('flex flex-wrap items-center justify-center gap-1.5', !done && 'invisible')}>
        {!result.solved && <Tag>left midstream</Tag>}
        <Tag>{result.laid} laid · par {table.par}</Tag>
        {result.lifts > 0 && <Tag label={`${result.lifts} lifted`} icon={<Undo2 aria-hidden="true" />}>{result.lifts}</Tag>}
        {result.otter && <Tag label="Used the otter's stone" icon={<PawPrint aria-hidden="true" />} />}
      </div>
    </div>
  );
}

export function WaitingCheck(): ReactElement {
  const still = useReducedMotion();
  return (
    <motion.span
      aria-hidden="true" className="grid size-8 place-items-center rounded-pill bg-good-soft text-good"
      animate={still ? undefined : { y: [0, -5, 0] }} transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
    >
      <Check className="size-5" strokeWidth={3} />
    </motion.span>
  );
}
