// Two layers of drifting water with a wavy top. Fills its positioned parent; decoration only.
import { useEffect, useRef, useState } from 'react';
import { cx } from '@/core/ui';
import './deck.css';

/** One seamless sine period, twice, so that sliding by half the width loops. */
const crest = (amp: number) => {
  const wave = Array.from({ length: 4 }, () => `q50 ${-amp} 100 0t100 0`).join('');
  return `M0 12${wave}V24H0z`;
};

export function Water({ level, tone = 'text-cove', crestHeight = 12, className }: {
  /** 0..1 of the parent's height. */
  level: number;
  tone?: string;
  crestHeight?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === 'undefined') return;
    const watch = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={ref} aria-hidden className={cx('absolute inset-0 overflow-hidden', tone, !visible && 'dk-still', className)}>
      {[{ slow: true, opacity: 0.45, lift: crestHeight * 0.45 }, { slow: false, opacity: 1, lift: 0 }].map(({ slow, opacity, lift }) => (
        <div key={String(slow)} className="absolute inset-x-0 bottom-0 transition-[height] duration-700 ease-glide"
          style={{ height: `calc(${level * 100}% + ${level > 0 ? lift : 0}px)`, opacity }}>
          <svg className="dk-wave" data-slow={slow || undefined} viewBox="0 0 800 24" preserveAspectRatio="none"
            style={{ top: -crestHeight / 2, height: crestHeight }}>
            <path d={crest(slow ? 14 : 10)} fill="currentColor" />
          </svg>
          <div className="absolute inset-x-0 bottom-0 bg-current" style={{ top: crestHeight / 2 - 0.5 }} />
        </div>
      ))}
    </div>
  );
}
