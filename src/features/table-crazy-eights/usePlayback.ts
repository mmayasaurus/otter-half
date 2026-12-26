// Plays one commit on the table, event by event (spec section 8), and the first deal of a hand. The shell hands over the
// events; nothing moves before it does.
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { haptics, prefersReducedMotion, pulse, sfx } from '@/core/fx';
import { getPref, setPref } from '@/core/prefs';
import { HIDDEN, cardSfx, dealAnims, suitOf, topOf, useCardAnimator, type CardAnim, type CardId, type Suit } from '@/kits/table-cards-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { usePlayEvents, type ViewProps } from '@/kits/table-shell-kit';
import { endFromEvent, type HandEnd } from './Between';
import { TEXT } from './content';
import { revealTimes } from './reveal';
import { HAND_SIZE, MAX_DRAWS, fits, isEight, type CrazyEvent, type CrazyMove, type CrazyState } from './rules';

const MS = { bloom: 450, stillness: 120, afterCount: 120, read: 500, pass: 320, knock: 120, reducedCount: 500 } as const;
/** Remembers on this phone which first deal has been shown, so that a later visit simply finds the hand there. */
const DEALT = 'table-crazy-eights.dealt';

type Props = ViewProps<CrazyState, CrazyMove, CrazyEvent>;
type HandEvent = CrazyEvent & { t: 'hand' };

export interface Playback {
  /** The end of a hand that is being shown right now. */
  ending: HandEnd | null;
  /** The table is empty while cards are dealt; a peeking eight when one was buried. */
  dealing: { buried: number } | null;
  /** The suit an eight has just named, on its way to the badge. */
  bloom: Suit | null;
  layer: ReactNode;
  /** Ends the first deal at once. */
  skip(): void;
}

const rest = (ms: number): Promise<void> => (ms > 0 ? new Promise((done) => setTimeout(done, ms)) : Promise.resolve());
const untouched = (s: CrazyState): boolean => s.phase === 'play' && s.log.length === 0 && s.pile.length === 1 && s.drew[0] + s.drew[1] === 0;
/** The start card, face down off the stock and then over. */
const turnUp = (card: CardId): CardAnim[] => [
  { t: 'draw', card, from: 'stock', to: 'discard', faceUp: false }, { t: 'flip', card, from: 'discard', to: 'discard' },
];

