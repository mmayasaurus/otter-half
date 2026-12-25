import { useMemo } from 'react';
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { Chip } from '@/core/ui';
import type { DipLogApi } from '../hooks/useMyDipLog';
import { findGame } from '../hooks/useDip';
import { diffDays } from '../logic/dayMath';
import { shortWeekday, weekday } from '../logic/dayWords';
import type { ShoreDay } from '../logic/shoreline';

/** Days you both dipped whose shells I have not opened, oldest first. Today belongs to the card above. */
export function UnopenedChips({ days, today, log }: { days: ShoreDay[]; today: string; log: DipLogApi }) {
  const nav = useNav();
  const partner = usePartner();
  const unopened = useMemo(() => (log.loading ? [] : days.filter((d) => {
    const age = diffDays(today, d.raftDay);
    return age > 0 && age <= 14 && log.seenOf(d.raftDay) !== 'pair';
  })), [days, today, log]);
  if (unopened.length === 0) return null;
  return (
    <div data-testid="dip-unopened">
      <p className="mb-2 text-sm font-bold text-ink-2" id="dip-unopened-label">Unopened shells</p>
      <ul className="flex flex-wrap gap-2.5" aria-labelledby="dip-unopened-label">
        {unopened.map((d) => (
          <li key={d.raftDay} className="max-w-full">
            <Chip icon="🐚" tone="accent" onClick={() => nav.go(`/reveal/${d.raftDay}`)}>
              {log.seenOf(d.raftDay) === 'solo'
                ? `${partner?.name ?? 'Your partner'} caught up on ${weekday(d.raftDay)}'s dip`
                : `${shortWeekday(d.raftDay)} · ${findGame(d.gameId)?.title ?? 'A pool from another tide'}`}
            </Chip>
          </li>
        ))}
      </ul>
    </div>
  );
}
