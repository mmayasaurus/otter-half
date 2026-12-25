// Draws only the rows near the viewport (spec 4.8). Finds the scroller it sits in; the page keeps one scrollbar.
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { offsetsOf, visibleRange } from '../model/virtual';

function scrollerOf(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return document.documentElement;
}

export function VirtualList({ count, heightOf, renderRow, keyOf, label }: {
  count: number; heightOf: (index: number) => number; renderRow: (index: number) => ReactNode;
  keyOf?: (index: number) => string; label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const offsets = useMemo(() => offsetsOf(count, heightOf), [count, heightOf]);
  const [range, setRange] = useState<readonly [number, number] | null>(() => visibleRange(offsets, 0, 800));
  const [focused, setFocused] = useState<number | null>(null);

  const measure = useCallback((scroller: HTMLElement) => {
    const el = box.current;
    if (!el) return;
    const top = scroller.getBoundingClientRect().top - el.getBoundingClientRect().top;
    const next = visibleRange(offsets, top, scroller.clientHeight || 800);
    setRange((prev) => (prev?.[0] === next?.[0] && prev?.[1] === next?.[1] ? prev : next));
  }, [offsets]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const scroller = scrollerOf(el);
    let frame = 0;
    const later = () => { frame ||= requestAnimationFrame(() => { frame = 0; measure(scroller); }); };
    measure(scroller);
    scroller.addEventListener('scroll', later, { passive: true });
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later);
    watch?.observe(scroller);
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener('scroll', later);
      watch?.disconnect();
    };
  }, [measure]);

  const rows: number[] = [];
  if (range) for (let i = range[0]; i <= Math.min(range[1], count - 1); i++) rows.push(i);
  // The row that holds the focus stays, wherever the list has scrolled to.
  if (focused !== null && focused < count && !rows.includes(focused)) rows.push(focused);
  rows.sort((a, b) => a - b);

  return (
    <div ref={box} role="list" aria-label={label} className="relative w-full" style={{ height: offsets[count] ?? 0 }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(null); }}>
      {rows.map((i) => (
        <div key={keyOf?.(i) ?? i} role="listitem" aria-setsize={count} aria-posinset={i + 1} onFocus={() => setFocused(i)}
          className="absolute inset-x-0" style={{ top: offsets[i], height: heightOf(i) }}>
          {renderRow(i)}
        </div>
      ))}
    </div>
  );
}
