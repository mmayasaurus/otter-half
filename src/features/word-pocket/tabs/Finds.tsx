// Finds: today's stone, the count, and every odd word of the Raft (spec 3.1).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, EmptyState, OtterAvatar, ProgressBar, Select, Skeleton } from '@/core/ui';
import { OwnerBadge, WordRow, useVouchCount } from '@/kits/word-play-kit';
import type { Word } from '@/kits/word-kit';
import { PocketOtter } from '../art';
import { SORT_LABEL, copy, sr } from '../content';
import { SORTS, filterAlbum, groupAlbum, isNew, milestoneProgress, sortAlbum } from '../logic/album';
import type { Filter, Sort } from '../logic/album';
import type { AlbumWord } from '../logic/pocket';
import { filterPath, wordPath } from '../logic/route';
import { WordCard } from '../parts';
import { markSeen, usePocket, useSort } from '../store';

const PAGE = 40;
const AHEAD_PX = 600;
const SEEN_AFTER_MS = 2000;

/** The card I opened last and how long the list was, so that coming back finds it again. */
let opened: { path: string; word: Word; rendered: number } | null = null;
function takeOpened(path: string): typeof opened {
  const was = opened;
  opened = null;
  return was?.path === path ? was : null;
}

function StoneCard({ stone }: { stone: AlbumWord }) {
  const nav = useNav();
  const { question } = usePocket();
  const { word, current } = stone;
  return (
    <Card tone="accent" className="relative mb-5">
      <button type="button" className="absolute inset-0 rounded-card focus-visible:outline-3 focus-visible:outline-accent" aria-label={sr.stone(word)} onClick={() => nav.go(wordPath(word))} />
      <h2 className="text-sm font-bold text-ink-2">{copy.stone}</h2>
      <div className="my-3"><WordRow length={word.length} letters={[...word]} size="md" label={word} /></div>
      {current ? (
        <p className="flex items-start justify-center gap-2 text-center text-lg leading-snug text-ink">
          <span className="min-w-0 wrap-anywhere">“{current.text}”</span>
          <span className="mt-0.5"><OwnerBadge owner={current.by} size="sm" /></span>
        </p>
      ) : (
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-lg text-ink">{question}</p>
          <Button className="relative" onClick={() => nav.go(wordPath(word, true))}>{copy.sayIt}</Button>
        </div>
      )}
    </Card>
  );
}

function CountHeader() {
  const { stats, partner } = usePocket();
  const { next, toGo, fraction } = milestoneProgress(stats.count);
  return (
    <header className="mb-4">
      <h2 className="font-display text-2xl leading-tight font-semibold text-ink">{copy.total(stats.count)}</h2>
      <p className="mt-0.5 mb-2 text-ink-2">{partner ? copy.shares(stats.mine, stats.theirs, partner.name) : copy.sharesAlone}</p>
      {next === null ? <p className="text-sm text-ink-2">{copy.pastAll}</p> : (
        <>
          <ProgressBar value={fraction} label={copy.toGo(toGo, next)} size="sm" />
          <p className="mt-1 text-sm text-ink-2" aria-hidden="true">{copy.toGo(toGo, next)}</p>
        </>
      )}
      <Queued />
    </header>
  );
}

function Queued() {
  const { queued } = usePocket().stats;
  return queued > 0 ? <p className="mt-2 text-sm text-ink-2">{copy.queued(queued)}</p> : null;
}

function Album({ sorted, sort, first, scroller, base, onOpen }: {
  sorted: AlbumWord[]; sort: Sort; first: number; scroller: RefObject<HTMLDivElement | null>; base: number; onOpen: (word: Word, rendered: number) => void;
}) {
  const { groups, partner } = usePocket();
  const [shown, setShown] = useState(first);
  const more = useRef<HTMLDivElement>(null);
  const total = sorted.length;
  useEffect(() => {
    if (shown >= total || !more.current) return;
    const watcher = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setShown((n) => n + PAGE),
      { root: scroller.current, rootMargin: `${AHEAD_PX}px 0px` },
    );
    watcher.observe(more.current);
    return () => watcher.disconnect();
  }, [shown, total, scroller]);
  const open = useCallback((word: Word) => onOpen(word, shown), [onOpen, shown]);
  return (
    <>
      {groupAlbum(sorted.slice(0, shown), sort, groups).map((group) => (
        <section key={group.key}>
          <h3 className="wpo-heading font-display text-lg font-semibold text-ink">{group.heading}</h3>
          <ul>
            {group.words.map((item) => <WordCard key={item.word} item={item} isNew={isNew(item, base, partner?.id ?? null)} onOpen={open} />)}
          </ul>
        </section>
      ))}
      {shown < total && <div ref={more} className="h-4" />}
    </>
  );
}

