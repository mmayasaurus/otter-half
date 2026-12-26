// How a turn is shown: one step with everything that goes with it, and a whole commit from its events (spec 3.4 and 8).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import type { BoardAnimator, RunOptions, Token } from '@/kits/table-board-kit';
import type { Seat } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { BUMP_DELAY_MS, cellAt, madePoint, newWall, pairBeats, stepScene, tokensOf, wallBeats } from './board';
import { TEXT, describe } from './content';
import { BAR, OFF, moveOne, positionKey, type Both, type Landed } from './moves';
import type { BgEvent, BgMove, BgState } from './rules';

export type Props = ViewProps<BgState, BgMove, BgEvent>;
type PawLook = NonNullable<RunOptions['paw']>;
type Move = Pick<Landed, 'from' | 'to' | 'hit'>;

const PITCH_STEP = 0.04;
const BLOCKED_MS = 500;
const END_MS = 700;
/** Time to read the dice before the table plays them by itself. */
const READ_MS = 250;

export interface StepRun {
  tokens: Token[];
  pts: Both;
  /** ms at 1× until it lands. */
  landsAt: number;
  done: Promise<void>;
}

export interface StepOptions {
  /** How many steps this turn already has. */
  nth: number;
  mine: boolean;
  paw?: PawLook | null;
  /** Pair and wall beats: left out while more steps are waiting. */
  beats: boolean;
}

export interface StepMotion {
  /** Neither motion nor waiting is wanted. */
  still: boolean;
  splash: { cell: number; height: number; key: number } | null;
  later(ms: number, act: () => void): void;
  step(tokens: readonly Token[], pts: Both, seat: Seat, move: Move, o: StepOptions): StepRun;
}

export function useStepMotion(p: Props, anim: BoardAnimator): StepMotion {
  const { speed } = p.comfort;
  const reduced = useReducedMotion();
  const still = reduced || speed === 'off';
  const [splash, setSplash] = useState<StepMotion['splash']>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  const later = useCallback((ms: number, act: () => void): void => {
    if (speed === 'off') return act();
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      act();
    }, ms / speed);
    timers.current.add(timer);
  }, [speed]);

  return useMemo(() => ({
    still, splash, later,
    step(tokens, pts, seat, move, { nth, mine, paw, beats }) {
      const { pts: after } = moveOne(pts, seat, move.from, move.to);
      const made = madePoint(after, seat, move.to);
      const pitch = move.to === OFF ? 1 + PITCH_STEP * after[seat][OFF]! : made ? 0.85 : 1 + PITCH_STEP * nth;
      const { anims, tokens: next, landsAt } = stepScene(tokens, seat, move, pitch);
      const wall = newWall(pts, after, seat);
      if (beats && !still) {
        if (wall.length) anims.push(...wallBeats(next, seat, wall, landsAt));
        else if (made) anims.push(...pairBeats(next, cellAt(seat, move.to), landsAt));
      }
      if (mine) haptics.tap();
      if (move.hit) {
        later(BUMP_DELAY_MS, () => {
          sfx.play('pop', { volume: 0.45 });
          haptics.light();
        });
      }
      if (wall.length) {
        later(landsAt, () => {
          sfx.play('match', { pitch: 0.8, volume: 0.6 });
          if (mine) haptics.medium();
        });
      }
      if (move.from === BAR && !still) {
        later(landsAt, () => setSplash((s) => ({ cell: cellAt(seat, move.to), height: after[seat][move.to]!, key: (s?.key ?? 0) + 1 })));
      }
      return { tokens: next, pts: after, landsAt, done: anim.run(anims, { paw }) };
    },
  }), [anim, later, splash, still]);
}

/** A roll on its way across the table; it stays until the turn is over. */
export interface Cast {
  /** Match and turn it belongs to. */
  key: string;
  dice: [number, number];
  seat: Seat;
  rolling: boolean;
  blocked: boolean;
}

