// What you two have finished, and the totals you share (spec 3.12, 7.4). Opens the same summary, read-only.
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, ListRow, Screen, Section, Skeleton, Stack, formatDay } from '@/core/ui';
import { useTallies } from '../hooks/useFinish';
import { useWaveSessions } from '../hooks/useWaveSessions';
import { historyTitle, totalLines } from '../logic/tallies';
import type { Summary } from '../logic/types';

export function History() {
  const nav = useNav();
  const { done, ready } = useWaveSessions();
  const totals = totalLines(useTallies());
  const past = done.filter((s) => s.status === 'finished' && s.summary).sort((x, y) => (y.finishedAt ?? 0) - (x.finishedAt ?? 0));
  return (
    <Screen title="Past runs" back={() => nav.back()}>
      {totals.length > 0 ? (
        <Section title="Between you">
          <Card><Stack gap={2}>{totals.map((t) => <p key={t} className="nums leading-snug">{t}</p>)}</Stack></Card>
        </Section>
      ) : null}
      {!ready && past.length === 0 ? <Skeleton variant="card" height="8rem" /> : past.length === 0 ? (
        <EmptyState icon="🌊" title="No runs yet." body="The water's fine." action={<Button onClick={() => nav.go('/', { replace: true })}>Start one</Button>} />
      ) : (
        <Section title="Lately" description="Runs stay here for about six weeks. The totals stay for good.">
          <Card padded={false}>
            {past.map((s) => (
              <ListRow key={s.id} leading={s.mode === 'echo' ? '〰️' : '🌊'} chevron clamp={false} onClick={() => nav.go(`/s/${s.id}`)}
                title={historyTitle(s.summary as Summary)} subtitle={formatDay(s.finishedAt ?? s.updatedAt)} />
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}
