// Past tides: one line per finished game, newest first.
import { useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { useCollection, useMe, usePartner } from '@/core/sdk';
import { Button, EmptyState, ListRow, Screen, Skeleton, formatDay } from '@/core/ui';
import { DAILY_N } from '../config';
import { useBank } from '../hooks/useBank';
import { useStart } from '../hooks/useStart';
import { useTriviaSessions } from '../hooks/useTriviaSessions';
import { COLL } from '../logic/plan';
import type { HistoryDoc } from '../logic/types';
import { Totals } from '../ui/Totals';

const PAGE = 40;

export function historyLine(row: HistoryDoc, name: (id: string) => string): { glyph: string; mode: string; line: string } {
  if (row.daily) return { glyph: '🐚', mode: 'Daily Six', line: `Between you: ${row.daily.known} of ${DAILY_N}` };
  if (row.duel) {
    const { scores, winner, decidedBy } = row.duel;
    const hi = Math.max(...scores);
    const line = winner === 'draw' ? `A dead heat at ${hi}`
      : decidedBy === 'tiebreak' ? `Level at ${hi}, ${name(row.seats[winner])} nearer on the tide-breaker`
        : `${name(row.seats[winner])} took it, ${hi} to ${Math.min(...scores)}`;
    return { glyph: '⚓', mode: row.live ? 'Live Duel' : 'Duel', line };
  }
  const climb = row.climb!;
  const stars = climb.stars ? ` · ${['', 'one star', 'two stars', 'three stars'][climb.stars]}` : '';
  return { glyph: '🧗', mode: row.short ? 'Short climb' : 'Climb', line: `Reached step ${climb.best} of ${climb.steps}${stars}` };
}

export function History() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { docs, loading } = useCollection<HistoryDoc>(COLL.history);
  const trivia = useTriviaSessions();
  const bank = useBank();
  const { openDaily, starting } = useStart(trivia, bank);
  const [pages, setPages] = useState(1);
  const rows = useMemo(() => docs.filter((d) => d.data).sort((a, b) => b.data.at - a.data.at), [docs]);
  const name = (id: string): string => (id === me.id ? 'You' : partner?.id === id ? partner.name : 'Your partner');
  return (
    <Screen title="Past tides" back={() => nav.go('/')}>
      {loading ? <div className="flex flex-col gap-3" aria-busy="true"><Skeleton height={96} /><Skeleton height={64} /><Skeleton height={64} /></div> : !rows.length ? (
        <EmptyState icon="🐚" title="No tides yet." body="Six questions will fix that."
          action={<Button loading={starting === 'daily'} onClick={() => void openDaily()}>Play today's six</Button>} />
      ) : (
        <div className="flex flex-col gap-4">
          <Totals />
          <ul className="flex flex-col gap-1" aria-label="Finished games">
            {rows.slice(0, pages * PAGE).map((row) => {
              const { glyph, mode, line } = historyLine(row.data, name);
              const open = trivia.known.has(row.id);
              return (
                <li key={row.id} data-history={row.data.mode}>
                  <ListRow leading={glyph} title={line} subtitle={`${mode} · ${formatDay(row.data.at)}`} clamp={false}
                    {...(open ? { onClick: () => nav.go(row.data.path), chevron: true } : {})} />
                </li>
              );
            })}
          </ul>
          {rows.length > pages * PAGE ? <Button variant="ghost" block onClick={() => setPages(pages + 1)}>Further back</Button> : null}
        </div>
      )}
    </Screen>
  );
}
