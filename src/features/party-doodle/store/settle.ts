// Turning finished rounds into gallery entries and shared totals, exactly once for the pair (spec 4.8), paying each
// partner once (4.10) and tidying up (4.13). Nothing else in the module changes the totals.
import { ConflictError, OfflineError, db, now } from '@/core/sdk';
import type { BatchOp, Json } from '@/core/sdk';
import { day } from '@/core/services';
import { finishPlay } from '@/kits/party-play-kit';
import type { FinishResult } from '@/kits/party-play-kit';
import { COLL, DAY_MS, HOUSEKEEPING_WRITES, ID, KEEP_MATCH_DAYS, KEEP_SET_DAYS, STALE_DAYS, TITLE, isMilestone } from '../config';
import { isIdle } from '../logic/set';
import { ZERO, applyResult } from '../logic/tallies';
import type { GalleryEntry, MemberId, RoundView, Tallies } from '../logic/types';
import { galleryColl, monthBefore, paidToday, starsFor, tierFor, utcMonth } from '../logic/views';
import { unveil } from '../logic/veil';
import { deleteDraft, readDraft } from './draft';
import { entryNow, rowsNow, thumbOf } from './gallery';
import type { GalleryRow } from './gallery';
import { forgetRound, loadRounds, playRound, roundsNow } from './rounds';
import { setsNow } from './sets';

export const RAFT = 'raft';

/** Finished rounds that count: everything except a dropped or called-off one. */
export const countable = (rounds: readonly RoundView[]): RoundView[] =>
  rounds.filter((r) => r.status === 'finished' && r.finishedAt !== null && r.state.outcome !== null && r.state.outcome !== 'dropped')
    .sort((a, b) => a.finishedAt! - b.finishedAt! || a.id.localeCompare(b.id));

/** The gallery entry of a finished round, without its place in the run. */
export function entryOf(r: RoundView): Omit<GalleryEntry, 'runAfter' | 'newBest'> {
  const { config: c, state: s } = r;
  const thumb = thumbOf(c.ink?.id);
  return {
    v: 1, kind: c.kind, pace: c.pace, drawer: r.drawerId, guesser: r.guesserId,
    word: unveil(c.a, c.rid), tier: c.tier, source: c.source,
    outcome: s.outcome as GalleryEntry['outcome'], points: s.points, hints: s.hints.length, guesses: s.guesses, at: r.finishedAt!,
    ...(c.authorId ? { authorId: c.authorId } : {}),
    ...(c.cardId ? { cardId: c.cardId } : {}),
    ...(c.ink ? { ink: c.ink } : {}),
    ...(thumb ? { thumb } : {}),
    ...(c.clue ? { clue: c.clue } : {}),
    ...(c.set ? { setId: c.set.id } : {}),
  };
}

async function settleOne(r: RoundView): Promise<void> {
  const coll = galleryColl(utcMonth(r.finishedAt!));
  await Promise.all([db.load(coll), db.load(COLL.tallies)]);
  for (let attempt = 0; attempt < 5; attempt++) {
    if (db.get(coll, r.id) || !db.get(COLL.matches, r.id)) return;
    const doc = db.get<Tallies>(COLL.tallies, RAFT);
    const entry = entryOf(r);
    const { next, runAfter, newBest } = applyResult(doc?.data ?? ZERO, entry);
    const ops: BatchOp[] = [
      { op: 'set', coll, id: r.id, data: { ...entry, runAfter, newBest } as unknown as Json, opts: { ifRev: 0 } },
      { op: 'set', coll: COLL.tallies, id: RAFT, data: next as unknown as Json, opts: { ifRev: doc?.rev ?? 0 } },
    ];
    try {
      await db.batch(ops);
      return;
    } catch (e) {
      if (!(e instanceof ConflictError)) throw e;
      // the other phone was faster: its version arrives with the refusal or a moment later
      await new Promise((done) => setTimeout(done, 60 * (attempt + 1)));
    }
  }
}

let settling: Promise<void> | null = null;
let again = false;
/**
 * Settles every finished round that has no gallery entry yet, oldest first. Call it only while the collections are
 * fresh (online and not syncing): a phone that is still catching up could mistake a removed doodle for a new one.
 */
export function settlePending(me: MemberId): Promise<void> {
  if (settling) {
    again = true;
    return settling;
  }
  settling = (async () => {
    try {
      do {
        again = false;
        for (const r of countable(await loadRounds(me))) await settleOne(r);
      } while (again);
    } catch (e) {
      if (!(e instanceof OfflineError)) console.warn('[party-doodle] a finished round could not be settled yet', e);
    } finally {
      settling = null;
    }
  })();
  return settling;
}

// ---- my reward for a round ------------------------------------------------------------------------------------------

