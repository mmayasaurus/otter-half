// Tidying up from the lobby: at most ten writes, best effort, never a word about it (spec 4.7, 4.11).
import { OfflineError, db, now } from '@/core/sdk';
import { COLL, DAY_MS, HOUSEKEEPING_WRITES, KEEP_MATCH_DAYS, KEEP_SET_DAYS, STALE_DAYS, shelfColl } from '../config';
import { utcMonth } from '../logic/shelf';
import type { MemberId } from '../logic/types';
import { dropDraft, isResting, readDraft } from './desk';
import { forgetGlyph, loadRounds, playGlyph, roundsNow } from './rounds';
import { entryNow } from './shelf';
import { tradesNow } from './trades';

/** Glyphs waiting for my guess whose card rests are let go, whoever put it to rest. */
async function dropResting(me: MemberId, resting: ReadonlySet<string>): Promise<number> {
  const mine = (await loadRounds(me)).filter((r) => r.status === 'active' && !r.iMade && isResting(r, resting)).slice(0, HOUSEKEEPING_WRITES);
  for (const r of mine) await playGlyph(r.id, { k: 'drop' });
  return mine.length;
}

async function tidyGlyphs(me: MemberId, budget: number): Promise<number> {
  const t = now();
  const old = (since: number, days: number): boolean => t - since > days * DAY_MS;
  let left = budget;
  for (const r of roundsNow(me)) {
    if (left <= 0) break;
    if (r.status === 'active') {
      if (!old(r.updatedAt, STALE_DAYS)) continue;
      left -= 1; // and one for its notice
    } else {
      const end = r.finishedAt ?? r.updatedAt;
      if (!old(end, KEEP_MATCH_DAYS)) continue;
      if (r.status === 'finished' && r.state.outcome !== 'dropped') {
        await db.load(shelfColl(utcMonth(end)));
        if (!entryNow(utcMonth(end), r.id)) continue; // not settled yet
      }
    }
    await forgetGlyph(r);
    left -= 1;
  }
  return left;
}

async function tidyTrades(me: MemberId, budget: number): Promise<void> {
  const t = now();
  let left = budget;
  for (const { id, set } of tradesNow()) {
    if (left <= 0) return;
    // a finished one stays for a day, so that both phones can still open its summary
    const done = set.status === 'done' && t - set.createdAt > DAY_MS;
    if (!done && t - set.createdAt <= KEEP_SET_DAYS * DAY_MS) continue;
    await db.del(COLL.sets, id);
    left -= 1;
  }
  const draft = await readDraft(me, 'trade');
  if (!draft || left <= 0) return;
  const home = tradesNow().find((s) => s.id === draft.set);
  if (!home || home.set.status === 'done') await dropDraft(me, 'trade', draft.rid);
}

let last = 0;
/** Everything but the resting cards waits a few minutes between two rounds of tidying. */
export async function housekeeping(me: MemberId, resting: ReadonlySet<string>): Promise<void> {
  try {
    let budget = HOUSEKEEPING_WRITES - (resting.size ? await dropResting(me, resting) : 0);
    if (now() - last < 5 * 60_000) return;
    last = now();
    await Promise.all([loadRounds(me), db.load(COLL.sets)]);
    budget = await tidyGlyphs(me, budget);
    await tidyTrades(me, budget);
  } catch (e) {
    if (!(e instanceof OfflineError)) console.warn('[party-emoji] tidying up stopped early', e);
  }
}
