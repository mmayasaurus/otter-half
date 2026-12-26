// Plays one commit on the table (spec section 8). Dice are taken from the lift's own events, never by unmasking the view.
import { useCallback, useEffect, useRef, useState } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { otherSeat, type Comfort, type Seat } from '@/kits/table-core-kit';
import { usePlayEvents } from '@/kits/table-shell-kit';
import { helps, revealOf } from './rules';
import type { Bid, LiarEvent, LiarState, Reveal } from './rules';

export type Stage = 'lift' | 'flip' | 'count' | 'verdict' | 'leave';
export interface Hop { seat: Seat; i: number; wild: boolean }
export interface Scene { of: LiarEvent[]; bid?: Bid; reveal?: Reveal; stage: Stage; counted: Hop[] }

const MS = { bid: 260, unseen: 200, lift: 300, flip: 60, turn: 220, hop: 140, hops: 1200, twice: 110, feather: 400, verdict: 500, leave: 350, still: 700 } as const;
const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** The dice that count towards the bid, the bidder's cup first. */
export function matching(r: Pick<Reveal, 'bids' | 'cups'>, wilds: boolean): Hop[] {
  const bid = r.bids[r.bids.length - 1]!;
  return [bid.s, otherSeat(bid.s)].flatMap((seat) =>
    r.cups[seat].flatMap((die, i) => (helps(die, bid.f, wilds) ? [{ seat, i, wild: die !== bid.f }] : [])));
}

/** Gives a die in one of the two trays a push. Where nothing can move, nothing does. */
export type Push = (seat: Seat, die: number, frames: Keyframe[], ms: number, stay?: boolean) => void;

export function useReveal(o: {
  view: LiarState; me: Seat; playing: LiarEvent[] | null; onPlayed(): void; speed: Comfort['speed'];
  /** My cup is still down: a bid stays unseen until I have shaken. */
  quiet: boolean;
  onLift(): void;
  push: Push;
}): Scene | null {
  const reduced = useReducedMotion();
  const [scene, setScene] = useState<Scene | null>(null);
  const newest = useRef(o);
  newest.current = o;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const play = useCallback(async (events: LiarEvent[]) => {
    const { view, me, speed, quiet, onLift, push } = newest.current;
    const live = (): boolean => alive.current && newest.current.playing === events;
    const still = reduced || speed === 'off';
    const pace = speed === 'off' ? 1 : 1 / speed;
    const wait = async (ms: number): Promise<boolean> => {
      await rest(ms * pace);
      return live();
    };
    const reveal = revealOf(view, events);

    if (!reveal) {
      if (quiet) {
        await rest(MS.unseen);
        return;
      }
      const e = events[0]!;
      if (e.t !== 'bid') return;
      setScene({ of: events, bid: { s: e.seat, q: e.q, f: e.f }, stage: 'lift', counted: [] });
      sfx.play('pop', { pitch: 1 + 0.04 * e.q });
      if (e.seat === me) haptics.light();
      await rest(still ? 80 : MS.bid * pace);
      return;
    }

    onLift();
    const all = matching(reveal, view.wilds);
    const bid = reveal.bids[reveal.bids.length - 1]!;
    const show = (stage: Stage, counted: Hop[]): void => setScene({ of: events, reveal, stage, counted });
    const verdict = (): void => {
      sfx.play(reveal.count >= bid.q ? 'match' : 'splash');
      haptics.light();
    };
    haptics.medium();
    if (still) {
      show('verdict', all);
      verdict();
      await rest(MS.still);
      return;
    }

    show('lift', []);
    sfx.play('whoosh');
    if (!(await wait(MS.lift))) return;
    show('flip', []);
    if (!(await wait(MS.flip * (reveal.cups[otherSeat(me)].length - 1) + MS.turn))) return;

    const hop = Math.min(MS.hop, MS.hops / Math.max(1, all.length));
    for (const [k, h] of all.entries()) {
      show('count', all.slice(0, k + 1));
      sfx.play('tick', { pitch: 0.8 + 0.07 * k });
      push(h.seat, h.i, [{ transform: 'none' }, { transform: 'translateY(-12px)', easing: 'ease-in' }, { transform: 'none' }], 260 * pace);
      if (!(await wait(hop))) return;
    }
    const lastOne = all[all.length - 1];
    if (lastOne && reveal.count === bid.q) {
      // met to the pip: the last die cannot believe it either
      push(lastOne.seat, lastOne.i, [{ transform: 'none' }, { transform: 'translateY(-16px)' }, { transform: 'none' }], 260 * pace);
      if (!(await wait(MS.twice))) return;
    }
    if (!lastOne) {
      show('count', []);
      if (!(await wait(MS.feather))) return;
    }

    show('verdict', all);
    verdict();
    if (!(await wait(MS.verdict))) return;
    if (reveal.loser === null) return;
    show('leave', all);
    sfx.play('slide');
    push(reveal.loser, reveal.cups[reveal.loser].length - 1, [{ transform: 'none', opacity: 1 }, { transform: 'translate(46px, 22px) rotate(70deg)', opacity: 0 }], MS.leave * pace, true);
    if (!(await wait(MS.leave))) return;
    if (events.some((e) => e.t === 'out')) sfx.play('place');
  }, [reduced]);

  usePlayEvents(o.playing, o.onPlayed, play);
  return o.playing !== null && scene?.of === o.playing ? scene : null;
}
