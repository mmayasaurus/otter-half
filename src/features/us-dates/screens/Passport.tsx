// The Passport: every date we stamped (spec 3.9).
import { useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useReducedMotion } from '@/core/fx';
import { Button, cx, EmptyState, IconButton, OtterAvatar, Screen } from '@/core/ui';
import { BlankPassport, INK, Inkpad } from '../components/art';
import { FilterChips, OfflineLine } from '../components/bits';
import { Paws, Stamp } from '../components/Stamp';
import { CATEGORY, plural } from '../copy';
import { useDates } from '../context';
import { filterStamps, type StampFilter } from '../logic/done';
import { CATEGORIES } from '../types';

export function PassportScreen(): ReactElement {
  const { book, me, partner, today } = useDates();
  const nav = useNav();
  const still = useReducedMotion();
  const [wanted, setFilter] = useState<StampFilter>('all');
  // A filter whose last stamp was just removed falls back to everything.
  const filter: StampFilter = wanted === 'all' || (wanted === 'firsts' ? book.firsts > 0 : book.counts[wanted]) ? wanted : 'all';
  const people = partner ? [me, partner] : [me];
  const stamps = filterStamps(book.stamps, filter);
  const chips: { value: StampFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    ...(book.firsts > 0 ? [{ value: 'firsts' as const, label: `Firsts ${book.firsts}` }] : []),
    ...CATEGORIES.filter((c) => book.counts[c]).map((c) => ({ value: c, label: `${CATEGORY[c].label} ${book.counts[c]}` })),
  ];
  const add = <IconButton label="Add a stamp for something you already did" icon={Plus} onClick={() => nav.go('/new?stamp=1')} />;

  if (book.stamps.length === 0) {
    return (
      <Screen title="Passport" actions={add}>
        <OfflineLine />
        <EmptyState
          icon={<span className="relative inline-block pb-6"><BlankPassport /><span className="absolute -right-3 bottom-0 flex items-end"><OtterAvatar look={me.otter} size={72} mood="happy" /><Inkpad className="-ml-5" /></span></span>}
          title="No stamps yet" body="Do something from your Yes pile and stamp it here. One line each is all it takes."
          action={<Button onClick={() => nav.go('/pile')}>Open the Yes pile</Button>} />
      </Screen>
    );
  }
  return (
    <Screen title="Passport" subtitle={[plural(book.stamps.length, 'stamp'), book.firsts > 0 && plural(book.firsts, 'first')].filter(Boolean).join(' · ')} actions={add}>
      <OfflineLine />
      <div className="rounded-card border border-line bg-surface p-3 shadow-card">
        <div role="group" aria-label="Kinds of dates" className="flex flex-wrap justify-center gap-1">
          {CATEGORIES.map((c) => {
            const n = book.counts[c] ?? 0;
            return (
              <button key={c} type="button" disabled={n === 0} aria-pressed={filter === c} aria-label={n > 0 ? `${CATEGORY[c].label}, ${plural(n, 'stamp')}` : `${CATEGORY[c].label}, room for a stamp`}
                onClick={() => setFilter(filter === c ? 'all' : c)} className="grid size-11 place-items-center rounded-pill">
                <span className={cx('grid size-9 place-items-center rounded-pill border-2 text-base transition-colors duration-150', n > 0 ? cx(INK[c], 'border-current', filter === c && 'bg-surface-2 ring-2 ring-current') : 'border-dashed border-line-strong opacity-45 grayscale')}>
                  <span aria-hidden="true">{CATEGORY[c].glyph}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-center text-sm text-ink-2">Stamped in {book.kinds} of {CATEGORIES.length} kinds</p>
      </div>
      <div className="my-3"><FilterChips<StampFilter> label="Show" options={chips} on={[filter]} onToggle={setFilter} /></div>
      <div className="@container">
        <ul key={filter} className="grid grid-cols-2 gap-x-2 gap-y-5 @min-[18rem]:grid-cols-3">
          {stamps.map((s, i) => (
            <motion.li key={s.id} initial={{ opacity: 0, y: still ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay: Math.min(i, 12) * 0.04 }}>
              <button type="button" onClick={() => nav.go(`/done/${s.id}`)} className="flex w-full min-w-0 flex-col items-center gap-1 rounded-card py-1 transition-transform duration-150 active:scale-95">
                <Stamp stamp={s} today={today} size={96} />
                <span aria-hidden="true" className="line-clamp-2 w-full px-1 text-center text-sm leading-tight font-semibold text-balance break-words">{s.title}</span>
                <Paws stamp={s} people={people} size={16} />
              </button>
            </motion.li>
          ))}
          <li className="flex flex-col items-center gap-1 py-1">
            <span className="grid size-24 place-items-center rounded-pill border-2 border-dashed border-line-strong p-3 text-center text-xs leading-tight font-semibold text-ink-2">Next stamp goes here</span>
          </li>
        </ul>
      </div>
    </Screen>
  );
}
