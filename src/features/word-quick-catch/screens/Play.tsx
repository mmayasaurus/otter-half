// The playing face (spec 3.4 b): one letter, one field, six categories. Shared by casts and practice.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, IconButton, Screen, TextField, confirmDialog, cx, toast } from '@/core/ui';
import { RoundTimer, wordFx } from '@/kits/word-play-kit';
import { ANSWER_MAX, CATS_PER_ROUND, DRAFT_SAVE_MS, TIME_UP_MS } from '../config';
import { t } from '../data/strings';
import { allLetter, onLetter, tidy, wordsOf } from '../logic/answers';
import { LetterPebble } from '../parts/bits';

type PipState = 'empty' | 'on' | 'off';
const PIP_WORD = (state: PipState, letter: string): string => (state === 'empty' ? 'empty' : state === 'on' ? 'answered' : `doesn't start with ${letter.toUpperCase()}`);
const HATCH = 'repeating-linear-gradient(135deg, var(--oh-warn) 0 3px, transparent 3px 6px)';

function Pips({ states, at, letter, onPick }: { states: readonly PipState[]; at: number; letter: string; onPick: (i: number) => void }) {
  const still = useReducedMotion();
  return (
    <div className="flex flex-1 justify-between" role="group" aria-label="Categories">
      {states.map((state, i) => (
        <motion.button
          key={i} type="button" aria-label={`Category ${i + 1}: ${PIP_WORD(state, letter)}`} aria-current={i === at ? 'step' : undefined}
          className="relative grid h-11 min-w-0 flex-1 place-items-center"
          initial={still ? { opacity: 0 } : { y: -18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: still ? 0 : i * 0.04, duration: 0.25 }}
          onPointerDown={(e) => e.preventDefault()} onClick={() => onPick(i)}
        >
          <motion.span
            key={state} initial={still || state !== 'on' ? false : { scale: 1.7 }} animate={{ scale: 1 }} transition={{ duration: 0.3 }}
            className={cx('block size-4.5 rounded-pill border-2', state === 'on' ? 'border-tone bg-tone' : state === 'off' ? 'border-warn' : 'border-ink-3', i === at && 'outline-3 outline-offset-2 outline-primary')}
            style={state === 'off' ? { backgroundImage: HATCH } : undefined}
          />
        </motion.button>
      ))}
    </div>
  );
}

export interface PlayProps {
  title: string;
  letter: string;
  cats: readonly string[];
  /** 0 = no clock. */
  endsAt: number;
  totalMs: number;
  draft: readonly string[];
  /** The page may close at any moment: called on every move, on hiding, and every few seconds of typing. */
  onDraft?: (draft: readonly string[]) => void;
  onReel: (draft: readonly string[]) => Promise<void> | void;
}

