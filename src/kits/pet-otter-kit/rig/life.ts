// Seeded rhythms and off-screen pausing. Every otter blinks, twitches and bobs on its own clock.
import { useEffect, useRef } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { seeded } from '../bib';

export interface Rhythm { blink: number; twitch: number; flick: number; wiggle: number; phase: number; earSide: 'l' | 'r' }

const cache = new Map<string, Rhythm>();
/** Blink every 3 to 7 s, whiskers every 5 to 11, ear every 8 to 15; the same for a member on every phone. */
export function rhythmFor(seed: string): Rhythm {
  let r = cache.get(seed);
  if (!r) {
    const rand = seeded(`${seed}:rhythm`);
    const between = (lo: number, hi: number): number => Math.round((lo + rand() * (hi - lo)) * 100) / 100;
    r = {
      blink: between(3, 7), twitch: between(5, 11), flick: between(8, 15), wiggle: between(4.5, 7.5),
      phase: Math.round(rand() * 1000) / 1000, earSide: rand() < 0.5 ? 'l' : 'r',
    };
    if (cache.size > 200) cache.clear();
    cache.set(seed, r);
  }
  return r;
}

/** Inline timing for a looping class. The delay is negative, so the loop starts somewhere in its middle. */
export function timing(seconds: number, phase = 0): CSSProperties {
  return { animationDuration: `${seconds}s`, animationDelay: `${Math.round(-seconds * phase * 100) / 100}s` };
}

const watched = new Map<Element, boolean>();
let observer: IntersectionObserver | null = null;
let listening = false;

function apply(el: Element): void {
  el.classList.toggle('ok-paused', watched.get(el) === false || document.hidden);
}
function observe(el: Element): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => undefined;
  observer ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!watched.has(e.target)) continue;
      watched.set(e.target, e.isIntersecting);
      apply(e.target);
    }
  }, { rootMargin: '40px' });
  if (!listening) {
    listening = true;
    document.addEventListener('visibilitychange', () => watched.forEach((_, el) => apply(el)));
  }
  watched.set(el, true);
  observer.observe(el);
  return () => {
    watched.delete(el);
    observer?.unobserve(el);
  };
}

/** Pauses every animation inside the element while it is off screen or the document is hidden. */
export function usePauseOffscreen<T extends Element>(active: boolean): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  useEffect(() => (active && ref.current ? observe(ref.current) : undefined), [active]);
  return ref;
}
