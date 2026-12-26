// Plays one commit on the table, event by event, and deals a new hole. The shell hands over the events; this keeps the
// position they have reached. The end of a hole can only be shown this way: `view` after it is already the next hole.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { haptics, semitones, sfx, useReducedMotion } from '@/core/fx';
import { HIDDEN, otherSeat, type Comfort, type Seat } from '@/kits/table-core-kit';
import { cardSfx, rankOf, useCardAnimator, type CardAnim } from '@/kits/table-cards-kit';
import { usePlayEvents } from '@/kits/table-shell-kit';
import { LOG, STRIP } from './content';
import { CELLS, cardStrokes, stepView } from './rules';
import type { GolfEvent, GolfState } from './rules';

export const zoneOf = (seat: Seat, me: Seat): string => (seat === me ? 'grid-me' : 'grid-them');

/** Something to look at for a moment, on top of the position. */
export type Moment = { t: 'pair'; seat: Seat; col: number; key: number } | { t: 'glint'; seat: Seat; cells: number[]; key: number };

export interface Playback {
  /** The position to draw: the view, or how far the commit has got. */
  shown: GolfState;
  /** The last turn has been played and the cards are being counted. */
  ended: boolean;
  moment: Moment | null;
  /** One passing remark for the strip. */
  note: string | null;
  /** 'flying': the cards are on their way and their places are empty. 'down': all of them lie there, face down. */
  dealing: 'flying' | 'down' | null;
  deal(): void;
  skipDeal(): void;
  /** The table as it lay when the last hole ended, if this phone has watched it. */
  finished: GolfState | null;
  layer: ReactNode;
}

const MS = { pair: 600, pairStill: 250, close: 320, sunset: 500, score: 500, note: 2600, look: 140 } as const;
const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

interface Options {
  view: GolfState;
  me: Seat;
  playing: GolfEvent[] | null;
  onPlayed(): void;
  speed: Comfort['speed'];
  /** The hole card lies over the table: take whatever happens as read. */
  covered: boolean;
  /** Deal the first hole when the table opens. */
  opening: boolean;
}

