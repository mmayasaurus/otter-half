// Plays one commit on the chart, event by event (spec section 8). The shell hands over the events; this keeps the position
// they have reached so far, and what is flying about meanwhile.
import { useEffect, useRef, useState } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { otherSeat, type Comfort, type Seat } from '@/kits/table-core-kit';
import { usePlayEvents } from '@/kits/table-shell-kit';
import { FLIGHT_MS } from './art';
import type { Fx, FxItem } from './art';
import { playback } from './rules';
import type { SeaEvent, SeaState } from './rules';

const MS = { placed: 500, volley: 250, shot: 420, sunk: 700, sunkAgain: 350, reply: 600, over: 600 } as const;
/** Without motion every result still gets its own moment. */
const STILL_SHOT_MS = 320;
/** The last splash fades out after the shell has been told that the commit is over. */
const LINGER_MS = 1500;

export interface Playback {
  /** The position to draw: the view, or how far the commit has got. */
  shown: SeaState;
  fx: readonly FxItem[];
  /** The chart this commit is about, by owner; null when nothing plays. */
  action: Seat | null;
  /** Times are multiplied by this; 0 shows everything at once. */
  pace: number;
}

const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
/** Whose chart an event happens on. */
const chartOf = (e: SeaEvent): Seat => (e.t === 'placed' ? e.seat : otherSeat(e.seat));

export function usePlayback(o: { view: SeaState; me: Seat; playing: SeaEvent[] | null; onPlayed(): void; speed: Comfort['speed'] }): Playback {
  const { view, me, playing, speed } = o;
  const reduced = useReducedMotion();
  const pace = speed === 'off' ? 0 : 1 / speed;
  const [step, setStep] = useState<{ of: SeaEvent[]; state: SeaState } | null>(null);
  const [fx, setFx] = useState<FxItem[]>([]);
  const ids = useRef(0);
  const current = useRef<SeaEvent[] | null>(null);
  current.current = playing;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  usePlayEvents(playing, o.onPlayed, async (events) => {
    const states = playback(view, events);
    const live = (): boolean => alive.current && current.current === events;
    // "I have anchored" says nothing about where, so a chart drawn from it would have no boats on it. The arranging face,
    // which knows, stays until the real view arrives.
    const mineAnchoring = (e: SeaEvent): boolean => e.t === 'placed' && e.seat === me;
    const show = (i: number): void => {
      if (!mineAnchoring(events[i]!)) setStep({ of: events, state: states[i]! });
    };
    const add = (owner: Seat, it: Fx): void => setFx((all) => [...all, { id: (ids.current += 1), owner, fx: it }]);
    setFx([]);
    if (pace === 0) {
      show(events.length - 1);
      const hits = events.filter((e) => e.t === 'shot' && e.hit).length;
      if (events.some((e) => e.t === 'shot')) sfx.play(hits ? 'pop' : 'splash', hits ? { pitch: 0.7 } : undefined);
      return;
    }
    let left = 0;
    let found = 0;
    for (const [i, e] of events.entries()) {
      if (!live()) return;
      const owner = chartOf(e);
      const mine = e.seat === me;
      switch (e.t) {
        case 'placed':
          show(i);
          add(owner, { t: 'placed' });
          sfx.play('place');
          await rest(MS.placed * pace);
          if (mine && live()) setFx([]); // another face takes over; the ripples would start again there
          break;
        case 'volley':
          left = e.cells.length;
          show(i);
          if (!reduced) add(owner, { t: 'gather', mine, left });
          sfx.play('whoosh', { volume: 0.5 });
          await rest(MS.volley * pace);
          break;
        case 'shot':
          left -= 1;
          if (!reduced) {
            add(owner, { t: 'flight', mine, cell: e.cell, left });
            await rest(FLIGHT_MS * pace);
            if (!live()) return;
          }
          show(i);
          add(owner, { t: 'land', mine, cell: e.cell, hit: e.hit, left });
          if (e.hit) {
            sfx.play('pop', { pitch: 0.7 });
            haptics.medium();
          } else sfx.play('splash');
          await rest((reduced ? STILL_SHOT_MS : MS.shot - FLIGHT_MS) * pace);
          break;
        case 'sunk':
          show(i);
          add(owner, { t: 'sunk', boat: e.boat, len: e.len, at: e.at, dir: e.dir, name: e.name });
          sfx.play('success');
          if (mine) haptics.success();
          else haptics.light();
          await rest((found ? MS.sunkAgain : MS.sunk) * pace);
          found += 1;
          break;
        case 'reply':
          show(i);
          add(e.seat, { t: 'reply', seat: e.seat });
          sfx.play('notify');
          await rest(MS.reply * pace);
          break;
        case 'over':
          show(i);
          add(events.some((x) => x.t === 'volley') ? otherSeat(events.find((x) => x.t === 'volley')!.seat) : owner, { t: 'over' });
          sfx.play(e.how === 'double' || mine ? 'win' : 'whoosh');
          await rest(MS.over * pace);
          break;
      }
    }
  });

  // what is still fading out goes away by itself
  const busy = playing !== null;
  useEffect(() => {
    if (busy || fx.length === 0) return;
    const timer = setTimeout(() => setFx([]), LINGER_MS);
    return () => clearTimeout(timer);
  }, [busy, fx]);

  const volley = playing?.find((e) => e.t === 'volley');
  return {
    shown: playing && step?.of === playing ? step.state : view, fx, pace,
    action: volley ? otherSeat(volley.seat) : null,
  };
}
