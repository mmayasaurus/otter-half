// What happens when a move lands: tiles settle or drop in, the score floats, new tiles hop out of the bag, the otter
// says something, the result card rises. Each move is shown once per phone (`seen`), whenever this phone looks.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { celebrate, floatText, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useWordToast, wordFx } from '@/kits/word-play-kit';
import { coopRating, describeMove, finalScores } from '@/kits/word-tiles-kit';
import type { HistoryEntry } from '@/kits/word-tiles-kit';
import { hashSeed } from '@/kits/word-kit';
import type { Fresh } from '../components/Board';
import { TIMING } from '../config';
import { copy } from '../data/copy';
import { bubbleLine, bubbleTrigger } from '../game/solo';
import { praiseFor, resultModel } from '../game/view';
import type { GameView } from '../game/view';
import { device } from './device';
import type { Player } from './useGame';

export interface MoveShow {
  fresh: Fresh | null;
  /** For the polite live region. */
  said: string;
  ribbon: string | null;
  bubble: string | null;
  result: boolean;
  setResult(open: boolean): void;
}
export interface ShowRefs {
  bag: RefObject<HTMLElement | null>;
  root: RefObject<HTMLElement | null>;
}

/** New tiles are the last ones of the rack; each hops from the bag chip to its slot. */
function hop(entry: HistoryEntry, rackLength: number, { bag, root }: ShowRefs, still: boolean): void {
  const from = bag.current?.getBoundingClientRect();
  entry.drawn.forEach((_, i) => {
    const slot = root.current?.querySelector<HTMLElement>(`[data-rack="${rackLength - entry.drawn.length + i}"]`);
    if (!slot || !from || still) return;
    const to = slot.getBoundingClientRect();
    const [dx, dy] = [from.left + from.width / 2 - to.left - to.width / 2, from.top + from.height / 2 - to.top - to.height / 2];
    slot.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(0.35)`, opacity: 0 },
        { transform: `translate(${dx * 0.4}px, ${dy * 0.5}px) scale(0.9)`, opacity: 1, offset: 0.55 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 320, delay: i * TIMING.draw, fill: 'backwards', easing: 'cubic-bezier(0.3, 0.9, 0.4, 1)' },
    );
    setTimeout(() => sfx.play('pop', { volume: 0.4, pitch: 1 + i * 0.04 }), i * TIMING.draw + 200);
  });
}

function fanfare(view: GameView, players: readonly [Player, Player]): void {
  if (view.kind === 'coop') {
    if (view.resignedBy !== null) return;
    const { par } = view.stored;
    const shared = finalScores(view.state).shared ?? 0;
    const past = par === undefined || ['high-tide', 'spring-tide'].includes(coopRating(shared, par));
    sfx.play(past ? 'win' : 'success');
    if (past) celebrate('pearls');
    return;
  }
  const { outcome } = resultModel(view, players);
  if (outcome === 'win') {
    sfx.play('win');
    celebrate('confetti');
  } else if (outcome === 'loss') sfx.play('lose', { volume: 0.5 });
  else {
    sfx.play('success');
    celebrate('hearts');
  }
}

export function useMoveShow(view: GameView, players: readonly [Player, Player], refs: ShowRefs): MoveShow {
  const { state, finished, id, mySeat, level } = view;
  const count = state.history.length;
  const stage = count + (finished ? 1 : 0);
  const still = useReducedMotion();
  const toast = useWordToast();
  const [seen, setSeen] = useState<number | null>(null);
  const [fresh, setFresh] = useState<Fresh | null>(null);
  const [said, setSaid] = useState('');
  const [ribbon, setRibbon] = useState<string | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const [result, setResult] = useState(false);
  const opened = useRef(count);
  const shown = useRef(-1);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const later = useCallback((run: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  }, []);
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    let left = false;
    void device.read<number>('seen', id).then((value) => {
      if (!left) setSeen(typeof value === 'number' ? value : 0);
    });
    return () => {
      left = true;
    };
  }, [id]);

  useEffect(() => {
    if (seen === null || seen >= stage || shown.current >= stage) return;
    const from = Math.max(seen, shown.current);
    shown.current = stage;
    device.write('seen', id, stage);
    const entry = state.history.at(-1);
    const mine = entry?.seat === mySeat;
    let landing = 0;
    if (entry && count > from && (!mine || count > opened.current)) {
      const placed = entry.move.kind === 'place' ? entry.move.tiles.length : 0;
      landing = placed > 0 ? placed * TIMING.settle + 700 : 200;
      setFresh({ index: count - 1, mine });
      later(() => setFresh((f) => (f?.index === count - 1 ? null : f)), landing + 1400);
      setSaid(`${players[entry.seat].me ? 'You' : players[entry.seat].name} ${describeMove(entry)}`);
      if (mine) {
        if (placed > 0) {
          wordFx.accept(entry.words[0]!.word.length);
          later(() => floatText(`+${entry.score}`, refs.root.current?.querySelector('[data-score="me"]')), placed * TIMING.settle);
          const seed = `${id}/${count}`;
          if (entry.fullRack) {
            const lines = copy.fullHaul;
            toast.say('nice', lines[hashSeed(seed) % lines.length]!(state.rules.fullRackBonus));
            celebrate('stars');
            haptics.success();
            setRibbon(`+${state.rules.fullRackBonus} ${copy.strip.fullHaul}`);
            later(() => setRibbon(null), 1600);
          } else {
            const praise = praiseFor(entry.score, seed);
            if (praise) toast.say('nice', praise);
          }
        } else sfx.play('slide', { volume: 0.5 });
        hop(entry, state.racks[mySeat].length, refs, still);
      } else if (placed > 0) sfx.play(view.kind === 'solo' ? 'place' : 'notify', { volume: 0.5 });
    }
    if (level && count > opened.current - 1) {
      const outcome = finished ? resultModel(view, players).outcome : null;
      const line = bubbleLine(level, bubbleTrigger(state, mySeat, outcome), id, count);
      if (line) {
        later(() => setBubble(line), mine || finished ? 250 : landing);
        later(() => setBubble((b) => (b === line ? null : b)), landing + TIMING.bubble);
      }
    }
    if (finished) {
      const news = from < stage;
      later(() => {
        setResult(true);
        if (news) fanfare(view, players);
      }, news ? landing + 300 : 0);
    }
  }, [seen, stage, count, finished, id, level, mySeat, state, view, players, refs, still, toast, later]);
  // A finished game that was already watched to its end simply shows its card.
  const settled = finished && seen !== null && seen >= stage && shown.current < 0;
  useEffect(() => {
    if (settled) setResult(true);
  }, [settled]);

  return { fresh, said, ribbon, bubble, result, setResult };
}