export interface Playback {
  cast: Cast | null;
  /** Call when the dice have come to rest. */
  settled(): void;
  /** Checkers that got home while this commit is being shown. */
  arrived: [number, number];
  shine: Seat | null;
  run(events: BgEvent[]): Promise<void>;
}

const nextFrame = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

/**
 * `shown` is what lies on the board right now, my own steps included; `clear` puts them back.
 */
export function usePlayback(p: Props, anim: BoardAnimator, motion: StepMotion, turnKey: string, shown: Both, clear: () => void): Playback {
  const { session, view, me, names, say, comfort } = p;
  const [cast, setCast] = useState<Cast | null>(null);
  const [arrivals, setArrivals] = useState<{ view: BgState; by: [number, number] } | null>(null);
  const [shine, setShine] = useState<{ view: BgState; seat: Seat } | null>(null);
  const waiting = useRef<(() => void) | null>(null);
  const settled = useCallback(() => {
    waiting.current?.();
    waiting.current = null;
  }, []);
  const pause = (ms: number): Promise<void> => new Promise((resolve) => motion.later(ms, resolve));

  const run = async (events: BgEvent[]): Promise<void> => {
    const steps = events.filter((e) => e.t === 'step');
    const end = steps.reduce<Both>((pts, e) => moveOne(pts, e.seat, e.from, e.to).pts, view.pts);
    const there = steps.length > 0 && positionKey(end) === positionKey(shown); // my own turn, just arranged by hand
    const seat = events[0]?.seat ?? me;
    if (steps.length && !there && positionKey(shown) !== positionKey(view.pts)) {
      clear(); // the turn was played on my other phone while I was still thinking on this one
      anim.release();
      await nextFrame();
    }
    const info = session.seats[seat];
    const look = info.isMe ? null : info.otter;
    const paw: PawLook | null = info.who === 'tide' ? 'tide' : look ? { fur: look.fur, belly: look.belly } : null;
    let pts: Both = view.pts;
    let tokens: Token[] = tokensOf(pts);
    let nth = 0;
    for (const e of events) {
      switch (e.t) {
        case 'roll': {
          const rest = new Promise<void>((resolve) => (waiting.current = resolve));
          const roll: Cast = { key: turnKey, dice: e.dice, seat: e.seat, rolling: true, blocked: false };
          setCast(roll);
          await rest;
          setCast({ ...roll, rolling: false });
          if (e.dice[0] === e.dice[1] && comfort.speed !== 'off') sfx.play('match', { volume: 0.5 });
          if (events.length > 1) await pause(READ_MS);
          break;
        }
        case 'blocked':
          setCast((c) => c && { ...c, blocked: true });
          if (e.seat === me) say(e.onBar ? TEXT.noWayIn : TEXT.nothingFits);
          else if (p.phase !== 'catchup') say(describe(e, names));
          await pause(BLOCKED_MS);
          break;
        case 'step': {
          if (there) break;
          nth += 1;
          const go = motion.step(tokens, pts, e.seat, e, { nth: nth - 1, mine: e.seat === me, paw, beats: nth === steps.length });
          ({ tokens, pts } = go);
          await go.done;
          if (e.to === OFF) {
            setArrivals((a) => {
              const by: [number, number] = a?.view === view ? [...a.by] : [0, 0];
              by[e.seat] += 1;
              return { view, by };
            });
          }
          break;
        }
        case 'end':
          if (!motion.still) setShine({ view, seat: e.seat });
          await pause(END_MS);
          break;
      }
    }
    if (steps.length && !there && seat === me && p.phase !== 'catchup') {
      session.history().then((turns) => {
        if (turns.findLast((turn) => turn.seat === me)?.auto) say(TEXT.playedForYou);
      }, () => undefined); // only a courtesy: without the history the move speaks for itself
    }
  };

  return {
    cast: cast?.key === turnKey ? cast : null, settled, run,
    arrived: arrivals?.view === view ? arrivals.by : [0, 0], shine: shine?.view === view ? shine.seat : null,
  };
}
