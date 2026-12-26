// Taking invitations out of both inboxes once they can no longer be taken up. Clearing what is gone costs nothing.
import { now } from '@/core/sdk';
import { day, notify } from '@/core/services';
import { recentCare, sbsKey } from './care';
import { COVE } from './constants';
import { addDays } from './logic/dates';
import { countedDay, entriesFor } from './logic/due';
import { nightKeyIn } from './logic/raftMath';
import { raftSoloKey } from './nights';
import { items, nights } from './store';

const LOOKBACK = 7;

/** "There is a paw free", for nights that are over. */
export async function tidyNights(): Promise<void> {
  const tonight = nightKeyIn(now());
  for (const n of nights()) if (n.night < tonight && n.night >= addDays(tonight, -LOOKBACK) && !n.paid) await notify.clear(raftSoloKey(n.night));
}

/**
 * "Add your paw", when it is no longer needed: we both marked it on the same day without seeing the other's mark yet
 * (that is a pair already), or its day-long window has passed.
 */
export async function tidyPaws(): Promise<void> {
  const today = day.today();
  const recent = recentCare(today).filter((e) => e.together && !e.confirms && e.day >= addDays(today, -LOOKBACK));
  for (const item of items()) {
    if (item.mode !== 'side-by-side') continue;
    const marks = entriesFor(item, recent);
    for (const e of marks) {
      const paired = marks.some((x) => x.by !== e.by && countedDay(x) === countedDay(e));
      if (paired || now() - e.at >= COVE.pawWindowMs) await notify.clear(sbsKey(e.id));
    }
  }
}
