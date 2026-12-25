// Outcomes, the weekly rope and the together meter (spec 4.8). Counters move only inside a batch that also carries a
// must-not-exist ledger write, so the same key counts once however many phones report it.
import { db, now } from '@/core/sdk';
import { activity, day } from '@/core/services';
import { getPref, setPref } from '@/core/prefs';
import { feed } from '../copy';
import { ArcadeError } from '../errors';
import { RAFT, outcomeIncs, weekView } from '../logic/rope';
import type { WeekDoc } from '../logic/rope';
import { docKey } from '../logic/sealed';
import { shiftDay } from '../logic/seeds';
import type { ArcadeGameId, KelpTugWeek, MemberId, OutcomeInput } from '../types';
import { availableGames, isInstalled } from './available';
import { C, background, guarded, id, incOps, json, loadLocal, readData, who, whoOrNull } from './io';
import { TOGETHER_PREFIX, grantCouple } from './rewards';
import { sweepSoon } from './signal';

export interface OutcomeDoc { gameId: ArcadeGameId; kind: 'versus' | 'coop'; winner?: MemberId | 'tie'; at: number; }
interface Queued extends OutcomeInput { at: number; space: string; }

export const OUTBOX_PREF = 'arcade-kit.outbox';
const OUTBOX_MAX = 50;
const HUB = 'arcade-daily-dip';

/** The game that most recently moved a counter on this phone: named on the milestone reward. */
let lastGame: ArcadeGameId | undefined;
export function noteGame(gameId: ArcadeGameId): void {
  lastGame = gameId;
}
const milestoneGame = (): ArcadeGameId => lastGame ?? availableGames()[0]?.id ?? 'arcade-tidestack';
/** Raft-wide lines belong to the Daily Dip hub when it is installed. */
const feedHome = (): { feature: string; link?: string } =>
  isInstalled(HUB) ? { feature: HUB, link: `/f/${HUB}/tug` } : { feature: milestoneGame() };

async function write(o: OutcomeInput, at: number): Promise<'ok' | 'taken' | 'offline'> {
  const doc: OutcomeDoc = { gameId: o.gameId, kind: o.kind, at, ...(o.kind === 'versus' ? { winner: o.winner ?? 'tie' } : {}) };
  return guarded(() => db.batch([
    { op: 'set', coll: C.outcomes, id: id(docKey(o.key)), data: json(doc), opts: { ifRev: 0 } },
    // The week the contest ended in, even when the write had to wait for a connection.
    ...incOps(outcomeIncs(o, day.weekKey(at))),
  ]));
}

const readOutbox = (): Queued[] => {
  const raw = getPref<Queued[]>(OUTBOX_PREF, []);
  return Array.isArray(raw) ? raw : [];
};

/** Moves the rope and the rivalry counters. Idempotent on `key`; safe to call on every phone that sees the result. */
export async function recordOutcome(o: OutcomeInput): Promise<void> {
  if (!o.key) throw new ArcadeError('context-mismatch', 'recordOutcome needs a key');
  const { spaceId } = who();
  await loadLocal(C.outcomes, C.weeks, C.rivalry);
  noteGame(o.gameId);
  if (readData(C.outcomes, docKey(o.key))) return;
  const at = now();
  if ((await write(o, at)) === 'offline') {
    const queued: Queued = { gameId: o.gameId, kind: o.kind, winner: o.winner, key: o.key, at, space: spaceId };
    setPref<Queued[]>(OUTBOX_PREF, [...readOutbox().filter((q) => q.key !== o.key), queued].slice(-OUTBOX_MAX));
  }
  sweepSoon();
}

/** Deliver outcomes that were reported without a connection. */
export async function flushOutbox(): Promise<void> {
  const { spaceId } = who();
  for (const item of readOutbox()) {
    if (item.space !== spaceId) continue;
    if ((await write(item, item.at)) === 'offline') return;
    setPref<Queued[]>(OUTBOX_PREF, readOutbox().filter((q) => q.key !== item.key));
  }
}

const readWeekDoc = (docId: string): WeekDoc | undefined => readData<WeekDoc>(C.weeks, docId);

export function readWeek(today: string): KelpTugWeek {
  const w = whoOrNull();
  return weekView(readWeekDoc, day.weekKey(today), day.weekKey(shiftDay(today, -7)), w?.me.id ?? '', w?.partner?.id);
}

const handled = new Set<string>();

/** Keyed work runs once per session; a failure is retried by the next sweep. */
function onceEver(key: string, what: string, run: () => Promise<unknown>): void {
  if (handled.has(key)) return;
  handled.add(key);
  background(what, async () => {
    try {
      await run();
    } catch (error) {
      handled.delete(key);
      throw error;
    }
  });
}

/** Together-meter milestone and last week's wrap-up. Called by the sweep. */
export function settleWeek(): void {
  const { me, partner } = who();
  if (!partner) return;
  const today = day.today();
  const view = readWeek(today);
  if (view.togetherFull) {
    onceEver(`${me.id}:full:${view.week}`, 'together meter', async () => {
      await grantCouple('coop.milestone', { gameId: milestoneGame(), key: TOGETHER_PREFIX + view.week });
      await activity.post({
        ...feedHome(), icon: '🌿', together: true, key: `ak:week-full:${view.week}`, text: feed.together(partner.name),
      });
    });
  }
  const lastWeek = day.weekKey(shiftDay(today, -7));
  const mine = readWeekDoc(`${lastWeek}.${me.id}`)?.knots ?? 0;
  const theirs = readWeekDoc(`${lastWeek}.${partner.id}`)?.knots ?? 0;
  const together = readWeekDoc(`${lastWeek}.${RAFT}`)?.together ?? 0;
  if (mine + theirs + together > 0) {
    onceEver(`${me.id}:week:${lastWeek}`, 'week wrap-up', () => activity.post({
      ...feedHome(), icon: '🪢', together: true, key: `ak:week:${lastWeek}`,
      text: feed.week(me.name, mine, partner.name, theirs, together),
    }));
  }
}
