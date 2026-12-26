// Gentle tallies: how often, on how many days. No run, no best run, no reset (spec 4.10).
import { COLL } from './config';
import { today } from './clock';
import { crew, db } from './platform';
import type { BatchOp } from './platform';
import { dayDoc, start, tallyDoc } from './store';
import { tallyDay, tallyId, tallyView } from './tallyview';
import type { TallyView, TallyWho } from './tallyview';
import type { DayKey, MemberId } from './types';

export type { TallyWho } from './tallyview';

const ashoreOn = (day: DayKey, id: MemberId): boolean => dayDoc(day)?.ashore?.[id] === true;

export function readTally(scope: string, who: TallyWho): TallyView {
  const c = crew();
  if (!c) return tallyView(undefined, who, '', [], today(), () => false);
  return tallyView(tallyDoc(tallyId(scope, who, c.me)), who, c.me, c.members, today(), ashoreOn);
}

/** Count something `n` times (default 1) and mark today as a day it happened. Not a stamp. */
export async function bumpTally(scope: string, who: TallyWho = 'raft', n = 1): Promise<void> {
  const by = Math.floor(n);
  if (!(by >= 1)) return;
  start();
  const c = crew();
  if (!c) return;
  const id = tallyId(scope, who, c.me);
  // Nothing is read first: both operations only add, whatever this phone knows of the document.
  const ops: BatchOp[] = [
    { op: 'merge', coll: COLL.tally, id, patch: { days: { [c.me]: tallyDay(today()) } }, opts: { private: who === 'me' } },
    { op: 'inc', coll: COLL.tally, id, field: 'total', by },
  ];
  await db.batch(ops);
}
