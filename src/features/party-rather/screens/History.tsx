// Past tides: what you two have finished, and the totals you share (spec 7.4). Opens the same summary, read-only.
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, ListRow, Screen, Section, Skeleton, Stack, formatDay } from '@/core/ui';
import { useTallies } from '../hooks/useFinish';
import { useRatherSessions } from '../hooks/useRatherSessions';
import { summaryTitle } from '../logic/score';
import { totalLines } from '../logic/tallies';
import type { DilemmaSummary, SplitSummary } from '../logic/types';

const titleOf = (s: DilemmaSummary | SplitSummary): string =>
  (s.kind === 'split' ? `In sync on ${s.same} of ${s.x.length}.` : summaryTitle(s));

export function History() {
  const nav = useNav();
  const { done, ready } = useRatherSessions();
  const totals = totalLines(useTallies());
  const past = done.filter((s) => s.status === 'finished' && s.summary).sort((x, y) => (y.finishedAt ?? 0) - (x.finishedAt ?? 0));
  return (
    <Screen title="Past tides" back={() => nav.back()}>
      {totals.length > 0 ? (
        <Section title="Between you">
          <Card><Stack gap={2}>{totals.map((t) => <p key={t} className="nums leading-snug">{t}</p>)}</Stack></Card>
        </Section>
      ) : null}
      {!ready && past.length === 0 ? <Skeleton variant="card" height="8rem" /> : past.length === 0 ? (
        <EmptyState icon="🌊" title="No tides behind you yet" body="Finished sets and storms wash up here."
          action={<Button onClick={() => nav.go('/', { replace: true })}>Deal one</Button>} />
      ) : (
        <Section title="Lately" description="Sets stay here for about six weeks. The totals stay for good.">
          <Card padded={false}>
            {past.map((s) => (
              <ListRow key={s.id} leading={s.mode === 'split-second' ? '⚡' : '🫧'} chevron clamp={false} onClick={() => nav.go(`/s/${s.id}`)}
                title={titleOf(s.summary as DilemmaSummary | SplitSummary)}
                subtitle={`${s.mode === 'split-second' ? 'Split Second' : 'Dilemmas'}, ${formatDay(s.finishedAt ?? s.updatedAt)}`} />
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}
