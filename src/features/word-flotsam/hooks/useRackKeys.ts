// Typing on a real keyboard: letters pick tiles, Backspace, Enter, Space and Escape do what they say (spec 4.3).
import { useEffect, useLayoutEffect, useRef } from 'react';
import { wordFx, type Rack } from '@/kits/word-play-kit';
import { pickIndexForLetter } from '../logic/rack';

const elsewhere = (target: EventTarget | null): boolean =>
  document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]') !== null ||
  (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)));

export function useRackKeys(rack: Rack, onSubmit: () => void, on: boolean): void {
  const latest = useRef({ rack, onSubmit });
  // Before the browser takes the next key: a fast typist must not pick the same tile twice.
  useLayoutEffect(() => {
    latest.current = { rack, onSubmit };
  });
  useEffect(() => {
    if (!on) return;
    // Someone who walks from button to button with Tab keeps Enter and Space for the button they are on.
    let walking = false;
    const pointer = (): void => {
      walking = false;
    };
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Tab') walking = true;
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || elsewhere(e.target)) return;
      const { rack: r, onSubmit: submit } = latest.current;
      if (/^[a-z]$/i.test(e.key)) {
        const i = pickIndexForLetter(r.order, r.picked, e.key.toLowerCase());
        if (i < 0) wordFx.reject('bump');
        else {
          wordFx.pick();
          r.pick(i);
        }
      } else if (e.key === 'Backspace') {
        if (r.picked.length > 0) {
          wordFx.backspace();
          r.backspace();
        }
      } else if (e.key === 'Escape') r.clear();
      else if (walking && e.target instanceof HTMLButtonElement) return;
      else if (e.key === 'Enter') submit();
      else if (e.key === ' ') {
        wordFx.shuffle();
        r.shuffle();
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', pointer, true);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('pointerdown', pointer, true);
    };
  }, [on]);
}