export function Play({ title, letter, cats, endsAt, totalMs, draft, onDraft, onReel }: PlayProps) {
  const nav = useNav();
  const still = useReducedMotion();
  const L = letter.toUpperCase();
  const [answers, setAnswers] = useState<readonly string[]>(() => Array.from({ length: CATS_PER_ROUND }, (_, i) => draft[i] ?? ''));
  const [at, setAt] = useState(() => Math.max(0, answers.findIndex((a) => tidy(a) === '')));
  const [stage, setStage] = useState<'typing' | 'time' | 'sealing'>('typing');
  const field = useRef<HTMLInputElement>(null);
  const latest = useRef({ answers, onDraft, onReel });
  useEffect(() => {
    latest.current = { answers, onDraft, onReel };
  });

  // The stored draft can be newer than the one I started from: the cache was a step behind, or I typed on another device.
  // Whatever I have not touched since then follows it.
  const known = useRef(draft);
  useEffect(() => {
    const before = known.current;
    known.current = draft;
    const mine = latest.current.answers;
    const merged = mine.map((a, i) => (a === (before[i] ?? '') ? draft[i] ?? a : a));
    if (merged.every((a, i) => a === mine[i])) return;
    setAnswers(merged);
    if (mine.every((a, i) => a === (before[i] ?? ''))) setAt((now) => (tidy(merged[now]!) === '' ? now : Math.max(0, merged.findIndex((a) => tidy(a) === ''))));
  }, [draft]);

  const text = tidy(answers[at]!);
  const on = text !== '' && onLetter(text, letter);
  const bonus = on && allLetter(text, letter);
  const states = answers.map((a): PipState => (tidy(a) === '' ? 'empty' : onLetter(a, letter) ? 'on' : 'off'));
  const filled = states.filter((s) => s !== 'empty').length;

  // Drafts
  const saved = useRef(answers);
  const save = useCallback(() => {
    const now = latest.current;
    if (saved.current === now.answers) return;
    saved.current = now.answers;
    now.onDraft?.(now.answers);
  }, []);
  useEffect(() => {
    const timer = setInterval(save, DRAFT_SAVE_MS);
    const hidden = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', save);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [save]);
  useEffect(save, [at, save]);

  // One small sound the first time an answer lands on the letter, one more the first time it earns the bonus.
  const cheered = useRef(new Set<string>());
  useEffect(() => {
    const once = (key: string, play: () => void) => {
      if (cheered.current.has(key)) return;
      cheered.current.add(key);
      play();
    };
    if (on) once(`${at}`, () => wordFx.accept(3));
    if (bonus) once(`${at}+`, () => sfx.play('pop', { pitch: 1.3 }));
  }, [at, on, bonus]);

  const move = (to: number) => {
    setAt(to);
    field.current?.focus({ preventScroll: true });
  };
  const next = () => {
    haptics.tap();
    if (at < CATS_PER_ROUND - 1) return move(at + 1);
    const empty = states.indexOf('empty');
    if (empty >= 0) move(empty);
  };

  // The clock can run out behind the question "Reel in with 4 of 6?".
  const stageNow = useRef(stage);
  useEffect(() => {
    stageNow.current = stage;
  });
  const reel = async () => {
    setStage('sealing');
    try {
      await latest.current.onReel(latest.current.answers);
    } catch (error) {
      console.warn('word-quick-catch: net not handed in', error);
      toast('That net slipped. It is safe here, so give it another go.', { tone: 'warn' });
      setStage('typing');
    }
  };
  const reelEarly = async () => {
    if (stage !== 'typing') return;
    if (filled < CATS_PER_ROUND) {
      const ok = await confirmDialog({ title: t('play.confirm', { n: filled }), body: t('play.confirmBody'), confirmLabel: t('btn.reel'), cancelLabel: t('btn.keepFishing') });
      if (stageNow.current !== 'typing') return; // the clock settled it meanwhile
      if (!ok) return field.current?.focus({ preventScroll: true });
    }
    haptics.medium();
    await reel();
  };
  const timeUp = () => {
    if (stageNow.current !== 'typing') return;
    setStage('time');
    haptics.heavy();
    setTimeout(() => void reel(), TIME_UP_MS);
  };

  const hold = (e: { preventDefault: () => void }) => e.preventDefault(); // the field keeps the focus, so the keyboard stays up
  const locked = stage !== 'typing';
  const hint = text === '' ? t('play.start', { L }) : !on ? t('play.needs', { L }) : bonus ? t(wordsOf(text).length === 2 ? 'play.bonusTwo' : 'play.bonus', { L }) : '';

  return (
    <Screen
      title={title} hideHeader scroll={false} padded={false} bodyClassName="flex flex-col"
      footer={
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <IconButton label="Previous category" icon={ChevronLeft} variant="soft" disabled={locked || at === 0} onPointerDown={hold} onClick={() => move(at - 1)} />
            <TextField
              ref={field} className="min-w-0 flex-1" label={cats[at]!} hideLabel aria-describedby="wqc-hint"
              value={answers[at]!} disabled={locked} maxLength={ANSWER_MAX} autoFocus
              onChange={(v) => setAnswers((all) => all.map((a, i) => (i === at ? v : a)))} onSubmit={next}
              autoCapitalize="sentences" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="next"
              placeholder={`${L}…`}
            />
            <IconButton label="Next category" icon={ChevronRight} variant="tone" disabled={locked} onPointerDown={hold} onClick={next} />
          </div>
          <Button block variant={filled === CATS_PER_ROUND ? 'primary' : 'secondary'} icon="🎣" loading={stage === 'sealing'} disabled={locked} onPointerDown={hold} onClick={() => void reelEarly()}>{t('btn.reel')}</Button>
        </div>
      }
    >
      <header className="flex-none bg-tone-soft px-3 pt-safe-2 pb-1">
        <div className="mx-auto max-w-lg">
          <h1 className="sr-only">{title}</h1>
          <div className="flex items-center gap-2">
            <IconButton label="Back" icon={ArrowLeft} onClick={nav.back} />
            <LetterPebble letter={letter} faceUp flip />
            <div className="flex min-w-0 flex-1 justify-end">
              <RoundTimer endsAt={endsAt} totalMs={endsAt > 0 ? totalMs : undefined} warnAt={10} calm={endsAt === 0} onExpire={timeUp} onFinish={() => void reelEarly()} />
            </div>
          </div>
          <Pips states={states} at={at} letter={letter} onPick={(i) => !locked && move(i)} />
        </div>
      </header>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="flex h-full overflow-y-auto px-4 py-3">
          <motion.div
            key={at} className="m-auto w-full max-w-lg rounded-card border border-line bg-surface p-4 text-center shadow-card"
            initial={still ? { opacity: 0 } : { opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: still ? 0.12 : 0.22, ease: 'easeOut' }}
          >
            <p className="nums text-sm font-bold text-ink-2">{at + 1} of {CATS_PER_ROUND}</p>
            <p className="mt-1 font-display text-2xl leading-tight font-bold text-balance text-ink">{cats[at]}</p>
            <p id="wqc-hint" className={cx('mt-2 min-h-[1lh] text-sm font-bold', bonus ? 'text-good' : text !== '' && !on ? 'text-warn' : 'text-ink-3')}>
              {hint && <motion.span key={hint} className="inline-block" initial={bonus && !still ? { x: 16, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }}>{hint}</motion.span>}
            </p>
          </motion.div>
        </div>
        {stage === 'time' && (
          <motion.div
            className="absolute inset-0 grid place-items-center bg-tone text-tone-ink"
            initial={still ? { opacity: 0 } : { y: '100%' }} animate={{ y: 0, opacity: 1 }} transition={{ duration: still ? 0.15 : 0.35, ease: 'easeOut' }}
          >
            <p role="status" className="font-display text-5xl font-bold">{t('play.time')}</p>
          </motion.div>
        )}
      </div>
    </Screen>
  );
}
