// One splash from intro to score (spec 3.2). The runner owns the clock and the tape. The state on screen is always
// "every recorded event, then now", so a late event can never upset it; the final score is judged from the tape alone.
// A splash that is interrupted is not continued: its parent gives the runner a new `key` and a new seed.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { semitones, sfx } from '@/core/fx';
import { useMe } from '@/core/sdk';
import { cx } from '@/core/ui';
import type { Seed } from '@/kits/arcade-kit';
import { otterColors, useCalmEffects } from '@/kits/arcade-board-kit';
import { COPY } from '../content/copy';
import { windowFor } from '../logic/ease';
import { judge, tapStamp } from '../logic/judge';
import { TICK } from '../logic/types';
import type { Ease, SplashClock, SplashId, SplashProgress, SplashScore, TapeEvent } from '../logic/types';
import { splashOf } from '../splashes';
import { SplashIntro } from './SplashIntro';
import { LAST_MS, TideClock } from './TideClock';
import type { TideClockHandle } from './TideClock';
import { useAfter, useCountUp, useFrame } from './hooks';

export const INTRO_MS = 2200;
const SKIP_AFTER_MS = 600;
const OUTRO_MS = 700;
/** An event stamp further off than this comes from another clock and is replaced by "now". */
const STAMP_SLACK_MS = 1000;

export type RunnerStage = 'intro' | 'play' | 'outro';

export interface SplashRunnerProps {
  id: SplashId;
  seed: Seed;
  ease: Ease;
  /** When play begins, on the `performance.now()` clock. Left out: 2.2 seconds after the intro appears, or on a tap. */
  zero?: number;
  /** Intro and outro wait. Play cannot wait: the parent washes it out instead. */
  hold?: boolean;
  introExtra?: ReactNode;
  /** Drawn between the tide clock and the playfield. */
  strip?: ReactNode;
  partner?: SplashProgress;
  onStage?: (stage: RunnerStage) => void;
  onProgress?: (progress: SplashProgress) => void;
  /** After the outro. `playMs` is the length of the play phase. */
  onDone: (score: SplashScore, playMs: number) => void;
}

