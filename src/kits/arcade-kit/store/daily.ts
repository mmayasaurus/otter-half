// The daily dip's data (spec 4.5): the pinned pick, sealed entries, closing, both-dipped effects and the shoreline.
import { db, now } from '@/core/sdk';
import { activity, day, notify } from '@/core/services';
import { findVariant, getGame } from '../catalog';
import { feed, push } from '../copy';
import { acceptsEntry, dailyCollection, dailyView, keptDip, nextDailyAction, pickDaily } from '../logic/daily';
import type { DailyEntry, DailyPick, DayDoc } from '../logic/daily';
import { dailyLink } from '../logic/links';
import { dailyInc } from '../logic/rope';
import { dailyScope } from '../logic/sealed';
import { shiftDay } from '../logic/seeds';
import type { ArcadeGameId, DailyView } from '../types';
import { availableGames, isInstalled } from './available';
import { background, guarded, id, incOps, json, loadLocal, readDoc, who, whoOrNull } from './io';
import { grantCouple } from './rewards';
import { putSealed, putVoid, readPair } from './sealed';
import { isDailyMounted, sweepNow } from './signal';

export const dailyReadyKey = (raftDay: string): string => `ak:dip:${raftDay}:rev`;
const DAILY_HUB = 'arcade-daily-dip';

export const readDay = (raftDay: string): DayDoc | undefined => readDoc<DayDoc>(dailyCollection(raftDay), raftDay)?.data ?? undefined;

/** This phone's own computation of the pick; the pinned document wins over it. */
export function localPick(raftDay: string): DailyPick | undefined {
  const w = whoOrNull();
  if (!w) return undefined;
  return pickDaily(w.spaceId, raftDay, availableGames(), readDay(shiftDay(raftDay, -1))?.gameId);
}

export function readDaily(raftDay: string): DailyView | undefined {
  const w = whoOrNull();
  if (!w) return undefined;
  const pin = readDay(raftDay);
  return dailyView({
    raftDay, today: day.today(), me: w.me.id, pin, pick: pin ? undefined : localPick(raftDay),
    pair: readPair<DailyEntry>(dailyScope(raftDay)), installed: isInstalled, variant: findVariant,
  });
}

/** Where a finished day is opened: the Daily Dip hub when it is installed, otherwise the game itself. */
export function dailyRevealLink(view: Pick<DailyView, 'raftDay' | 'gameId'>): string {
  return isInstalled(DAILY_HUB) ? `/f/${DAILY_HUB}/reveal/${view.raftDay}` : dailyLink(view);
}

/** First phone online writes today's pick; a conflict just means the partner's phone was first. */
export async function pinToday(): Promise<void> {
  const today = day.today();
  if (readDoc(dailyCollection(today), today)) return;
  const pick = localPick(today);
  if (pick) await guarded(() => db.set(dailyCollection(today), id(today), json(pick), { ifRev: 0 }));
}

/** May this run be my entry for `raftDay`? */
export function dailyAccepts(raftDay: string): boolean {
  return acceptsEntry(raftDay, day.today()) && !readPair(dailyScope(raftDay)).mineIn;
}

/** My one counted dip of the day. The caller has checked dailyAccepts. */
export async function enterDaily(raftDay: string, entry: Omit<DailyEntry, 'onDay'>): Promise<void> {
  await putSealed<DailyEntry>(dailyScope(raftDay), { ...entry, onDay: raftDay === day.today() });
  background('daily rules version', async () => {
    const pin = readDay(raftDay);
    if (pin && pin.rulesVersion === undefined) {
      await db.merge(dailyCollection(raftDay), raftDay, { rulesVersion: entry.rulesVersion });
    }
  });
}

