// Everything on the go, on the Back Shelf and just finished.
import { useMemo, useState } from 'react';
import { LayoutGroup } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useMySetting, useToday } from '@/core/services';
import { now } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, ListRow, Section, Skeleton } from '@/core/ui';
import { BACK_SHELF_OPEN_MAX, DAY_MS, RECENT_FINISHED_DAYS, RECENT_FINISHED_MAX } from '../config';
import { EMPTY } from '../content/copy';
import { useHub } from '../data/useHub';
import type { Bucket, MatchRow } from '../logic/matches';
import { inOrder } from '../logic/records';
import { NO_FILTER } from '../logic/shelf';
import type { ShelfFilter } from '../logic/shelf';
import { ActiveRow, FinishedRow, ShelvedRow } from '../parts/MatchRowView';
import { QuietCard } from '../parts/QuietCard';
import { Unread } from '../parts/Unread';

const possessive = (name: string): string => `${name}${/s$/i.test(name) ? '’' : '’s'}`;

export function Matches({ buckets }: { buckets: Record<Bucket, MatchRow[]> }) {
  const hub = useHub();
  const nav = useNav();
  const today = useToday();
  const [, setFilter] = useMySetting<ShelfFilter>('table-nook.shelf', NO_FILTER);
  const [open, setOpen] = useState(hub.visit.shelfOpen);
  const recent = useMemo(
    () => (today ? inOrder(hub.results.filter((r) => hub.installed.has(r.game) && now() - r.finishedAt < RECENT_FINISHED_DAYS * DAY_MS)).reverse().slice(0, RECENT_FINISHED_MAX) : []),
    [hub.results, hub.installed, today],
  );
  const toShelf = (): void => nav.go('/', { replace: true });

  if (!hub.partner) {
    const wholeShelf = (): void => {
      setFilter(NO_FILTER).catch((err: unknown) => console.error('[table-nook] could not clear the filter', err));
      toShelf();
    };
    return <EmptyState icon="🌊" title={EMPTY.unpairedMatches.title} body={EMPTY.unpairedMatches.body} action={<Button onClick={wholeShelf}>{EMPTY.unpairedMatches.action}</Button>} />;
  }

  const { mine, theirs, shelf } = buckets;
  const nothing = mine.length + theirs.length + shelf.length === 0;
  if (hub.reads === 'loading' && nothing && recent.length === 0) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading your matches">
        {[0, 1, 2].map((i) => <Skeleton key={i} variant="card" height="4rem" />)}
      </div>
    );
  }
  const folded = shelf.length > BACK_SHELF_OPEN_MAX && !open;

  return (
    <LayoutGroup>
      <div className="flex flex-col gap-6 [&>.oh-section]:mt-0">
        <Unread />
        <QuietCard />
        {mine.length > 0 && (
          <Section title="Your move" action={<Badge count={mine.length} tone="accent" variant="solid" />} data-bucket="mine">
            <ul className="flex flex-col gap-2">{mine.map((r) => <ActiveRow key={r.matchId} row={r} />)}</ul>
          </Section>
        )}
        {theirs.length > 0 && (
          <Section title={`${possessive(hub.partner.name)} move`} action={<Badge count={theirs.length} />} data-bucket="theirs">
            <ul className="flex flex-col gap-2">{theirs.map((r) => <ActiveRow key={r.matchId} row={r} />)}</ul>
          </Section>
        )}
        {nothing && hub.reads !== 'failed' && (
          <EmptyState
            icon={recent.length > 0 ? undefined : '🪵'}
            compact={recent.length > 0}
            title={EMPTY.noMatches.title}
            body={EMPTY.noMatches.body}
            action={<Button onClick={toShelf}>{EMPTY.noMatches.action}</Button>}
          />
        )}
        {shelf.length > 0 && (
          <Section title="Back Shelf" action={<Badge count={shelf.length} />} data-bucket="shelf">
            {folded ? (
              <Card padded={false}>
                <ListRow
                  title={`${shelf.length} games resting`}
                  leading="🪺"
                  trailing={<ChevronDown size={20} aria-hidden="true" />}
                  onClick={() => {
                    hub.visit.shelfOpen = true;
                    setOpen(true);
                  }}
                />
              </Card>
            ) : (
              <ul className="flex flex-col gap-2">{shelf.map((r) => <ShelvedRow key={r.matchId} row={r} />)}</ul>
            )}
          </Section>
        )}
        {recent.length > 0 && (
          <Section title="Recently finished" action={<Button variant="ghost" size="sm" onClick={() => nav.go('/records', { replace: true })}>All records</Button>} data-bucket="finished">
            <Card as="ul" padded={false}>{recent.map((r) => <FinishedRow key={r.matchId} result={r} />)}</Card>
          </Section>
        )}
      </div>
    </LayoutGroup>
  );
}
