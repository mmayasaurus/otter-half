// Past tides: shared totals, every title so far, and the stacks behind them (spec 3.8).
import { useEffect, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, EmptyState, ListRow, Screen, Section, Skeleton, Stack, formatDay } from '@/core/ui';
import { useConfSessions } from '../hooks/useConfSessions';
import { useTallies, useTitles } from '../hooks/useFinish';
import type { TitleRow } from '../hooks/useFinish';
import { usePair } from '../hooks/usePair';
import { summaryTitle } from '../logic/score';
import { deckLines, totalsLine } from '../logic/tallies';
import { DECK_TITLES } from '../logic/types';

const PAGE = 60;

export function History() {
  const nav = useNav();
  const { me, other } = usePair();
  const { done, ready } = useConfSessions();
  const { titles, loading } = useTitles();
  const tallies = useTallies();
  const [shown, setShown] = useState(PAGE);
  const [shownTitles, setShownTitles] = useState(PAGE);
  const past = done.filter((s) => s.summary && s.status !== 'archived').sort((x, y) => (y.finishedAt ?? 0) - (x.finishedAt ?? 0));
  const all = [...titles.values()].filter((t) => t.text).sort((x, y) => (y.firstAt ?? 0) - (x.firstAt ?? 0));
  const some = all.slice(0, shownTitles);
  const groups: { name: string; list: TitleRow[] }[] = [
    { name: me.name, list: some.filter((t) => t.holder === me.id) },
    { name: other.name, list: some.filter((t) => t.holder !== me.id && t.holder !== 'both') },
    { name: 'Shared', list: some.filter((t) => t.holder === 'both') },
  ].filter((g) => g.list.length > 0);
  const empty = past.length === 0 && all.length === 0;
  const settled = ready && !loading;

  const titlesAt = useRef<HTMLDivElement>(null);
  const wanted = nav.query.get('at') === 'titles' && groups.length > 0;
  useEffect(() => { if (wanted) titlesAt.current?.scrollIntoView({ block: 'start' }); }, [wanted]);

  return (
    <Screen title="Past tides" back={() => nav.back()}>
      {tallies.sessions > 0 || tallies.stories > 0 ? (
        <Section title="Between you">
          <Card><Stack gap={2}>{[totalsLine(tallies), ...deckLines(tallies)].map((t) => <p key={t} className="nums leading-snug">{t}</p>)}</Stack></Card>
        </Section>
      ) : null}
      {empty ? (settled ? (
        <EmptyState icon="🎖️" title="Nothing here yet" body="The first title is one tap away." action={<Button onClick={() => nav.go('/', { replace: true })}>Deal one</Button>} />
      ) : <Skeleton variant="card" height="8rem" />) : null}
      {groups.length > 0 ? (
        <div ref={titlesAt}>
          <Section title="Titles">
            <Stack gap={4}>
              {groups.map((g) => (
                <section key={g.name}>
                  <h3 className="mb-1.5 px-1 text-sm font-bold text-ink-2">{g.name}</h3>
                  <Card padded={false}>
                    {g.list.map((t) => {
                      const times = Object.keys(t.sessions ?? {}).length;
                      return <ListRow key={t.id} leading="🎖️" clamp={false} chevron onClick={() => nav.go(`/t/${t.id}`)} title={t.text} subtitle={t.firstAt ? formatDay(t.firstAt) : undefined} trailing={times > 1 ? <Chip size="sm">×{times}</Chip> : undefined} />;
                    })}
                  </Card>
                </section>
              ))}
              {all.length > shownTitles ? <Button variant="ghost" onClick={() => setShownTitles((n) => n + PAGE)}>Show older</Button> : null}
            </Stack>
          </Section>
        </div>
      ) : null}
      {past.length > 0 ? (
        <Section title="Stacks" description="Stacks stay here for a while. Titles and totals stay for good.">
          <Card padded={false}>
            {past.slice(0, shown).map((s) => (
              <ListRow key={s.id} leading={s.mode === 'which' ? '🎖️' : '🐚'} chevron clamp={false} onClick={() => nav.go(`/s/${s.id}`)}
                title={summaryTitle(s.summary!)} subtitle={`${DECK_TITLES[s.config.deck]}, ${formatDay(s.finishedAt ?? s.updatedAt)}`} />
            ))}
          </Card>
          {past.length > shown ? <Button variant="ghost" block className="mt-2" onClick={() => setShown((n) => n + PAGE)}>Show older</Button> : null}
        </Section>
      ) : null}
    </Screen>
  );
}