/** Results opened on this phone since it started: the lobby need not wait for the document to say so. */
export const seenHere = new Set<string>();
const finishing = new Map<string, Promise<FinishResult | undefined>>();
/** One after the other, so that the daily limit sees every earlier one. */
let line: Promise<unknown> = Promise.resolve();

/** Pays and counts a settled round for me, the first time I see it. Safe to call again. */
export function finishForMe(row: GalleryRow, me: MemberId): Promise<FinishResult | undefined> {
  seenHere.add(row.id);
  const going = finishing.get(row.id);
  if (going) return going;
  const job = line.then(() => finishNow(row, me)).catch((e: unknown) => {
    if (!(e instanceof OfflineError)) console.warn('[party-doodle] a reward will be tried again next time', e);
    return undefined;
  }).finally(() => finishing.delete(row.id));
  finishing.set(row.id, job);
  line = job;
  return job;
}

async function finishNow(row: GalleryRow, me: MemberId): Promise<FinishResult | undefined> {
  if (entryNow(row.month, row.id)?.seen?.[me]) return undefined;
  const month = utcMonth(now());
  const months = [month, monthBefore(month)];
  await Promise.all(months.map((m) => db.load(galleryColl(m))));
  const today = day.today();
  const tier = tierFor(row.outcome, paidToday(months.flatMap(rowsNow), me, today));
  const solved = row.outcome === 'solved';
  const result = await finishPlay({ id: row.id, moduleId: ID }, {
    tier,
    mode: row.pace === 'live' ? 'live' : 'classic',
    outcome: { kind: 'coop', stars: starsFor(row), best: row.newBest },
    participants: [row.drawer, row.guesser],
    stats: { rounds: 1, solved: solved ? 1 : 0 },
    bests: { run: row.runAfter },
    feed: row.newBest && isMilestone(row.runAfter) ? { text: `reached a run of ${row.runAfter} in ${TITLE}` } : null,
    summaryLine: solved ? `Solved a doodle in ${TITLE}` : `Drew and guessed in ${TITLE}`,
  });
  await db.merge(galleryColl(row.month), row.id, {
    seen: { [me]: now() }, ...(tier === 'quick' ? { paid: { [me]: today } } : {}),
  });
  return result;
}

// ---- tidying up -----------------------------------------------------------------------------------------------------

/** Rounds waiting for my guess whose word rests are let go, whoever put it to rest. */
async function dropResting(me: MemberId, resting: ReadonlySet<string>): Promise<number> {
  const mine = (await loadRounds(me))
    .filter((r) => r.status === 'active' && !r.iDraw && r.config.cardId && resting.has(r.config.cardId)).slice(0, HOUSEKEEPING_WRITES);
  for (const r of mine) await playRound(r.id, { t: 'drop' });
  return mine.length;
}

let lastTidy = 0;
/** At most ten writes, best effort. Everything but the resting words waits a few minutes between two rounds of tidying. */
export async function housekeeping(me: MemberId, resting: ReadonlySet<string>): Promise<void> {
  const t = now();
  const old = (since: number, days: number): boolean => t - since > days * DAY_MS;
  try {
    let budget = HOUSEKEEPING_WRITES - (resting.size ? await dropResting(me, resting) : 0);
    if (t - lastTidy < 5 * 60_000) return;
    lastTidy = t;
    await Promise.all([loadRounds(me), db.load(COLL.sets)]);
    for (const r of roundsNow(me)) {
      if (budget <= 0) return;
      if (r.status === 'active') {
        if (old(r.updatedAt, STALE_DAYS)) {
          await forgetRound(r, { ink: true });
          budget -= 3;
        }
        continue;
      }
      const end = r.finishedAt ?? r.updatedAt;
      if (r.status === 'abandoned' || r.state.outcome === 'dropped') {
        if (!old(end, r.status === 'abandoned' ? KEEP_MATCH_DAYS : 1)) continue;
        await forgetRound(r, { ink: true });
        budget -= 2;
      } else if (old(end, KEEP_MATCH_DAYS)) {
        await db.load(galleryColl(utcMonth(end)));
        if (!entryNow(utcMonth(end), r.id)) continue;
        await forgetRound(r, { ink: false });
        budget -= 1;
      }
    }
    for (const s of setsNow()) {
      if (budget <= 0) return;
      if ((s.set.status === 'done' || isIdle(s.set, t)) && old(s.set.updatedAt, KEEP_SET_DAYS)) {
        await db.del(COLL.sets, s.id);
        budget -= 1;
      }
    }
    const live = await readDraft(me, 'live');
    if (live?.set && budget > 0) {
      const home = setsNow().find((s) => s.id === live.set!.id);
      if (!home || home.set.status === 'done' || isIdle(home.set, t)) await deleteDraft(me, 'live');
    }
  } catch (e) {
    if (!(e instanceof OfflineError)) console.warn('[party-doodle] tidying up stopped early', e);
  }
}

