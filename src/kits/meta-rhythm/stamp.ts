// "I did one meaningful thing today" (spec 4.2).
import { getPref, setPref } from '@/core/prefs';
import { COLL, PREFS, RHYTHM } from './config';
import { today } from './clock';
import { addDays, dayRange } from './daykey';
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

/** Halves on their way right now, so a healing run does not ask twice. */
const sending = new Set<string>();

/** My half of the day's pair, unless this phone already sent it. */
async function sendDay(day: DayKey): Promise<void> {
  const c = crew();
  if (!c) return;
  const key = `${c.raftId}/${c.me}/${day}`;
  const sent = (): string[] => getPref<string[]>(PREFS.daySent, []);
  if (sending.has(key) || sent().includes(key)) return;
  sending.add(key);
  try {
    const receipt = await half('pair.day', dayPairId(day));
    if (receipt && !receipt.pending) setPref(PREFS.daySent, [...sent().filter((k) => k !== key), key].slice(-RHYTHM.chartDays - 2));
  } finally {
    sending.delete(key);
  }
}

/** Send the half of any recent day whose stamp was saved just before the app was closed. */
export async function healDays(): Promise<void> {
  const me = crew()?.me;
  if (!me) return;
  const now = today();
  for (const day of dayRange(addDays(now, 1 - RHYTHM.chartDays), now)) if (dayDoc(day)?.stamps?.[me] === true) await sendDay(day);
}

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
    try {
      await db.merge(COLL.days, day, { day, stamps: { [c.me]: true }, ...(together ? { game: true } : {}) });
    } catch (err) {
      if (memo) done.set(memoKey, memo); // not saved: the next action of the day tries again
      else done.delete(memoKey);
      throw err;
    }
  }
  if (memo) {
    emit({ type: 'stamp', day, first: false });
    wake();
    return;
  }
  await whenLoaded();
  const first = !hadStamp && myRhythm().lastStampDay !== day;
  if (first) await writeMine({ lastStampDay: day }, [`kinds.${kind}`, 'health.days']);
  void sendDay(day);
  emit({ type: 'stamp', day, first });
  wake();
}
