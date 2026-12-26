// How the two of us are doing. Numbers only ever add up here; nothing resets and nothing is owed.
import { useMemo } from 'react';
import { useNav } from '@/core/nav';
import { Avatar, Button, Card, EmptyState, ListRow, Section, Skeleton } from '@/core/ui';
import { EMPTY } from '../content/copy';
import { useHub } from '../data/useHub';
import { FORM_DOTS_ROW } from '../config';
import { overallOf, rowsOf } from '../logic/records';
import { FormDots } from '../parts/FormDots';
import { Mark, MemberMark, recordText, winsText } from '../parts/Marks';
import { Unread } from '../parts/Unread';

export function Records() {
  const hub = useHub();
  const nav = useNav();
  const { pair, records, entries } = hub;
  const total = useMemo(() => (pair ? overallOf(records.values(), [pair[0].id, pair[1].id]) : null), [records, pair]);
  const rows = useMemo(() => rowsOf(records, entries), [records, entries]);
  const toShelf = (): void => nav.go('/', { replace: true });

  if (!pair || !total) return <EmptyState icon="🐾" title={EMPTY.unpairedRecords.title} body={EMPTY.unpairedRecords.body} />;
  if (records.size === 0) {
    if (hub.reads === 'loading') {
      return (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading your records">
          <Skeleton variant="card" height="7rem" />
          <Skeleton variant="card" height="4rem" />
        </div>
      );
    }
    if (hub.reads === 'failed') return <Unread />;
    return <EmptyState icon="🐚" title={EMPTY.noRecords.title} body={EMPTY.noRecords.body} action={<Button onClick={toShelf}>{EMPTY.noRecords.action}</Button>} />;
  }

  const untouched = entries.length - rows.length;
  return (
    <div className="flex flex-col gap-6 [&>.oh-section]:mt-0">
      <Unread />
      <Card data-overall={total.played}>
        <ul className="flex items-start justify-around gap-2" aria-label="Who is who">
          {pair.map((m) => (
            <li key={m.id} className="flex min-w-0 flex-col items-center gap-1.5">
              <Avatar member={m} size={56} decorative />
              <span className="flex max-w-full items-center gap-1.5 text-sm font-bold">
                <MemberMark pair={pair} member={m} size={14} />
                <span className="truncate">{m.name}</span>
              </span>
            </li>
          ))}
          <li className="flex flex-col items-center gap-1.5">
            <span className="grid size-14 place-items-center"><Mark kind="draw" size={26} /></span>
            <span className="text-sm font-bold">Drawn</span>
          </li>
        </ul>
        <p className="mt-3 text-center font-display text-lg leading-snug text-balance" data-testid="overall">
          Played {total.played} · {winsText(pair, total.wins, total.draws)}
        </p>
        {total.team.played > 0 && (
          <p className="mt-1 text-center text-sm text-ink-2">Together against the Tide: {total.team.won} won of {total.team.played}</p>
        )}
      </Card>
      {rows.length > 0 && (
        <Section title="By game">
          <Card padded={false} data-testid="by-game">
            {rows.map((g) => (
              <ListRow
                key={g.game}
                clamp={false}
                leading={hub.iconOf(g.game)}
                title={hub.titleOf(g.game)}
                subtitle={recordText(pair, g)}
                trailing={g.form.length > 0 ? <FormDots pair={pair} form={g.form.slice(0, FORM_DOTS_ROW)} /> : undefined}
                chevron
                onClick={() => nav.go(`/records/${g.game}`)}
              />
            ))}
          </Card>
        </Section>
      )}
      {untouched > 0 && (
        <p className="flex flex-col items-center gap-1 text-center text-ink-2">
          {untouched === 1 ? '1 more game you two have not finished yet' : `${untouched} more games you two have not finished yet`}
          <Button variant="ghost" size="sm" onClick={toShelf}>See the shelf</Button>
        </p>
      )}
    </div>
  );
}
