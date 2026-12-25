// Small still-lifes for the Data screen. Token colours, so both themes work.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';

/** A quiet pool with a few pebbles; one slow ripple each time `synced` moves on. */
export function TidePool({ synced }: { synced: number | null }): ReactElement {
  const seen = useRef(synced);
  const [go, setGo] = useState(false);
  useEffect(() => {
    if (synced === seen.current) return;
    seen.current = synced;
    setGo(true);
    const timer = setTimeout(() => setGo(false), 2_500);
    return () => clearTimeout(timer);
  }, [synced]);
  return (
    <svg viewBox="0 0 320 92" className="block w-full" aria-hidden="true">
      <path d="M0 92V58c40-22 80-30 160-30s124 10 160 28v36z" fill="var(--oh-surface-2)" />
      <path d="M26 66c2-20 62-30 134-30s134 10 134 28c0 17-60 24-136 24S24 84 26 66z" fill="color-mix(in srgb, var(--oh-primary) 34%, var(--oh-surface))" />
      <path d="M52 66c4-14 54-20 108-20 56 0 106 7 108 18" fill="none" stroke="var(--oh-surface)" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
      <ellipse className="lk-ripple" data-go={go} cx="176" cy="66" rx="58" ry="13" fill="none" stroke="var(--oh-surface)" strokeWidth="2.5" />
      <g fill="var(--oh-ink-3)">
        <ellipse cx="36" cy="80" rx="15" ry="7.5" opacity="0.75" />
        <ellipse cx="58" cy="85" rx="10" ry="5" opacity="0.5" />
        <ellipse cx="280" cy="80" rx="13" ry="7" opacity="0.65" />
        <ellipse cx="222" cy="82" rx="8" ry="4" opacity="0.45" />
      </g>
      <path d="M70 78c-3-10 3-14-1-24M78 80c3-8-2-12 2-20" fill="none" stroke="var(--oh-good)" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

/** A rolled chart that ties itself with a ribbon once the file is ready. */
export function RolledChart(): ReactElement {
  return (
    <svg viewBox="0 0 56 40" className="h-10 w-14 flex-none" aria-hidden="true">
      <path d="M8 10h38a5 5 0 0 1 0 20H8z" fill="var(--oh-shell-soft)" stroke="var(--oh-ink-2)" strokeWidth="2" />
      <ellipse cx="8" cy="20" rx="5" ry="10" fill="var(--oh-surface)" stroke="var(--oh-ink-2)" strokeWidth="2" />
      <path className="lk-ribbon" d="M29 9v22M29 20c-9-9-12 3 0 0 9-9 12 3 0 0" fill="none" stroke="var(--oh-accent)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