/** Evaluate today and the two days before it. Called by the sweep. */
export async function settleDaily(): Promise<void> {
  const today = day.today();
  const { me } = who();
  for (const back of [0, 1, 2]) {
    const raftDay = shiftDay(today, -back);
    const coll = dailyCollection(raftDay);
    const doc = readDoc<DayDoc>(coll, raftDay);
    const action = nextDailyAction({
      raftDay, today, me: me.id, pin: doc?.data, pair: readPair<DailyEntry>(dailyScope(raftDay)),
      mounted: isDailyMounted(raftDay), variant: findVariant,
    });
    if (action?.type === 'void') await guarded(() => putVoid(dailyScope(raftDay)));
    else if (action?.type === 'keep-score') await db.merge(coll, raftDay, { scores: { [me.id]: action.score } });
    else if (action?.type === 'both') {
      const partnerId = who().partner?.id;
      if (!partnerId) continue;
      const { mine, theirs } = action;
      const patch: Partial<DayDoc> = {
        // Offline all day and never pinned: the first settled entry stands in for the missing pin.
        ...(doc ? {} : { gameId: mine.gameId as ArcadeGameId, variantId: mine.variantId, seed: mine.seed }),
        ...(doc?.data.rulesVersion === undefined ? { rulesVersion: (mine.at <= theirs.at ? mine : theirs).rulesVersion } : {}),
        both: true, pairScore: action.pairScore, revealedAt: now(),
        ...(action.split ? { split: true } : {}), ...(action.mixedRules ? { mixedRules: true } : {}),
        scores: { [me.id]: mine.score, [partnerId]: theirs.score },
        kept: { [me.id]: keptDip(mine), [partnerId]: keptDip(theirs) },
      };
      const result = await guarded(() => db.batch([
        { op: 'merge', coll, id: id(raftDay), patch: json(patch), opts: { ifRev: doc?.rev ?? 0 } },
        ...incOps([dailyInc(day.weekKey(now()))]),
      ]));
      if (result === 'ok' && mine.at >= theirs.at) {
        const view = readDaily(raftDay);
        if (view) background('daily notification', () => notify.partner({
          feature: view.gameId, kind: 'info', key: dailyReadyKey(raftDay), link: dailyRevealLink(view),
          title: push.dailyReady, body: push.dailyReadyBody(getGame(view.gameId).title),
        }));
      }
    }
    if (readDay(raftDay)?.both) background('daily rewards', () => bothDipped(raftDay));
  }
}

const rewarded = new Set<string>();

/** Paid and posted once per Raft whichever phone gets here first; every step is keyed. */
async function bothDipped(raftDay: string): Promise<void> {
  const w = who();
  const once = `${w.me.id}:${raftDay}`;
  if (rewarded.has(once) || !w.partner) return;
  rewarded.add(once);
  try {
    const pin = readDay(raftDay);
    if (!pin?.both) return;
    await grantCouple('daily.both', { gameId: pin.gameId, key: raftDay });
    await activity.post({
      feature: isInstalled(DAILY_HUB) ? DAILY_HUB : pin.gameId, icon: getGame(pin.gameId).icon, together: true,
      link: dailyRevealLink({ raftDay, gameId: pin.gameId }), key: `ak:dipfeed:${raftDay}`,
      text: feed.daily(getGame(pin.gameId).title),
    });
  } catch (error) {
    rewarded.delete(once); // the next sweep tries again
    throw error;
  }
}

/** The reveal has been opened: remember it, and take the "ready to open" item out of my inbox. */
export function markDailySeen(raftDay: string): void {
  background('mark daily seen', async () => {
    const coll = dailyCollection(raftDay);
    await loadLocal(coll);
    const { me } = who();
    // Only a day that still has something to open: older ones are never held back, so replays write nothing.
    if (readDaily(raftDay)?.unopened) {
      // Opened before the sweep has settled a day nobody pinned: a merge now would create a day without a game.
      if (!readDay(raftDay)) await sweepNow();
      if (readDay(raftDay)) await db.merge(coll, id(raftDay), { seen: { [me.id]: true } });
    }
    await notify.clear(dailyReadyKey(raftDay));
  });
}

export function dailyCollections(today: string): string[] {
  const names = [0, 1, 2].map((back) => dailyCollection(shiftDay(today, -back)));
  return [...new Set(names)];
}

