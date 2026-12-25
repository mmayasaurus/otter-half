// "I did one meaningful thing today" (spec 4.2).
import { COLL } from './config';
import { today } from './clock';
import { emit } from './events';
import { writeMine } from './mine';
import { crew, db } from './platform';
import { half } from './purse';
import { dayDoc, myRhythm, start, whenLoaded } from './store';
import { wake } from './wake';
import type { DayKey, StampKind } from './types';

/** What this phone already stamped, so repeats cost nothing. */
const done = new Map<string, { together: boolean }>();

export const dayPairId = (day: DayKey): string => `day:${day}`;

/**
 * Stamp my today. Idempotent: call it wherever you would grant a reward. `together` marks a finished game both
 * partners took part in. `kind` and `moduleId` stay on my side; the partner only ever learns that a visit happened.
 */
export async function stampDay(kind: StampKind, moduleId: string, opts?: { together?: boolean }): Promise<void> {
  start();
  const c = crew();
  if (!c || !moduleId) return;
  const day = today();
  const memoKey = `${c.raftId}/${c.me}/${day}`;
  const together = opts?.together === true;
  const memo = done.get(memoKey);
  if (memo && (memo.together || !together)) return;
  done.set(memoKey, { together: together || memo?.together === true });

  const cached = dayDoc(day);
  const hadStamp = cached?.stamps?.[c.me] === true;
  if (!hadStamp || (together && cached?.game !== true)) {
    // Written before anything is awaited: closing the app right after an action must not lose the day.
    await db.merge(COLL.days, day, { day, stamps: { [c.me]: true }, ...(together ? { game: true } : {}) });
  }
  if (memo) {
    emit({ type: 'stamp', day, first: false });
    wake();
    return;
  }
  await whenLoaded();
  const first = !hadStamp && myRhythm().lastStampDay !== day;
  if (first) await writeMine({ lastStampDay: day }, [`kinds.${kind}`, 'health.days']);
  void half('pair.day', dayPairId(day));
  emit({ type: 'stamp', day, first });
  wake();
}
