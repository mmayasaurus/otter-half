// Choose a game.
import { useEffect, useMemo } from 'react';
import { useMySetting } from '@/core/services';
import { Button, EmptyState, Skeleton, cx } from '@/core/ui';
import { EMPTY } from '../content/copy';
import { useHub } from '../data/useHub';
import { waitingByGame } from '../logic/matches';
import type { MatchRow } from '../logic/matches';
import { NO_FILTER, cleanFilter, filterShelf, sortShelf } from '../logic/shelf';
import type { ShelfFilter } from '../logic/shelf';
import { FilterBar } from '../parts/FilterBar';
import { Plank } from '../parts/Plank';
import { Tile } from '../parts/Tile';
import { YourMoveStrip } from '../parts/YourMoveStrip';

export const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3';

export function Shelf({ mine, together, say }: { mine: readonly MatchRow[]; together: boolean; say(text: string): void }) {
  const hub = useHub();
  const [stored, setStored] = useMySetting<ShelfFilter>('table-nook.shelf', NO_FILTER);
  const filter = useMemo(() => cleanFilter(stored), [stored]);
  const favs = useMemo(() => ({ mine: hub.mine.favs, theirs: hub.theirs.favs }), [hub.mine.favs, hub.theirs.favs]);
  const shown = useMemo(() => sortShelf(filterShelf(hub.entries, filter, favs), favs), [hub.entries, filter, favs]);
  const moves = useMemo(() => waitingByGame(hub.rows, hub.me.id), [hub.rows, hub.me.id]);

  const { visit, shelfLoading, reads } = hub;
  useEffect(() => {
    if (shelfLoading || reads === 'loading') return;
    const timer = setTimeout(() => (visit.settled = true), 900); // from here on nothing drops in, and a new move wiggles
    return () => clearTimeout(timer);
  }, [visit, shelfLoading, reads]);

  const change = (next: ShelfFilter): void => {
    visit.settled = true;
    setStored(next).catch((err: unknown) => console.error('[table-nook] could not keep the filter', err));
    const n = filterShelf(hub.entries, next, favs).length;
    say(n === 1 ? '1 game on the shelf' : `${n} games on the shelf`);
  };
  const clear = (): void => change(NO_FILTER);
  const nothing = filter.favs && favs.mine.size + favs.theirs.size === 0 ? EMPTY.noFavourites : EMPTY.noFit;

  return (
    <div className="flex flex-col gap-3">
      <Plank together={together} />
      <YourMoveStrip mine={mine} />
      {shelfLoading ? (
        <div className={GRID} aria-busy="true" aria-label="Loading the shelf">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} variant="card" height="9rem" />)}
        </div>
      ) : hub.entries.length === 0 ? (
        <EmptyState icon="🪵" title={EMPTY.noGames.title} body={EMPTY.noGames.body} />
      ) : (
        <>
          <FilterBar filter={filter} onChange={change} onClear={clear} />
          {shown.length === 0 ? (
            <EmptyState icon="🐚" title={nothing.title} body={nothing.body} action={<Button variant="secondary" onClick={clear}>{nothing.action}</Button>} />
          ) : (
            <ul className={cx(hub.layout === 'list' ? 'flex flex-col gap-2' : GRID)} data-layout={hub.layout} aria-label="Games on the shelf">
              {shown.map((e, i) => <Tile key={e.id} entry={e} moves={moves[e.id] ?? 0} index={i} />)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
