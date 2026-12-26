// One splash against Pebble, inside the shell: the same prompt, Pebble's tape, and both scores at the end.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { rng } from '@/core/gamekit';
import { ArcadeShell, Hud, useComfort } from '@/kits/arcade-kit';
import type { ComfortLevel, Seed } from '@/kits/arcade-kit';
import { COPY } from '../content/copy';
import { EASE, windowFor } from '../logic/ease';
import { foldTape, judge } from '../logic/judge';
import { rulesOf } from '../logic/splashes';
import { GAME_ID } from '../logic/types';
import type { SplashId, SplashProgress, SplashScore, Tape } from '../logic/types';
import { PartnerStrip } from './PartnerStrip';
import { ComfortChip } from './SplashIntro';
import { SplashRunner } from './SplashRunner';
import { BeatToneRow, HOW_TO, useSoloPause } from './frame';
import { pebbleSide } from './sides';

interface PebbleRun { tape: Tape; score: SplashScore; endMs: number }

/** Pebble's skill follows my comfort level; Pebble's own windows are always the standard ones. */
export function pebbleRun(id: SplashId, seed: Seed, level: ComfortLevel): PebbleRun {
  const rules = rulesOf(id);
  const prompt = rules.generate(seed);
  const ease = EASE.rolling;
  const windowMs = windowFor(rules, ease);
  const tape = rules.bot(prompt, level, rng(seed).fork('bot'));
  const endMs = Math.min(windowMs, rules.endsAt(prompt, foldTape(rules, prompt, tape, ease, windowMs), ease) ?? windowMs);
  const last = tape.at(-1)?.[0] ?? endMs;
  return { tape, score: judge(rules, prompt, tape, ease, windowMs), endMs: Math.min(endMs, id === 'quick-paws' || id === 'heave-ho' ? endMs : last) };
}

const EVERY_MS = 250;

function usePebble(id: SplashId, seed: Seed, run: PebbleRun, on: boolean): SplashProgress {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!on) return undefined;
    const zero = performance.now();
    const timer = setInterval(() => setAt(performance.now() - zero), EVERY_MS);
    return () => clearInterval(timer);
  }, [on]);
  return useMemo(() => {
    const rules = rulesOf(id);
    const prompt = rules.generate(seed);
    const { x } = id === 'heave-ho' ? rules.progress(prompt, foldTape(rules, prompt, run.tape.filter((e) => e[0] <= at), EASE.rolling, at + 1)) : { x: undefined };
    return { p: Math.min(100, Math.floor((at * 100) / run.endMs)), x };
  }, [id, seed, run, at]);
}

export interface BotRoundProps {
  id: SplashId;
  /** The prompt seed; `n` counts wash-outs. */
  seedFor: (n: number) => Seed;
  hud: ReactNode;
  introExtra?: ReactNode;
  onDone: (mine: SplashScore, pebble: SplashScore, level: ComfortLevel) => void;
  onQuit: () => void;
}

export function BotRound({ id, seedFor, hud, introExtra, onDone, onQuit }: BotRoundProps) {
  const [comfort] = useComfort(GAME_ID);
  const [n, setN] = useState(0);
  // The levers are read when a splash starts, not while it runs.
  const [level, setLevel] = useState(comfort);
  const [playing, setPlaying] = useState(false);
  const pause = useSoloPause(() => {
    setPlaying(false);
    setN((k) => k + 1);
  });
  useEffect(() => {
    if (!playing) setLevel(comfort);
  }, [comfort, playing]);
  const seed = seedFor(n);
  const run = useMemo(() => pebbleRun(id, seed, level), [id, seed, level]);
  const pebble = usePebble(id, seed, run, playing);
  const side = pebbleSide(level);
  const done = useRef(false);
  return (
    <ArcadeShell gameId={GAME_ID} paused={pause.paused} onPausedChange={pause.onPausedChange} onQuit={onQuit} howTo={HOW_TO} settings={<BeatToneRow />} wakeLock saved hud={hud}>
      <SplashRunner
        key={`${n}-${level}`} id={id} seed={seed} ease={EASE[level]} hold={pause.paused} partner={pebble}
        strip={<PartnerStrip side={side} p={pebble.p} done={pebble.p >= 100} />}
        introExtra={(
          <>
            {introExtra}
            <span className="flex flex-wrap justify-center gap-2"><ComfortChip level={level} /></span>
            {n > 0 && <p className="text-sm font-bold text-ink-2">{COPY.washed}</p>}
          </>
        )}
        onStage={(stage) => {
          pause.onStage(stage);
          if (stage !== 'intro') setPlaying(true);
        }}
        onDone={(score) => {
          if (done.current) return;
          done.current = true;
          pause.clear();
          onDone(score, run.score, level);
        }}
      />
    </ArcadeShell>
  );
}

/** The frame around Pebble's cards, so the pause button and the otter stay where they were. */
export function BotFrame({ hud, onQuit, children }: { hud: ReactNode; onQuit: () => void; children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  return <ArcadeShell gameId={GAME_ID} paused={paused} onPausedChange={setPaused} onQuit={onQuit} howTo={HOW_TO} settings={<BeatToneRow />} saved hud={hud}>{children}</ArcadeShell>;
}

export const VersusHud = () => <Hud objective={COPY.practice.vs} />;
