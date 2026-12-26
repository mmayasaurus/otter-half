// The endings shelf, and one ending on it (spec 3.11).
import { useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, ListRow, Screen, Section, SegmentedControl, Skeleton, formatDate } from '@/core/ui';
import { useEndings, useSeenEndings } from '../hooks/useEndings';
import type { FoundEnding } from '../hooks/useEndings';
import { SHELF, foundOn, readOn } from '../strings';
import { EndingTile } from '../ui/EndingTile';
import { PageSkeleton, Resting, StuckPage } from '../ui/States';

export function Endings(): JSX.Element {
  const nav = useNav();
  const mine = nav.query.get('mine') === '1';
  const { endings, status, retry } = useEndings(mine ? 'mine' : 'ours');
  const byTale = useMemo(() => {
    const groups = new Map<string, FoundEnding[]>();
    for (const e of endings) groups.set(e.card.id, [...(groups.get(e.card.id) ?? []), e]);
    return [...groups.values()];
  }, [endings]);
  if (status === 'stuck') return <StuckPage onRetry={retry} />;
  return (
    <Screen title={SHELF.title}>
      <div className="flex flex-col gap-6 pb-4">
        <SegmentedControl label={SHELF.title} value={mine ? 'mine' : 'ours'} onChange={(v) => nav.go(v === 'mine' ? '/endings?mine=1' : '/endings', { replace: true })}
          options={[{ value: 'ours', label: SHELF.ours }, { value: 'mine', label: SHELF.mine }]} />
        {status === 'loading' ? <div className="grid grid-cols-2 gap-3"><Skeleton variant="card" height="9rem" /><Skeleton variant="card" height="9rem" /></div>
          : byTale.length === 0 ? <EmptyState icon="🐚" title={SHELF.emptyTitle} body={SHELF.empty} action={<Button onClick={() => nav.go('/')}>{SHELF.pick}</Button>} />
            : byTale.map((group) => (
              <Section key={group[0]!.card.id} title={group[0]!.card.title}>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">{group.map((e) => <EndingTile key={e.key} found={e} solo={mine} />)}</div>
              </Section>
            ))}
      </div>
    </Screen>
  );
}

const MOST_BOOKS = 10;

export function EndingPage({ endingKey }: { endingKey: string }): JSX.Element {
  const nav = useNav();
  const mine = nav.query.get('mine') === '1';
  const { endings, status, retry } = useEndings(mine ? 'mine' : 'ours');
  const { see } = useSeenEndings();
  const found = endings.find((e) => e.key === endingKey);
  const seen = found !== undefined && !mine;
  useEffect(() => { if (seen) see(endingKey); }, [seen, see, endingKey]);

  if (status === 'stuck') return <StuckPage onRetry={retry} />;
  if (status === 'loading') return <PageSkeleton title={SHELF.title} />;
  if (!found) return <Resting />;
  const { ending, card, runs, first } = found;
  return (
    <Screen title={card.title}>
      <div className="flex flex-col gap-5 pb-4">
        <div data-ending={ending.id} className="flex flex-col items-center gap-2 rounded-card border-2 border-shell bg-shell-soft px-5 py-7 text-center text-ink shadow-card">
          <span aria-hidden="true" className="text-[3.75rem] leading-none">{ending.glyph}</span>
          <h2 className="mt-1 font-display text-[1.75rem] font-semibold leading-tight [overflow-wrap:anywhere]">{ending.title}</h2>
          <p className="max-w-[30ch] text-[1.0625rem] leading-snug text-ink-2">{ending.line}</p>
          <p className="mt-1 text-[0.875rem] font-bold text-ink-2">{foundOn(formatDate(first))}</p>
        </div>
        <Card padded={false}>
          {runs.slice(0, MOST_BOOKS).map((r) => (
            <ListRow key={r.id} leading="📖" title={SHELF.book} subtitle={readOn(formatDate(r.at))} onClick={() => nav.go(`/book/${r.id}`)} />
          ))}
        </Card>
        <Button block variant="secondary" onClick={() => nav.go(`/tale/${card.id}`)}>{SHELF.again}</Button>
      </div>
    </Screen>
  );
}