export function Finds({ filter, scroller, base }: { filter: Filter; scroller: RefObject<HTMLDivElement | null>; base: number | null }) {
  const nav = useNav();
  const { me, partner, album, stone, settled, groups } = usePocket();
  const waiting = useVouchCount();
  const [sort, setSort] = useSort();
  const [back, setBack] = useState(() => takeOpened(nav.path));
  const path = filterPath(filter);
  const sorted = useMemo(() => sortAlbum(filterAlbum(album, filter), sort, groups), [album, filter, sort, groups]);
  const counts = useMemo(() => ({
    starred: filterAlbum(album, { by: 'starred' }).length, blank: filterAlbum(album, { by: 'blank' }).length,
  }), [album]);

  // The dots of the next visit count from here.
  useEffect(() => {
    if (base === null) return;
    const timer = setTimeout(() => document.visibilityState === 'visible' && markSeen(), SEEN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [base]);

  // The shell puts the old offset back; when that misses, because cards above have other heights now, find the card.
  const target = back?.word;
  useEffect(() => {
    if (!target) return;
    let frames = 6;
    let frame = requestAnimationFrame(function look() {
      if (frames-- > 0) {
        frame = requestAnimationFrame(look);
        return;
      }
      const card = scroller.current?.querySelector(`[data-word="${target}"]`);
      const box = scroller.current?.getBoundingClientRect();
      const at = card?.getBoundingClientRect();
      if (card && box && at && (at.top < box.top || at.bottom > box.bottom)) card.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [target, scroller]);

  const fromTheTop = (): void => {
    setBack(null);
    if (scroller.current) scroller.current.scrollTop = 0;
  };
  const show = (next: Filter): void => {
    fromTheTop();
    nav.go(filterPath(next), { replace: true });
  };
  const open = useCallback((word: Word, rendered: number) => {
    opened = { path, word, rendered };
    nav.go(wordPath(word));
  }, [nav, path]);

  const verdicts = waiting > 0 && partner && (
    <Card tone="play" padded="sm" className="mb-4 w-full" onClick={() => nav.go('/vouches', { replace: true })}>
      <span className="flex items-center gap-3 text-left">
        <OtterAvatar look={partner.otter} size={44} mood="happy" />
        <span>
          <span className="block font-bold text-ink">{copy.verdicts(partner.name, waiting)}</span>
          <span className="block text-sm text-ink-2">{copy.verdictsHint}</span>
        </span>
      </span>
    </Card>
  );

  if (!settled) {
    return (
      <div aria-busy="true">
        <Skeleton variant="text" width="60%" height={28} className="mb-5" />
        {[0, 1, 2].map((i) => <Skeleton key={i} variant="card" height={104} className="mb-3" />)}
      </div>
    );
  }
  if (album.length === 0) {
    return (
      <>
        {verdicts}
        <div className="pt-4"><PocketOtter look={me.otter} loop /></div>
        <EmptyState
          title={copy.empty.title} body={copy.empty.body}
          action={
            <div className="flex flex-col items-center gap-2">
              <Button onClick={() => nav.go('/today', { replace: true })}>{copy.empty.action}</Button>
              <Button variant="ghost" onClick={() => nav.go('/vouches/new', { replace: true })}>{copy.putForward}</Button>
            </div>
          }
        />
        <div className="text-center"><Queued /></div>
      </>
    );
  }
  return (
    <>
      {verdicts}
      {filter.by === 'all' && stone && <StoneCard stone={stone} />}
      <CountHeader />
      <div className="mb-3 flex flex-wrap gap-x-2 gap-y-3" role="group" aria-label={copy.filters}>
        <Chip selected={filter.by === 'all'} onClick={() => show({ by: 'all' })}>{copy.withCount(copy.all, album.length)}</Chip>
        <Chip selected={filter.by === 'starred'} onClick={() => show({ by: 'starred' })}>{copy.withCount(copy.starred, counts.starred)}</Chip>
        <Chip selected={filter.by === 'blank'} onClick={() => show({ by: 'blank' })}>{copy.withCount(copy.blank, counts.blank)}</Chip>
        {filter.by === 'letter' && (
          <Chip selected onRemove={() => show({ by: 'all' })} removeLabel={copy.removeLetter}>{copy.withCount(copy.letter(filter.letter), sorted.length)}</Chip>
        )}
      </div>
      <Select<Sort>
        label={copy.sort} value={sort} onChange={(next) => { fromTheTop(); setSort(next); }}
        options={SORTS.map((value) => ({ value, label: SORT_LABEL[value] }))} className="mb-1"
      />
      {sorted.length === 0
        ? <EmptyState compact title={copy.emptyFilter(filter)} action={<Button variant="secondary" onClick={() => show({ by: 'all' })}>{copy.showAll}</Button>} />
        : <Album key={`${path} ${sort}`} sorted={sorted} sort={sort} first={Math.max(PAGE, back?.rendered ?? 0)} scroller={scroller} base={base ?? 0} onOpen={open} />}
    </>
  );
}