export function usePlayback(p: Props, table: RefObject<HTMLElement | null>): Playback {
  const { view, me, playing, comfort, session } = p;
  const { run, skip, release, layer } = useCardAnimator(comfort.speed);
  const pace = comfort.speed === 'off' ? 0 : 1 / comfort.speed;
  const [stage, setStage] = useState<{ of: CrazyEvent[]; end?: HandEvent; deal?: number; bloom?: Suit } | null>(null);
  const alive = useRef<CrazyEvent[] | null>(null);
  const busy = useRef(session.busy);
  useLayoutEffect(() => {
    busy.current = session.busy;
  });

  // ---- the very first deal has no event: it is shown from the position, once ----
  const [opening, setOpening] = useState(() => untouched(view) && pace > 0 && getPref(DEALT, '') !== session.matchId);
  useLayoutEffect(() => {
    if (!opening) return;
    let here = true;
    const hand = (seat: Seat): { zone: string; cards: CardId[] } => ({ zone: seat === me ? 'hand' : 'opp', cards: view.hands[seat] });
    void run([...dealAnims('stock', [hand(view.starter), hand(otherSeat(view.starter))]), ...turnUp(topOf(view.pile)!)], { quiet: true }).then(() => {
      if (!here) return;
      setPref(DEALT, session.matchId);
      setOpening(false);
      release();
      haptics.light();
    });
    return () => {
      here = false;
      skip();
      release();
    };
    // the position cannot change while it is untouched, and any move ends the show
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opening]);
  const early = opening && (playing !== null || !untouched(view));
  useLayoutEffect(() => {
    if (early) setOpening(false);
  }, [early]);

  // ---- one commit ----
  useLayoutEffect(() => {
    alive.current = playing;
    if (!playing) return;
    return () => {
      alive.current = null;
      skip();
      release(); // in the commit that brings the next position
    };
  }, [playing, skip, release]);

  usePlayEvents(playing, p.onPlayed, async (events) => {
    const on = (): boolean => alive.current === events;
    const at = (zone: string): Element | null => table.current?.querySelector(`[data-tc-zone="${zone}"]`) ?? null;
    let steps: CardAnim[] = [];
    const fly = async (quiet = true): Promise<void> => {
      if (steps.length === 0) return;
      const now = steps;
      steps = [];
      await run(now, { gapMs: 60, quiet });
    };
    for (const e of events) {
      if (!on()) return;
      const mine = e.seat === me;
      switch (e.t) {
        case 'play': {
          await rest(mine ? 0 : MS.knock * pace);
          steps = [{ t: 'play', card: e.card, from: mine ? { zone: 'hand', card: e.card } : 'opp', to: 'discard' }];
          await fly(!mine); // my own card lands with a touch in the hand
          if (!on()) return;
          if (e.suit) {
            sfx.play('whoosh', { volume: 0.6 });
            if (mine) haptics.medium();
            setStage({ of: events, bloom: e.suit });
            await rest(prefersReducedMotion() ? 0 : MS.bloom * pace);
            if (on()) sfx.play('pop');
          } else if (!isEight(e.card) && suitOf(e.card) !== view.suit) {
            sfx.play('match', { volume: 0.4 });
            pulse(at('discard'));
          }
          break;
        }
        case 'last':
          sfx.play('tick');
          sfx.play('tick', { delay: MS.knock / 1000 });
          if (!mine) haptics.medium();
          break;
        case 'reshuffle':
          cardSfx.shuffle();
          haptics.light();
          steps = Array.from({ length: Math.min(6, e.count) }, () => ({ t: 'collect', card: HIDDEN, from: 'discard', to: 'stock', stagger: true }));
          await fly();
          break;
        case 'draw': {
          const card = e.secret?.card ?? HIDDEN;
          // a card I may see turns over only when the server has taken the move; otherwise it waits face down
          const faceUp = card !== HIDDEN && !busy.current;
          steps = mine
            ? [{ t: 'draw', card, from: 'stock', to: 'hand', faceUp: false }, ...(faceUp ? [{ t: 'flip' as const, card, from: 'hand', to: 'hand' }] : [])]
            : [{ t: 'draw', card: HIDDEN, from: 'stock', to: 'opp' }];
          await fly();
          if (!on()) return;
          if (mine) haptics.light();
          if (faceUp && fits(view, card)) sfx.play('pop');
          break;
        }
        case 'pass':
          if (!e.dry && mine && view.drawn >= MAX_DRAWS - 1) {
            await rest(MS.read * pace);
            if (on() && !events.some((x) => x.t === 'hand')) p.say(TEXT.threeDraws(p.names[otherSeat(me)]));
          } else await rest(MS.pass * pace);
          break;
        case 'hand': {
          await rest(MS.stillness * pace);
          if (!on()) return;
          setStage({ of: events, end: e });
          const last = Math.max(0, ...revealTimes([...e.left[0], ...e.left[1]]));
          await rest(pace === 0 ? 0 : prefersReducedMotion() ? MS.reducedCount * pace : (last + MS.afterCount) * pace);
          break;
        }
        case 'deal': {
          setStage({ of: events, deal: e.buried });
          if (e.buried > 0) sfx.play('whoosh', { volume: 0.4 });
          const backs = Array<CardId>(HAND_SIZE).fill(HIDDEN);
          const hands = [{ zone: e.starter === me ? 'hand' : 'opp', cards: backs }, { zone: e.starter === me ? 'opp' : 'hand', cards: backs }];
          // the empty table has to be on screen before the first card can look for its place
          await new Promise((done) => requestAnimationFrame(done));
          if (!on()) return;
          steps = [...dealAnims('stock', hands), ...turnUp(e.start)];
          await fly();
          break;
        }
      }
    }
  });

  const now = stage && stage.of === playing ? stage : null;
  return {
    ending: now?.end ? endFromEvent(now.end) : null,
    dealing: now?.deal !== undefined ? { buried: now.deal } : opening && !early ? { buried: 0 } : null,
    bloom: now?.bloom ?? null, layer, skip,
  };
}

/** A small hop for a card that has just come into my hand and can go straight on. */
export function hop(el: Element | null | undefined): void {
  if (!el || prefersReducedMotion() || !('animate' in el)) return;
  el.animate([{ translate: '0 0' }, { translate: '0 -14px' }, { translate: '0 -6px' }], { duration: 280, easing: 'ease-out' });
}