export function SplashRunner({ id, seed, ease, zero, hold = false, introExtra, strip, partner, onStage, onProgress, onDone }: SplashRunnerProps) {
  const def = splashOf(id);
  const { Play } = def;
  const calm = useCalmEffects();
  const me = useMe();
  const prompt = useMemo(() => def.generate(seed), [def, seed]);
  const windowMs = windowFor(def, ease);
  const [stage, setStage] = useState<RunnerStage>('intro');
  const [result, setResult] = useState<{ score: SplashScore; ms: number } | null>(null);
  const [state, setState] = useState<unknown>(() => def.init(prompt));
  const run = useRef({ zero: 0, base: state, shown: state, tape: [] as TapeEvent[], last: 0, over: false, second: 99, p: -1, x: undefined as number | undefined });
  const clockBar = useRef<TideClockHandle>(null);
  const calls = useRef({ onStage, onProgress, onDone });
  useEffect(() => {
    calls.current = { onStage, onProgress, onDone };
  });
  useEffect(() => {
    calls.current.onStage?.(stage);
  }, [stage]);

  const begin = useCallback((at: number) => {
    run.current.zero = at;
    setStage((s) => (s === 'intro' ? 'play' : s));
  }, []);
  useEffect(() => {
    if (stage !== 'intro' || (hold && zero === undefined)) return undefined;
    const timer = setTimeout(() => begin(zero ?? performance.now()), zero === undefined ? INTRO_MS : Math.max(0, zero - performance.now()));
    return () => clearTimeout(timer);
  }, [stage, hold, zero, begin]);
  const canSkip = useAfter(SKIP_AFTER_MS, zero === undefined && !hold) && zero === undefined;

  const clock = useMemo<SplashClock>(() => ({
    now: () => Math.max(0, performance.now() - run.current.zero),
    at: (stamp) => {
      const now = performance.now();
      return (Math.abs(now - stamp) > STAMP_SLACK_MS ? now : stamp) - run.current.zero;
    },
  }), []);

  const show = useCallback((t: number) => {
    const r = run.current;
    r.shown = def.step(prompt, r.base, [Math.max(t, r.last), TICK], ease);
    setState(r.shown);
    const { p, x } = def.progress(prompt, r.shown);
    if (p !== r.p || x !== r.x) {
      r.p = p;
      r.x = x;
      calls.current.onProgress?.({ p, x });
    }
  }, [def, prompt, ease]);

  const record = useCallback((code: number, a?: number, b?: number, stamp = performance.now()) => {
    const r = run.current;
    const t = tapStamp(clock.at(stamp), 0, r.last);
    if (r.over || t >= windowMs) return;
    const event: TapeEvent = b === undefined ? (a === undefined ? [t, code] : [t, code, a]) : [t, code, a ?? 0, b];
    r.last = t;
    r.tape.push(event);
    r.base = def.step(prompt, r.base, event, ease);
    show(Math.floor(clock.now()));
  }, [clock, def, prompt, ease, windowMs, show]);

  useFrame(() => {
    const r = run.current;
    if (r.over) return;
    const now = Math.floor(clock.now());
    show(now);
    const left = windowMs - now;
    clockBar.current?.set(left, windowMs);
    const second = Math.ceil(left / 1000);
    if (left <= LAST_MS && left > 0 && second !== r.second) {
      r.second = second;
      sfx.play('tick', { pitch: semitones(3 - second), volume: 0.7 });
    }
    const end = Math.min(windowMs, def.endsAt(prompt, r.shown, ease) ?? windowMs);
    if (now < end) return;
    r.over = true;
    const score = judge(def, prompt, r.tape, ease, end);
    calls.current.onProgress?.({ p: 100, x: r.x });
    sfx.play('whoosh', { volume: 0.5 });
    setResult({ score, ms: end });
    setStage('outro');
  }, stage === 'play');

  useEffect(() => {
    if (stage !== 'outro' || !result || hold) return undefined;
    const timer = setTimeout(() => calls.current.onDone(result.score, result.ms), OUTRO_MS);
    return () => clearTimeout(timer);
  }, [stage, result, hold]);

  if (stage === 'intro') {
    const body = <SplashIntro splash={def} comfort={ease.level} extra={introExtra} calm={calm} canSkip={canSkip} around={zero !== undefined} />;
    return zero !== undefined ? body : (
      <div
        role="button" tabIndex={0} aria-label={`${def.title}. ${def.verb}. ${COPY.skip}`} className="h-full outline-offset-[-8px]" data-testid="sd-skip"
        onPointerDown={() => canSkip && begin(performance.now())}
        onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && canSkip && begin(performance.now())}
      >
        {body}
      </div>
    );
  }
  return (
    <div className="relative flex h-full flex-col gap-1 pt-1" data-testid="sd-play" data-splash={id} data-stage={stage} role="group" aria-label={`${def.title}, a timed splash. ${def.verb}.`}>
      <TideClock ref={clockBar} />
      {strip}
      <div className={cx('mx-auto min-h-0 w-full max-w-lg flex-1', stage === 'outro' && 'pointer-events-none')}>
        <Play prompt={prompt} ease={ease} state={state} windowMs={windowMs} clock={clock} tint={otterColors(me)} record={record} partner={partner} calm={calm} />
      </div>
      {stage === 'outro' && result && <Outro score={result.score} calm={calm} />}
    </div>
  );
}

function Outro({ score, calm }: { score: SplashScore; calm: boolean }) {
  const n = useCountUp(score.points, 450, calm);
  return (
    <motion.div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-bg/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.12 }} data-testid="sd-outro">
      <p className="font-display text-7xl text-tone nums">{n}</p>
      <p className="font-bold text-ink-2">{score.line}</p>
    </motion.div>
  );
}
