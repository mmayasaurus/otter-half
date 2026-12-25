// Whatever is under the thumb stays there when rows above it come or go. Engines with scroll anchoring do this
// themselves; the others (Safari) get the same by hand: remember the first row on screen, and undo its drift.
import { useEffect } from 'react';
import type { RefObject } from 'react';

const hasAnchoring = (): boolean => typeof CSS !== 'undefined' && CSS.supports?.('overflow-anchor', 'auto') === true;

export function useKeepPlace(body: RefObject<HTMLElement | null>, content: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const scroller = body.current;
    const inner = content.current;
    if (!scroller || !inner || hasAnchoring() || typeof ResizeObserver === 'undefined') return;
    let anchor: { el: Element; top: number } | null = null;
    const mark = (): void => {
      const edge = scroller.getBoundingClientRect().top;
      anchor = null;
      if (scroller.scrollTop <= 0) return;
      for (const el of inner.querySelectorAll('[data-anchor]')) {
        const box = el.getBoundingClientRect();
        if (box.height > 0 && box.bottom > edge) {
          anchor = { el, top: box.top };
          return;
        }
      }
    };
    const observer = new ResizeObserver(() => {
      if (anchor?.el.isConnected) scroller.scrollTop += anchor.el.getBoundingClientRect().top - anchor.top;
      mark();
    });
    observer.observe(inner);
    scroller.addEventListener('scroll', mark, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', mark);
    };
  }, [body, content]);
}
