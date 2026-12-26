// The offer to read together, and the light once both have taken it up.
import type { JSX } from 'react';
import { Button } from '@/core/ui';
import type { LanternModel } from '../hooks/model';
import { LANTERN, lanternLine } from '../strings';

export function LanternGlyph({ size = 26, lit = true }: { size?: number; lit?: boolean }): JSX.Element {
  return (
    <svg viewBox="0 0 28 32" width={size} height={(size * 32) / 28} aria-hidden="true" className="flex-none text-ink">
      <path d="M9 7a5 5 0 0 1 10 0M7 8h14M6 26h16" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M8 10h12l2 14H6z" className={lit ? 'fill-shell-soft' : 'fill-surface-2'} stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      {lit ? <path d="M14 13c4 4 3 9 0 9s-4-5 0-9z" className="pt-flame fill-shell" /> : null}
    </svg>
  );
}

export function LanternBanner({ lantern, partner }: { lantern: LanternModel; partner: string }): JSX.Element | null {
  if (lantern.view === 'none' || lantern.view === 'lit') return null;
  const text = lantern.view === 'invited' ? lanternLine.invited(partner) : lantern.view === 'asked' ? lanternLine.asked(partner) : LANTERN.alone;
  return (
    <div data-lantern={lantern.view} role="status" className="flex flex-wrap items-center gap-3 rounded-card border-2 border-shell bg-shell-soft px-4 py-3">
      <LanternGlyph lit={lantern.view !== 'invited'} />
      <p className="min-w-[9rem] flex-1 text-[0.9375rem] font-bold leading-snug text-ink [overflow-wrap:anywhere]">{text}</p>
      {lantern.view === 'waiting' ? null : (
        <Button size="sm" onClick={lantern.light}>{lantern.view === 'asked' ? LANTERN.join : LANTERN.light}</Button>
      )}
    </div>
  );
}

/** Warm light at the edges of the page. */
export function Lamplight(): JSX.Element {
  return <div aria-hidden="true" data-lamplight="" className="pt-lamplight pointer-events-none fixed inset-0 z-10" />;
}
