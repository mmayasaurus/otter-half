// Plays one commit on the table, event by event (spec section 8). The rules of what changes live in playback.ts.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { floatText, haptics, pulse, sfx } from '@/core/fx';
import { HIDDEN, type Comfort, type Seat } from '@/kits/table-core-kit';
import { dealAnims, useCardAnimator, type CardId } from '@/kits/table-cards-kit';
import { usePlayEvents } from '@/kits/table-shell-kit';
import { advance, earners, EVENT_MS, hurry, scoreLine } from './playback';
import type { CribEvent, CribState, Show } from './rules';

interface Step {
  of: CribEvent[];
  table: CribState;
  lines: string[];
  /** Who scored last, for a happy otter. */
  scorer: Seat | null;
  /** Who has just said go. */
  bubble: Seat | null;
  flash: boolean;
  lean: boolean;
  show: Show | null;
}

export interface Playback extends Omit<Step, 'of'> {
  /** Deals six cards each onto an empty table. */
  dealOut(mine: CardId[], theirs: number): Promise<void>;
  flying: boolean;
  layer: ReturnType<typeof useCardAnimator>['layer'];
  /** Takes the landed copies away. Call it in the commit that draws the real cards. */
  release(): void;
}

const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export function usePlayback(o: {
  view: CribState;
  me: Seat;
  playing: CribEvent[] | null;
  onPlayed(): void;
  speed: Comfort['speed'];
  /** The newest position, which may already hold the count this commit ends with. */
  newest: CribState;
  /** The two cards I have just given away. */
  away: RefObject<CardId[]>;
  root: RefObject<HTMLElement | null>;
}): Playback {
  const { view, me, playing, speed } = o;
  const pace = speed === 'off' ? 0 : 1 / speed;
  const { run, release, busy, layer } = useCardAnimator(speed);
  const [step, setStep] = useState<Step | null>(null);
  const current = useRef<CribEvent[] | null>(null);
  current.current = playing;
  const latest = useRef(o);
  latest.current = o;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  usePlayEvents(playing, o.onPlayed, async (events) => {
    const live = (): boolean => alive.current && current.current === events;
    const k = pace * hurry(events);
    const { newest, away, root } = latest.current;
    let now: Step = { of: events, table: view, lines: [], scorer: null, bubble: null, flash: false, lean: false, show: null };
    const put = (patch: Partial<Step>): void => setStep((now = { ...now, ...patch }));
    const cardEl = (c: CardId): Element | null => root.current?.querySelector(`[data-tc-zone="count"] [data-tc-card="${c}"]`) ?? null;
    const shown = newest.show?.dealNo === view.dealNo && newest.show.parts.every((x) => x.pts !== HIDDEN) ? newest.show : null;
    put({});

    if (pace === 0) {
      const scored = events.filter((e) => e.t === 'score');
      put({
        table: events.reduce((t, e) => advance(t, e, me, away.current ?? []), view), lines: scored.map(scoreLine).filter(Boolean),
        show: events.some((e) => e.t === 'show') ? shown : null,
      });
      sfx.play(scored.length ? 'match' : 'place');
      return;
    }
    for (const e of events) {
      if (!live()) return;
      const mine = e.seat === me;
      const next = advance(now.table, e, me, away.current ?? []);
      switch (e.t) {
        case 'laid': {
          const cards = mine ? now.table.hand[me].filter((c) => !next.hand[me].includes(c)) : [HIDDEN, HIDDEN];
          await run(
            cards.map((card, i) => ({ t: 'discard', card, from: mine ? { zone: 'hand', card } : 'opp', to: 'crib', faceUp: false, stagger: i > 0 })),
            { quiet: !mine },
          );
          if (live()) put({ table: next });
          break;
        }
        case 'cut':
          put({ table: next, lean: true });
          sfx.play('flip');
          await rest(EVENT_MS.cut * k);
          if (live()) put({ lean: false });
          break;
        case 'play':
          put({ lines: [], bubble: null, flash: false });
          await run([{ t: 'play', card: e.card, from: mine ? { zone: 'hand', card: e.card } : 'opp', to: 'count' }], { quiet: !mine });
          if (!live()) return;
          put({ table: next });
          // the count climbs like a scale
          sfx.play('pop', { volume: 0.5, pitch: 0.85 + e.count * 0.015 });
          break;
        case 'score': {
          const line = scoreLine(e);
          if (e.why === 'hand' || e.why === 'crib') {
            put({ table: next }); // the panel over the table tells this part
            break;
          }
          put({ table: next, lines: line ? [...now.lines, line] : now.lines, scorer: e.seat, flash: now.flash || e.why === '31' });
          if (e.why === '31') sfx.play('levelup', { volume: 0.6 });
          else if (e.why === 'heels') sfx.play('coin');
          else sfx.play('match', { pitch: Math.min(1.6, 1 + 0.06 * e.pts) });
          if (mine) (e.why === 'heels' ? haptics.medium : haptics.success)();
          await rest(16);
          const cards = earners(now.table, e).map(cardEl);
          cards.forEach((el) => pulse(el, { scale: 1.09, duration: 240 }));
          const spot = cards.at(-1) ?? root.current?.querySelector(e.why === 'heels' ? '[data-tc-zone="cut"]' : '[data-well]');
          const box = spot?.getBoundingClientRect();
          if (box) floatText(`+${e.pts}`, { x: box.left + box.width / 2, y: mine ? box.bottom : box.top }, { color: `var(--color-${e.seat === 0 ? 'primary' : 'accent'})`, size: 26, rise: mine ? 60 : 30 });
          await rest(EVENT_MS.score * k);
          break;
        }
        case 'go':
          put({ table: next, bubble: e.seat, lines: [] });
          sfx.play('pop', { pitch: 0.8 });
          await rest(EVENT_MS.go * k);
          break;
        case 'reset':
          put({ table: next, flash: false });
          await rest(EVENT_MS.reset * k);
          break;
        case 'show':
          if (shown) {
            put({ show: shown });
            await rest(EVENT_MS.show * k);
          }
          break;
        default:
          break;
      }
    }
  });

  const dealOut = useCallback(
    (mine: CardId[], theirs: number) => {
      const steps = dealAnims('cut', [{ zone: 'hand', cards: mine }, { zone: 'opp', cards: Array<CardId>(theirs).fill(HIDDEN) }]);
      return run(steps, { quiet: true });
    },
    [run],
  );

  const on = step && step.of === playing ? step : null;
  const table = on?.table ?? view;
  // the real card is drawn now: its flying copy goes in the same commit
  useLayoutEffect(() => {
    release();
  }, [table, release]);

  return {
    table, lines: on?.lines ?? [], scorer: on?.scorer ?? null, bubble: on?.bubble ?? null, flash: on?.flash ?? false, lean: on?.lean ?? false, show: on?.show ?? null,
    dealOut, flying: busy, layer, release,
  };
}
