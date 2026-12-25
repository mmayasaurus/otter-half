// The four doors behind Home (spec 3.1.4): neutral counts, hidden at zero.
import { useNav } from '@/core/nav';
import { haptics } from '@/core/fx';
import { cx } from '@/core/ui';
import { DOORS } from '../strings';
import { PRESS } from './common';

export function Doors({ shelf, stories, stash }: { shelf: number; stories: number; stash: number }) {
  const nav = useNav();
  const doors = [
    { ...DOORS.shelf, to: '/shelf', count: shelf }, { ...DOORS.stories, to: '/stories', count: stories },
    { ...DOORS.stash, to: '/stash', count: stash }, { ...DOORS.comfort, to: '/comfort', count: 0 },
  ];
  return (
    <nav aria-label={DOORS.heading} className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(4.5rem,1fr))] gap-2">
      {doors.map((d) => (
        <button key={d.to} type="button" data-door={d.to} aria-label={d.count > 0 ? d.a11y(d.count) : d.to === '/comfort' ? d.a11y(0) : d.label}
          onClick={() => { haptics.tap(); nav.go(d.to); }}
          className={cx('relative flex min-h-[4.75rem] flex-col items-center justify-center gap-1 rounded-card border border-line bg-surface px-1 py-2 text-sm font-bold text-ink shadow-card', PRESS)}>
          <span aria-hidden="true" className="text-2xl leading-none">{d.glyph}</span>
          {d.label}
          {d.count > 0 && <span aria-hidden="true" className="nums absolute right-1.5 top-1.5 grid h-5 min-w-5 place-items-center rounded-pill bg-surface-2 px-1 text-xs font-extrabold text-ink-2">{d.count > 99 ? '99+' : d.count}</span>}
        </button>
      ))}
    </nav>
  );
}
