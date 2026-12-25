// Scroll restoration for the whole frame (top-level screens and hosted features alike).
// Screens scroll inside their own container, so the browser cannot restore positions for us. We remember the
// scroll offset of the main scroller per history entry, and put it back when the person goes back or forward.
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const positions = new Map<string, number>();
const MAX_ENTRIES = 80;

function entryKey(path: string): string {
  const depth = (window.history.state as { ohDepth?: number } | null)?.ohDepth ?? 0;
  return `${depth}|${path}`;
}

function remember(key: string, top: number): void {
  positions.delete(key);
  positions.set(key, top);
  if (positions.size > MAX_ENTRIES) {
    const oldest = positions.keys().next().value;
    if (oldest !== undefined) positions.delete(oldest);
  }
}

/** The element that scrolls the current screen: the first vertical scroller with something to scroll. */
function findScroller(root: HTMLElement): HTMLElement | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let node = walker.currentNode as HTMLElement | null;
  let seen = 0;
  while (node && seen < 400) {
    if (node.scrollHeight > node.clientHeight + 1) {
      const overflow = getComputedStyle(node).overflowY;
      if (overflow === 'auto' || overflow === 'scroll') return node;
    }
    node = walker.nextNode() as HTMLElement | null;
    seen++;
  }
  return null;
}

/**
 * @param root  the element that contains the routed screen
 * @param path  the current in-app path
 */
export function useScrollRestoration(root: RefObject<HTMLElement | null>, path: string): void {
  const viaHistory = useRef(false);
  const key = useRef('');

  useEffect(() => {
    const onPop = () => {
      viaHistory.current = true;
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Record the offset of whatever scrolls inside the frame (scroll events do not bubble, so capture them).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onScroll = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !key.current) return;
      if (target.scrollHeight - target.clientHeight < 40) return; // too small to be the page scroller
      if (target.scrollWidth > target.clientWidth + 1 && target.scrollHeight <= target.clientHeight + 1) return; // a carousel
      remember(key.current, target.scrollTop);
    };
    el.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => el.removeEventListener('scroll', onScroll, { capture: true });
  }, [root]);

  useLayoutEffect(() => {
    const next = entryKey(path);
    const restore = viaHistory.current;
    viaHistory.current = false;
    key.current = next;
    if (!restore) {
      positions.delete(next); // a freshly pushed screen starts at the top
      return;
    }
    const target = positions.get(next);
    if (!target) return;
    // Content may arrive over a few frames (lazy chunks, cached data): keep trying briefly.
    let tries = 0;
    let raf = 0;
    const attempt = () => {
      const el = root.current;
      const scroller = el ? findScroller(el) : null;
      if (scroller && scroller.scrollHeight - scroller.clientHeight >= target - 2) {
        scroller.scrollTop = target;
        return;
      }
      if (tries++ < 40) raf = requestAnimationFrame(attempt);
      else if (scroller) scroller.scrollTop = target;
    };
    attempt();
    return () => cancelAnimationFrame(raf);
  }, [path, root]);
}

/** Scroll the current screen back to the top (tapping the active tab). */
export function scrollToTop(root: HTMLElement | null, smooth: boolean): void {
  const scroller = root ? findScroller(root) : null;
  scroller?.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
}
