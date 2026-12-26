// The explicit end of my day (spec 4.9). Nothing in the app stops working.
import { COLL } from './config';
import { localDay, today } from './clock';
import { emit } from './events';
import { writeMine } from './mine';
import { crew, db } from './platform';
import { port } from './ports';
import { dayDoc, whenLoaded } from './store';
import type { DayKey, MemberId, TuckReason } from './types';

const done = new Set<string>();

export function isTucked(memberId: MemberId): boolean {
  return dayDoc(localDay(memberId))?.tucked?.[memberId] === true;
}

export async function tuckIn(why: TuckReason = 'manual'): Promise<void> {
  const c = crew();
  if (!c) return;
  const day: DayKey = today();
  const key = `${c.raftId}/${c.me}/${day}`;
  if (done.has(key)) return;
  done.add(key);
  await whenLoaded();
  if (dayDoc(day)?.tucked?.[c.me] === true) return;
  try {
    await db.merge(COLL.days, day, { day, tucked: { [c.me]: true } });
  } catch (err) {
    done.delete(key); // not saved, so asking again must work
    throw err;
  }
  await writeMine({}, why === 'ceiling' ? ['health.tucked', 'health.ceiling'] : ['health.tucked']);
  emit({ type: 'tucked', day, why });
  if (why !== 'ceiling') port('restRewards', day);
}