export function usePlayback(o: Options): Playback {
  const { view, me, playing, speed, covered } = o;
  const reduced = useReducedMotion();
  const pace = speed === 'off' ? 0 : 1 / speed;
  const { run, release, skip, layer } = useCardAnimator(speed);
  const [step, setStep] = useState<{ of: GolfEvent[]; state: GolfState; ended: boolean } | null>(null);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [dealing, setDealing] = useState<Playback['dealing']>(o.opening && pace > 0 ? 'flying' : null);
  const [finished, setFinished] = useState<GolfState | null>(null);
  const current = useRef<GolfEvent[] | null>(null);
  current.current = playing;
  const memory = useRef({ alive: true, keys: 0, twosTold: false });
  useEffect(() => {
    const m = memory.current;
    m.alive = true;
    return () => {
      m.alive = false;
    };
  }, []);

  usePlayEvents(playing, o.onPlayed, async (events) => {
    setMoment(null);
    setDealing(null);
    if (covered) return;
    const m = memory.current;
    const live = (): boolean => m.alive && current.current === events;
    const table = events.filter((e) => e.t !== 'deal');
    const ends = events.some((e) => e.t === 'score');
    let s = view;
    let ended = false;
    const show = (next: GolfState): void => {
      s = next;
      setStep({ of: events, state: next, ended });
      release();
    };
    if (ends) setFinished(table.reduce(stepView, view));
    if (pace === 0) {
      ended = ends;
      show(table.reduce(stepView, view));
      if (events.some((e) => e.t !== 'draw')) sfx.play('place');
      return;
    }

    /** A column has just matched: the moment the whole game is about. */
    const pair = async (seat: Seat, cell: number): Promise<void> => {
      const twos = rankOf(s.grids[seat][cell]!) === 2;
      setMoment({ t: 'pair', seat, col: cell % 3, key: (m.keys += 1) });
      sfx.play('match', twos ? { pitch: semitones(-5) } : undefined);
      if (seat === me) haptics.medium();
      if (twos && !m.twosTold) {
        m.twosTold = true;
        setNote(STRIP.twosWash);
      }
      await rest((reduced ? MS.pairStill : MS.pair) * pace);
    };
    const glint = (seat: Seat, cells: number[]): void => {
      const lucky = cells.filter((c) => cardStrokes(s.grids[seat][c]!) <= 0);
      if (!lucky.length) return;
      setMoment({ t: 'glint', seat, cells: lucky, key: (m.keys += 1) });
      sfx.play('pop', { volume: 0.5, pitch: 1.3 });
    };
    const turnOver = (seat: Seat, cells: readonly number[], cards: readonly number[]): Promise<void> => {
      const zone = zoneOf(seat, me);
      return run(cells.map((slot, i): CardAnim => ({ t: 'flip', card: cards[i]!, from: { zone, slot }, to: { zone, slot }, stagger: true })), { quiet: seat !== me });
    };

    for (const e of table) {
      if (!live()) return;
      const next = stepView(s, e);
      switch (e.t) {
        case 'up':
          await turnOver(e.seat, e.cells, e.cards);
          if (!live()) return;
          show(next);
          glint(e.seat, e.cells);
          break;
        case 'draw': {
          const card = e.secret?.card ?? HIDDEN;
          // mine turns over on its way up; the other side's stays a back
          if (card !== HIDDEN) sfx.play('flip', { volume: 0.7 });
          await run([{ t: card === HIDDEN ? 'draw' : 'deal', card, from: 'stock', to: 'held' }]);
          if (!live()) return;
          show(next);
          break;
        }
        case 'swap': {
          const zone = zoneOf(e.seat, me);
          const place = { zone, slot: e.cell };
          if (e.wasDown) {
            await turnOver(e.seat, [e.cell], [e.out]);
            if (!live()) return;
            show(stepView(s, { t: 'reveal', seat: e.seat, cells: [e.cell], cards: [e.out] }));
          }
          // a card the other side drew shows its face only now, on its way down
          const unseen = e.from === 'stock' && s.held === HIDDEN;
          await run([
            { t: 'discard', card: e.out, from: place, to: 'pile' },
            { t: unseen ? 'deal' : 'play', card: e.card, from: e.from === 'pile' ? 'pile' : 'held', to: place, stagger: true },
          ], { quiet: e.seat !== me });
          if (!live()) return;
          if (unseen) cardSfx.land();
          ended = ends;
          show(next);
          if (e.pair) await pair(e.seat, e.cell);
          break;
        }
        case 'toss':
          await run([{ t: s.held === HIDDEN ? 'deal' : 'discard', card: e.card, from: 'held', to: 'pile' }], { quiet: e.seat !== me });
          if (!live()) return;
          if (s.held === HIDDEN) cardSfx.land();
          ended = ends && !table.some((x) => x.t === 'flip');
          show(next);
          break;
        case 'flip':
          await turnOver(e.seat, [e.cell], [e.card]);
          if (!live()) return;
          ended = ends;
          show(next);
          if (e.pair) await pair(e.seat, e.cell);
          else glint(e.seat, [e.cell]);
          break;
        case 'close':
          show(next);
          [0, 7, 12].forEach((n, i) => sfx.tone(523 * semitones(n), 0.34, { volume: 0.22, delay: i * 0.09 }));
          if (otherSeat(e.seat) === me) haptics.medium();
          await rest(MS.close * pace);
          break;
        case 'sunset':
          setNote(LOG.sunset);
          await rest(MS.sunset * pace);
          break;
        case 'reveal':
          await turnOver(e.seat, e.cells, e.cards);
          if (!live()) return;
          show(next);
          break;
        case 'score':
          show(next);
          sfx.play('success', { volume: 0.7 });
          await rest(MS.score * pace);
          break;
      }
    }
  });

  // whatever is still in the air when a batch is over (skipped, or cut short by the shell) comes down now
  useLayoutEffect(() => {
    if (playing || dealing) return;
    skip();
    release();
  }, [playing, dealing, skip, release]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), MS.note);
    return () => clearTimeout(timer);
  }, [note]);

  useEffect(() => {
    if (!moment) return;
    const timer = setTimeout(() => setMoment(null), MS.pair * Math.max(1, pace) + 300);
    return () => clearTimeout(timer);
  }, [moment, pace]);

  // ---- a new hole --------------------------------------------------------------------------------------------------------
  const first = view.pile[0];
  useLayoutEffect(() => {
    if (dealing === 'flying' && first !== undefined) {
      let going = true;
      const steps = CELLS.flatMap((slot) => ([view.starter, otherSeat(view.starter)] as const).map((seat): CardAnim => (
        { t: 'deal', card: HIDDEN, from: 'stock', to: { zone: zoneOf(seat, me), slot }, stagger: true })));
      void run([...steps, { t: 'deal', card: first, from: 'stock', to: 'pile', stagger: true }]).then(() => {
        if (!going) return;
        setDealing('down');
        release();
      });
      return () => {
        going = false;
      };
    }
    if (dealing !== 'down') return;
    const timer = setTimeout(() => setDealing(null), MS.look);
    return () => clearTimeout(timer);
    // a deal starts once; what the view does meanwhile is shown when it has landed
  }, [dealing, run, release]);

  const deal = useCallback(() => setDealing(pace > 0 ? 'flying' : null), [pace]);
  const skipDeal = useCallback(() => setDealing(null), []);

  const stepped = step && step.of === playing ? step : null;
  return { shown: stepped?.state ?? view, ended: stepped?.ended ?? false, moment, note, dealing, deal, skipDeal, finished, layer };
}

/** The new hole before anybody has touched it. */
export function freshHole(s: GolfState, landed: boolean): GolfState {
  const none = CELLS.map(() => false);
  const backs = CELLS.map(() => HIDDEN);
  return {
    ...s, grids: [backs, backs], up: [none, none], held: null, closer: null, turns: 0, turn: s.starter, pile: landed ? s.pile.slice(0, 1) : [],
    stock: Array.from({ length: s.rules.jokers ? 41 : 39 }, () => HIDDEN),
  };
}
