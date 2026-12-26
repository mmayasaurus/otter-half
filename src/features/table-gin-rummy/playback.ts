// Plays one commit on the table (spec 4.9 and 8). The shell hands over the events and keeps the old position on screen;
// this adds what flies, the two raps, and how far a showdown has opened.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { haptics, prefersReducedMotion, sfx } from '@/core/fx';
import { HIDDEN, otherSeat, type Comfort, type Seat } from '@/kits/table-core-kit';
import { usePlayEvents } from '@/kits/table-shell-kit';
import { dealAnims, useCardAnimator, type CardAnim, type CardId } from '@/kits/table-cards-kit';
import type { GinEvent, GinState, Showdown } from './rules';
import { best } from './showdown';

/** 0 cards still in hand, 1 the knocker's are down, 2 both are, 3 lay-offs joined, 4 points counted, 5 points where they belong. */
export type Step = 0 | 1 | 2 | 3 | 4 | 5;
export const SETTLED: Step = 5;

const MS = { pass: 500, rap: 140, raps: 300, open: 420, settle: 330, turnabout: 250, wash: 350, still: 300 } as const;
/** An opening deal gives way when the first move is already waiting to be shown. */
const DEAL_PATIENCE_MS = 1100;

export interface Playback {
  /** How far a knock has opened up, while one plays. */
  stage: { show: Showdown; step: Step } | null;
  /** The cards are being swept back. */
  washing: boolean;
  passer: Seat | null;
  dealing: boolean;
  /** Plays the opening deal of the hand in `view`, as decoration. */
  dealIn(mine: CardId[]): void;
  /** Everything in the air lands now. */
  hurry(): void;
  layer: ReactNode;
}

