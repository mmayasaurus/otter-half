// A thin wrapper over motion's animate(): transforms and opacity on one element, with a stop that leaves the
// element exactly as React drew it.
import { animate } from 'motion/react';

export type Stop = () => void;
type Ease = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';

interface PlayOptions {
  ms: number;
  delay?: number;
  ease?: Ease | Ease[];
  times?: number[];
  loop?: boolean;
}

function play(el: HTMLElement | null | undefined, frames: { transform: string[] } | { opacity: number[] }, o: PlayOptions): Stop {
  if (!el) return () => {};
  const controls = animate(el, frames, {
    duration: o.ms / 1000,
    delay: (o.delay ?? 0) / 1000,
    ease: o.ease ?? 'easeOut',
    ...(o.times ? { times: o.times } : {}),
    ...(o.loop ? { repeat: Infinity } : {}),
  });
  return () => {
    controls.cancel();
    if ('transform' in frames) el.style.transform = '';
    else el.style.opacity = '';
  };
}

type El = HTMLElement | null | undefined;

const both = (...stops: Stop[]): Stop => () => stops.forEach((s) => s());

/** Spin from one turn to another while hopping twice. */
export function tumble(hop: El, spin: El, from: number, to: number, ms: number): Stop {
  return both(
    play(spin, { transform: [`rotate(${from}deg)`, `rotate(${to}deg)`] }, { ms }),
    play(
      hop,
      {
        transform: [
          'translateY(0px) scale(1)', 'translateY(-14px) scale(1.06)', 'translateY(0px) scale(1.06)',
          'translateY(-6px) scale(1.06)', 'translateY(0px) scale(1.06)',
        ],
      },
      { ms, times: [0, 0.28, 0.6, 0.8, 1], ease: ['easeOut', 'easeIn', 'easeOut', 'easeIn'] },
    ),
  );
}

/** Keep tumbling until stopped. */
export function tumbleOn(hop: El, spin: El): Stop {
  return both(
    play(spin, { transform: ['rotate(0deg)', 'rotate(360deg)'] }, { ms: 480, ease: 'linear', loop: true }),
    play(
      hop,
      { transform: ['translateY(0px) scale(1.06)', 'translateY(-14px) scale(1.06)', 'translateY(0px) scale(1.06)'] },
      { ms: 360, ease: ['easeOut', 'easeIn'], loop: true },
    ),
  );
}

export const pop = (hop: El, ms: number): Stop =>
  play(hop, { transform: ['translateY(0px) scale(1.12)', 'translateY(0px) scale(1)'] }, { ms });

export const wobble = (spin: El, j: number): Stop => {
  const d = j % 2 === 0 ? 3 : -3;
  return play(
    spin,
    { transform: ['rotate(0deg)', `rotate(${d}deg)`, `rotate(${-d}deg)`, 'rotate(0deg)'] },
    { ms: 240, times: [0, 0.25, 0.75, 1], ease: 'easeInOut', loop: true },
  );
};

export const breathe = (spin: El): Stop => play(spin, { opacity: [1, 0.7, 1] }, { ms: 600, ease: 'easeInOut', loop: true });

export const fadeIn = (spin: El, ms: number): Stop => play(spin, { opacity: [0, 1] }, { ms, ease: 'linear' });

export const nudge = (hop: El): Stop =>
  play(hop, { transform: ['translateX(0px)', 'translateX(-2px)', 'translateX(2px)', 'translateX(0px)'] }, { ms: 120, ease: 'linear' });

/** Half of a flip: 'shut' closes the die like a card on edge, 'open' brings it back. */
export const flipHalf = (hop: El, half: 'shut' | 'open', ms: number): Stop =>
  play(hop, { transform: half === 'shut' ? ['scaleX(1)', 'scaleX(0)'] : ['scaleX(0)', 'scaleX(1)'] }, { ms, ease: half === 'shut' ? 'easeIn' : 'easeOut' });
