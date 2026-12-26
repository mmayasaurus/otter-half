// The trophy shelf: planks of three, newest first, one count for the whole Raft (spec 3.8).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { now } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton, formatDate } from '@/core/ui';
import { WhoDot } from '@/kits/us-common-kit';
import { COPY, WIN_SIZES, shelfCount } from './catalog';
import { COLL, PREF_SHELF_SEEN, SHELF_VIRTUAL_FROM } from './constants';
import { useRaft, useRows } from './hooks';
import { Trophy } from './Trophy';
import type { Win } from './types';
import { chunk, excerpt, firstLine, shelfWins } from './wins';

const PLANK = 3;

export function Shelf(): ReactElement {
  const nav = useNav();
  const reduced = useReducedMotion();
  const { me, partner } = useRaft();
  const nameOf = (id: string): string => (id === me.id ? 'You' : partner?.name ?? 'Your partner');
  const { rows, loading } = useRows<Win>(COLL.wins);
  const wins = shelfWins(rows);
  // Trophies that came since my last visit drop onto the first plank; further down they simply stand there.
  const newestPlank = new Set(wins.slice(0, PLANK).map((w) => w.id));
  const [lastVisit] = useState(() => getPref(PREF_SHELF_SEEN, 0));
  const [limit, setLimit] = useState(SHELF_VIRTUAL_FROM);
  const more = useRef<HTMLDivElement>(null);
  useEffect(() => setPref(PREF_SHELF_SEEN, now()), []);
  // A long shelf is built a stretch at a time as it scrolls into view.
  const hidden = wins.length > limit;
  useEffect(() => {
    const el = more.current;
    if (!el || !hidden) return;
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setLimit((n) => n + SHELF_VIRTUAL_FROM);
    }, { rootMargin: '400px' });
    watch.observe(el);
    return () => watch.disconnect();
  }, [hidden, limit]);

  return (
    <Screen
      title="Trophy shelf" subtitle={wins.length > 0 ? shelfCount(wins.length) : undefined}
      footer={wins.length > 0 ? <Button block variant="accent" icon="🏆" onClick={() => nav.go('/win/new')}>Share a win</Button> : undefined}
    >
      {loading ? <Skeleton className="h-56 w-full" /> : wins.length === 0 ? (
        <EmptyState icon="🏆" title={COPY.shelfEmptyTitle} body={COPY.shelfEmptyBody} action={<Button variant="accent" onClick={() => nav.go('/win/new')}>Share a win</Button>} />
      ) : (
        <div className="flex flex-col gap-6">
          {chunk(wins.slice(0, limit), PLANK).map((plank) => (
            <div key={plank[0].id} className="[contain-intrinsic-size:auto_11rem] [content-visibility:auto]">
              <ul className="grid grid-cols-3 items-end gap-1">
                {plank.map(({ id, data: w }) => {
                  const fresh = newestPlank.has(id) && w.at > lastVisit;
                  return (
                    <li key={id} className="min-w-0">
                      <button type="button" onClick={() => nav.go(`/win/${encodeURIComponent(id)}`)} aria-label={`${WIN_SIZES.find((s) => s.id === w.size)?.name ?? 'Win'}: ${excerpt(w.text)} ${w.by === me.id ? 'From you' : `From ${nameOf(w.by)}`}, ${formatDate(w.at)}`} className="flex w-full flex-col items-center px-1 active:scale-95">
                        <motion.span initial={fresh ? (reduced ? { opacity: 0 } : { y: -70, opacity: 0 }) : false} animate={{ y: 0, opacity: 1 }} transition={reduced ? { duration: 0.2 } : { type: 'spring', stiffness: 300, damping: 13, delay: 0.25 }}>
                          <Trophy size={w.size} variant={w.trophy} px={76} />
                        </motion.span>
                      </button>
                    </li>
                  );
                })}
                {/* A young shelf shows that there is room. */}
                {wins.length < PLANK ? Array.from({ length: PLANK - wins.length }, (_, i) => (
                  <li key={`free-${i}`} aria-hidden="true"><span className="mx-auto block h-6 w-12 rounded-t-control border-2 border-b-0 border-dashed border-line-strong opacity-60" /></li>
                )) : null}
              </ul>
              <div aria-hidden="true" className="h-2.5 rounded-pill bg-line-strong/60 shadow-card" />
              <ul aria-hidden="true" className="grid grid-cols-3 gap-1 pt-1.5">
                {plank.map(({ id, data: w }) => (
                  <li key={id} className="min-w-0 px-1 text-center text-xs leading-snug text-ink-2">
                    <span className="line-clamp-2 font-bold text-ink [overflow-wrap:anywhere]">{firstLine(w.text, 48)}</span>
                    <span className="mt-0.5 flex items-center justify-center gap-1"><WhoDot who={w.by} size={8} /><span className="min-w-0 truncate">{nameOf(w.by)}</span></span>
                    <span className="block">{formatDate(w.at)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {hidden ? <div ref={more} className="h-10" /> : null}
        </div>
      )}
    </Screen>
  );
}
