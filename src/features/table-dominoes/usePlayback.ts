// Plays one commit, event by event (spec section 8), and keeps the position it has reached.
import { useEffect, useRef, useState } from 'react';
import { haptics, semitones, sfx, useReducedMotion } from '@/core/fx';
import type { Comfort, Seat } from '@/kits/table-core-kit';
import { usePlayEvents } from '@/kits/table-shell-kit';
import { fitsAt, step } from './rules';
import type { DominoEvent, DominoState, How } from './rules';
import { isDouble } from './tiles';

export const FLY_MS = 320;
const SETTLE_MS = 60;
const PASS_MS = 260;
const ROUND_MS = 640;
/** The shell gives a one-event commit 1.85 s, whatever the speed. */
const DRAW_CAP_MS = 1500;
const FLIP_MS = 220;
const LINGER_MS = 700;

export type Fx =
  | { t: 'draw'; seat: Seat; n: number; tiles: number[]; done: boolean; fits: boolean }
  | { t: 'pass'; seat: Seat }
  | { t: 'round'; how: How };

export interface Playback {
  shown: DominoState;
  fx: Fx | null;
  /** Times are multiplied by this; 0 shows everything at once. */
  pace: number;
  still: boolean;
}

const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export function usePlayback(o: {
  view: DominoState; me: Seat; playing: DominoEvent[] | null; onPlayed(): void; speed: Comfort['speed'];
  /** The round card covers the table: nothing to see, so nothing to wait for. */
  covered: boolean;
  /** This tile already lies in its place, as my proposal. */
  ready(tile: number): boolean;
}): Playback {
  const { view, me, playing, covered, ready } = o;
  const reduced = useReducedMotion();
  const pace = o.speed === 'off' ? 0 : 1 / o.speed;
  const [at, setAt] = useState<{ of: DominoEvent[]; state: DominoState } | null>(null);
  const [fx, setFx] = useState<Fx | null>(null);
  const current = useRef<DominoEvent[] | null>(null);
  current.current = playing;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  usePlayEvents(playing, o.onPlayed, async (events) => {
    if (covered) return;
    const live = (): boolean => alive.current && current.current === events;
    const show = (state: DominoState): void => setAt({ of: events, state });
    setFx(null);
    let s = view;
    for (const e of events) {
      if (!live()) return;
      const next = step(s, e);
      const mine = e.seat === me;
      switch (e.t) {
        case 'lay': {
          const lying = mine && ready(e.tile);
          show(next);
          if (!lying && !reduced) await rest(FLY_MS * pace);
          if (!live()) return;
          sfx.play('place', { pitch: 0.92 + Math.min(12, next.line.length) * 0.02 });
          if (isDouble(e.tile)) sfx.play('tick', { delay: 0.09 });
          if (mine) haptics.light();
          await rest(SETTLE_MS * pace);
          break;
        }
        case 'draw': {
          const tiles = e.secret?.tiles ?? [];
          const quick = pace === 0 || reduced;
          const gap = Math.min(120 * pace, 1200 / e.count, (DRAW_CAP_MS - FLIP_MS) / e.count);
          for (let n = quick ? e.count : 1; n <= e.count; n++) {
            if (!live()) return;
            show(step(s, { ...e, count: n, left: s.bones.length - n, ...(e.secret ? { secret: { tiles: tiles.slice(0, n) } } : {}) }));
            setFx({ t: 'draw', seat: e.seat, n, tiles, done: false, fits: e.fits });
            sfx.play('flip', { pitch: semitones(Math.min(12, n - 1)), volume: 0.7 });
            if (mine) haptics.tap();
            if (n < e.count) await rest(gap);
          }
          if (pace > 0) await rest(FLIP_MS);
          if (!live()) return;
          setFx({ t: 'draw', seat: e.seat, n: e.count, tiles, done: true, fits: e.fits });
          if (mine && e.fits && next.hands[me].some((id) => fitsAt(s, id))) {
            sfx.play('pop');
            haptics.light();
          }
          break;
        }
        case 'pass':
          setFx({ t: 'pass', seat: e.seat });
          sfx.play('tick');
          await rest(PASS_MS * pace);
          break;
        case 'round':
          setFx({ t: 'round', how: e.how });
          if (e.how === 'out') {
            sfx.play('success');
            if (s.last && s.line.length && isDouble(s.line[s.last.end === 'L' ? 0 : s.line.length - 1]!.id)) sfx.play('match', { delay: 0.12 });
            if (e.winner === me) haptics.success();
          } else {
            sfx.play('slide');
            sfx.play('place', { pitch: 0.7, delay: 0.16 });
            haptics.medium();
          }
          await rest(ROUND_MS * pace);
          break;
        case 'deal':
          break; // the new hands are in the next view, and announce themselves there
      }
      s = next;
    }
  });

  const busy = playing !== null;
  useEffect(() => {
    if (busy || !fx) return;
    const timer = setTimeout(() => setFx(null), LINGER_MS);
    return () => clearTimeout(timer);
  }, [busy, fx]);

  return { shown: playing && at?.of === playing ? at.state : view, fx, pace, still: reduced || pace === 0 };
}
