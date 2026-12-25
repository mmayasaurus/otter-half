// A small pill above every screen. It never sits on a control: it takes the header band when that is free, else the
// space under it, else the space over the tab bar.
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';

const SPOTS = ['header', 'below', 'foot'] as const;
type Spot = (typeof SPOTS)[number];
const CONTROLS = 'a[href], button, input, textarea, select, canvas, [role="button"], [role="slider"], [role="switch"]';
/** Screens load lazily and lists fill in, so the choice is looked at again. */
const LOOK_AGAIN_MS = [250, 900, 2500];

function covers(pill: HTMLElement): boolean {
  const p = { top: pill.offsetTop, left: pill.offsetLeft, width: pill.offsetWidth, height: pill.offsetHeight };
  return [...document.querySelectorAll<HTMLElement>(CONTROLS)].some((el) => {
    if (el === pill) return false;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.left < p.left + p.width && box.right > p.left && box.top < p.top + p.height && box.bottom > p.top && getComputedStyle(el).pointerEvents !== 'none';
  });
}

export function Pill({ text, place, onPress }: { text: string; place: string; onPress: () => void }): ReactElement {
  const ref = useRef<HTMLButtonElement>(null);
  const [spot, setSpot] = useState<Spot>('header');
  useLayoutEffect(() => {
    const look = (): void => {
      const pill = ref.current;
      if (!pill) return;
      const free = SPOTS.find((name) => {
        pill.dataset.spot = name;
        return !covers(pill);
      });
      const next = free ?? 'below';
      pill.dataset.spot = next;
      setSpot(next);
    };
    look();
    const timers = LOOK_AGAIN_MS.map((ms) => setTimeout(look, ms));
    window.addEventListener('resize', look);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', look);
    };
  }, [place, text]);
  return <button ref={ref} type="button" className="eco-pill" data-spot={spot} onClick={onPress}>{text}</button>;
}