const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export function usePlayback(o: {
  view: GinState; me: Seat; playing: GinEvent[] | null; onPlayed(): void; speed: Comfort['speed'];
  table: RefObject<HTMLElement | null>;
  /** The hand to deal on arrival, or null. */
  opening: CardId[] | null;
  /** A hand nobody won has just been swept away. */
  onWashedOut(no: number): void;
}): Playback {
  const { view, me, playing, speed, table } = o;
  const pace = speed === 'off' ? 0 : 1 / speed;
  const anim = useCardAnimator(speed);
  const [scene, setScene] = useState<{ of: GinEvent[]; show?: Showdown; step?: Step; washing?: boolean; passer?: Seat } | null>(null);
  const [deal, setDeal] = useState<CardId[] | null>(o.opening);
  const flying = useRef<Promise<void>>(Promise.resolve());
  const dealing = useRef(false);
  dealing.current = deal !== null;
  const current = useRef(playing);
  current.current = playing;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const { run, skip, release } = anim;

  // ---- the opening deal --------------------------------------------------------------------------------------
  const first = view.turn;
  useLayoutEffect(() => {
    if (!deal) return;
    let live = true;
    const theirs = { zone: 'opp', cards: deal.map(() => HIDDEN) };
    const mine = { zone: 'hand', cards: deal };
    flying.current = run(dealAnims('stock', first === me ? [mine, theirs] : [theirs, mine])).then(() => {
      if (live) setDeal(null);
    });
    return () => {
      live = false;
    };
    // whoever goes first only orders the flight
  }, [deal, run]);

  /** The table reads like a plank: two dips and two low knocks. */
  const rap = (mine: boolean): void => {
    for (const i of [0, 1]) {
      const at = i * MS.rap * pace;
      sfx.tone(150, 0.07, { delay: at / 1000 });
      setTimeout(() => {
        if (!alive.current) return;
        if (mine) haptics.medium();
        if (pace && !prefersReducedMotion()) {
          table.current?.animate?.([{ transform: 'translateY(0)' }, { transform: 'translateY(3px)' }, { transform: 'translateY(0)' }], { duration: 110 * pace, easing: 'ease-out' });
        }
      }, at);
    }
  };

  usePlayEvents(playing, o.onPlayed, async (events) => {
    const live = (): boolean => alive.current && current.current === events;
    const beat = async (ms: number): Promise<boolean> => {
      if (pace) await rest(ms * pace);
      return live();
    };
    const e = events[0];
    if (!e) return;
    if (dealing.current) {
      await Promise.race([flying.current, rest(DEAL_PATIENCE_MS * pace)]);
      skip();
      await rest(30); // the dealt cards have to be on the table before one of them can leave it
      if (!live()) return;
    }
    const mine = e.seat === me;
    const quiet = !mine;
    const far = mine ? 'hand' : 'opp';
    /** A drawn card that finds its family. Only for my own cards: the sound would tell on the other hand. */
    const welcome = (card: CardId | undefined): void => {
      if (mine && card !== undefined && best([...view.hands[me], card]).melds.some((m) => m.includes(card))) sfx.play('match', { volume: 0.5 });
    };
    if (e.t === 'pass') {
      setScene({ of: events, passer: e.seat });
      sfx.play('tap', { volume: 0.6 });
      await beat(MS.pass);
    } else if (e.t === 'take') {
      await run([{ t: 'draw', card: e.card, from: 'discard', to: far }], { quiet });
      if (live()) welcome(e.card);
    } else if (e.t === 'draw') {
      await run([{ t: 'draw', card: e.secret?.card ?? HIDDEN, from: 'stock', to: far }], { quiet });
      if (live()) welcome(e.secret?.card);
    } else if (e.t === 'discard' || e.t === 'knock') {
      const land: CardAnim = { t: 'discard', card: e.card, from: mine ? { zone: 'hand', card: e.card } : 'opp', to: 'discard' };
      await run([land], { quiet });
      if (!live()) return;
      const washed = events.find((x) => x.t === 'void');
      const shown = events.find((x) => x.t === 'show');
      if (washed?.t === 'void') {
        setScene({ of: events, washing: true });
        sfx.play('splash', { volume: 0.5 });
        await beat(MS.wash);
        if (live()) o.onWashedOut(washed.no);
      } else if (shown?.t === 'show') await open(events, shown.show, mine, live, beat);
    }
  });

  async function open(of: GinEvent[], show: Showdown, mine: boolean, live: () => boolean, beat: (ms: number) => Promise<boolean>): Promise<void> {
    const to = (step: Step): void => setScene({ of, show, step });
    to(0);
    rap(mine);
    if (!(await beat(MS.raps))) return;
    to(1);
    sfx.play('flip', { volume: 0.7 });
    if (!(await beat(MS.open))) return;
    to(2);
    sfx.play('flip', { volume: 0.7, pitch: 0.9 });
    if (!(await beat(MS.open))) return;
    if (show.laid.length && pace) {
      const [from, onto] = [`show-${otherSeat(show.by)}`, `show-${show.by}`];
      await run(show.laid.map(({ card, meld }) => ({
        t: 'play', card, from: { zone: from, card }, to: { zone: onto, card: show.melds[show.by][meld]![0]! }, stagger: true,
      })), { quiet: show.by === me });
      if (!live()) return;
    }
    to(3);
    if (show.how === 'gin') sfx.play('success');
    if (!(await beat(show.how === 'undercut' ? MS.settle / 2 : MS.settle))) return;
    to(show.how === 'undercut' ? 4 : 5);
    if (show.how === 'undercut') {
      if (!(await beat(MS.turnabout))) return;
      to(5);
      sfx.play('whoosh');
    } else if (show.how === 'knock') sfx.play(show.to === me ? 'match' : 'tick');
    await beat(MS.still);
  }

  // What has landed leaves the air in the very commit that draws it in place.
  useLayoutEffect(() => {
    if (!playing) return;
    return () => {
      skip();
      release();
    };
  }, [playing, skip, release]);
  const step = scene?.step;
  useLayoutEffect(() => release(), [step, deal, release]);

  const now = playing !== null && scene?.of === playing ? scene : null;
  return {
    stage: now?.show && now.step !== undefined ? { show: now.show, step: now.step } : null,
    washing: now?.washing === true, passer: now?.passer ?? null, dealing: deal !== null,
    dealIn: setDeal, hurry: skip, layer: anim.layer,
  };
}
