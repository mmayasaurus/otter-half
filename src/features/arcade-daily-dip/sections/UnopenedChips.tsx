import { usePartner } from '@/core/sdk';
import { Chip } from '@/core/ui';
import type { DipLogApi } from '../hooks/useMyDipLog';
import { findGame } from '../hooks/useDip';
import { useWays } from '../hooks/useWays';
import { shortWeekday, weekday } from '../logic/dayWords';
import type { ShoreDay } from '../logic/shoreline';

/** Shells I have not opened yet, oldest first. */
export function UnopenedChips({ unopened, log }: { unopened: ShoreDay[]; log: DipLogApi }) {
  const { enter } = useWays();
  const partner = usePartner();
  if (unopened.length === 0) return null;
  return (
    <div data-testid="dip-unopened">
      <p className="mb-2 text-sm font-bold text-ink-2" id="dip-unopened-label">Unopened shells</p>
      <ul className="flex flex-wrap gap-2.5" aria-labelledby="dip-unopened-label">
        {unopened.map((d) => (
          <li key={d.raftDay} className="max-w-full">
            <Chip icon="🐚" tone="accent" onClick={() => enter(`/reveal/${d.raftDay}`)}>
              {log.seenOf(d.raftDay) === 'solo'
                ? `${partner?.name ?? 'Your partner'}’s ${weekday(d.raftDay)} dip came in`
                : `${shortWeekday(d.raftDay)} · ${findGame(d.gameId)?.title ?? 'A pool from another tide'}`}
            </Chip>
          </li>
        ))}
      </ul>
    </div>
  );
}
