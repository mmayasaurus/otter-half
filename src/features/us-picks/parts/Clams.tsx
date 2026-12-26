// The clam shuffle (spec 4.9): everything is shown, the clams close and swap about, and one of you taps.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Clam } from '@/kits/us-seal-kit';
import { clamHiding, clamShow } from '../logic/tide';
import type { Pick } from '../types';

const NTH = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];
const COLOURS = ['var(--oh-together)', 'var(--oh-cove)', 'var(--oh-play)', 'var(--oh-pearl)', 'var(--oh-adventure)'];
const SHOW_MS = 900;
const SWAP_MS = 480;
type Stage = 'names' | 'closing' | 'swapping' | 'ready' | 'open';

/** `shuffle` closes and mixes them; a pick that has a slot opens it, after the show if there was none yet. */
export function Clams({ pick, shuffle, onTap, busy, onReady, onDone }: {
  pick: Pick; shuffle: boolean; busy: boolean; onTap(slot: number): void; onReady(): void; onDone(): void;
}): ReactElement {
  const still = useReducedMotion();
  const n = pick.order.length;
  const [stage, setStage] = useState<Stage>('names');
  const [places, setPlaces] = useState(() => pick.order.map((_, i) => i)); // clam i lies at place places[i]
  const slot = pick.status === 'decided' ? pick.tide?.slot : undefined;
  const go = shuffle || slot !== undefined;
  const latest = useRef({ onReady, onDone });
  useEffect(() => {
    latest.current = { onReady, onDone };
  });

  useEffect(() => {
    if (!go) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, run: () => void): void => void timers.push(setTimeout(run, ms));
    setPlaces(pick.order.map((_, i) => i));
    later(SHOW_MS, () => {
      setStage('closing');
      sfx.play('place');
    });
    const swaps = still ? [] : clamShow(pick);
    swaps.forEach((s, k) => later(SHOW_MS + 450 + k * SWAP_MS, () => {
      setStage('swapping');
      sfx.play('slide', { volume: 0.7, pitch: 0.9 + k * 0.08 });
      haptics.tap();
      setPlaces((p) => p.map((at) => (at === s.a ? s.b : at === s.b ? s.a : at)));
    }));
    later(SHOW_MS + 450 + swaps.length * SWAP_MS, () => {
      setStage('ready');
      latest.current.onReady();
    });
    return () => timers.forEach(clearTimeout);
    // the pick's order never changes, and the show runs once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go, still, pick.id]);

  const opening = stage === 'ready' && slot !== undefined;
  useEffect(() => {
    if (!opening) return;
    setStage('open');
    sfx.play('pop');
    haptics.medium();
  }, [opening]);
  const opened = stage === 'open';
  useEffect(() => {
    if (!opened) return;
    const timer = setTimeout(() => latest.current.onDone(), 1_200);
    return () => clearTimeout(timer);
  }, [opened]);

  const found = opened && slot !== undefined ? pick.options[clamHiding(pick)[slot]!] : undefined;
  return (
    <div className="up-clams" style={{ height: n > 4 ? 132 : 156 }}>
      {pick.order.map((id, i) => {
        const place = places[i]!;
        const mine = opened && place === slot;
        const named = stage === 'names' ? pick.options[id] : mine ? found : undefined;
        return (
          <button key={id} type="button" className="up-clam" disabled={stage !== 'ready' || busy || slot !== undefined} data-hint={stage === 'ready' && !busy ? '' : undefined}
            onClick={() => onTap(place)} style={{ width: `${100 / n}%`, transform: `translateX(${place * 100}%)`, order: place }}
            aria-label={`${NTH[place]} clam${named ? `: ${named.title}` : ''}`}>
            <span style={{ animationDelay: `${place * -210}ms` }}><Clam color={COLOURS[i % COLOURS.length]!} state={named ? 'open' : 'sealed'} size={n > 4 ? 66 : n === 4 ? 80 : 98} label="" /></span>
            {named && <span className={mine ? 'up-pop' : undefined}><span className="block text-xl leading-none">{named.emoji}</span><span className="line-clamp-2 px-0.5 text-sm font-bold leading-tight [overflow-wrap:anywhere]">{named.title}</span></span>}
          </button>
        );
      })}
    </div>
  );
}
