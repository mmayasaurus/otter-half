import { useEffect } from 'react';
import type { JSX } from 'react';
import { ChevronRight } from 'lucide-react';
import { devWarnOnce, useCopyGuard } from './parts';
import type { WaitingPanelProps } from './types';

/** What you can do right now. No spinner, no clock, nothing about the other phone. */
export function WaitingPanel(p: WaitingPanelProps): JSX.Element {
  useCopyGuard('WaitingPanel', [p.headline]);
  const count = p.actions.length;
  useEffect(() => {
    if (count < 2) devWarnOnce(`<WaitingPanel> got ${count} action(s) for "${p.headline}". The Sandbar's away law asks for at least two things to do.`);
  }, [count, p.headline]);
  return (
    <section data-stage="WaitingPanel" className="rounded-card bg-surface p-4 text-ink shadow-card">
      <h3 className="px-1 font-display text-[1.1875rem] font-semibold leading-snug">{p.headline}</h3>
      {count > 0 ? (
        <ul className="mt-3 flex flex-col gap-2">
          {p.actions.map((a, i) => (
            <li key={`${i}:${a.label}`}>
              <button type="button" onClick={a.onPress}
                className="flex min-h-[3.5rem] w-full items-center justify-between gap-3 rounded-[1rem] border-2 border-line bg-surface-2 px-4 py-2 text-left">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="block text-[1rem] font-bold leading-snug">{a.label}</span>
                  {a.hint ? <span className="block text-[0.8125rem] font-semibold leading-snug text-ink-2">{a.hint}</span> : null}
                </span>
                <ChevronRight size={20} strokeWidth={2.4} aria-hidden="true" className="flex-none text-ink-2" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
