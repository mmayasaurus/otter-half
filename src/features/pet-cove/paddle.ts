// The side effects of founding, the First Paddle and the welcome parcel (spec 4.7). The rules themselves are the
// pure functions in first/firstRun.ts; this file only talks to the kits, the documents and the services.
import { rng } from '@/core/gamekit';
import { ConflictError, OfflineError, db, now } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { activity, rewards } from '@/core/services';
import { setWhereabouts } from '@/kits/pet-cove-kit';
import type { Whereabouts } from '@/kits/pet-cove-kit';
import { STARTER_KIT, findItems, goodsReady, grantItem, itemName, pickUnowned } from '@/kits/pet-goods-kit';
import { neighbourNote, storyIdFor } from './content';
import { claimWelcome, firstRunReducer, leaveWelcome, welcomeCandidates } from './first/firstRun';
import type { FirstEvent } from './first/firstRun';
import { aside } from './state';
import { S, withArticle } from './strings';
import { COVE_COLL, COVE_ID, ME_COLL } from './types';
import type { CoveDoc, FirstRun, ItemId, MyCoveDoc, Welcome } from './types';

type Step = (ev: FirstEvent) => FirstRun;

/** Keepsakes a newcomer may be handed: the common ones, minus what the goods kit already gives everybody. */
export function keepsakePool(): ItemId[] {
  const everyoneHas = new Set<ItemId>([...STARTER_KIT.member, ...STARTER_KIT.raft]);
  return findItems({ kind: 'keepsake', rarity: 'common' }).map((i) => i.id).filter((id) => !everyoneHas.has(id));
}

export function candidates(raftId: string): ItemId[] {
  return welcomeCandidates(keepsakePool(), (items) => rng('welcome:' + raftId).shuffle([...items]));
}

/**
 * Claim the empty Cove as its founder. 'theirs' means the partner got there first; 'pending' means there was no
 * signal, and the Float asks again each time it opens.
 */
export async function found(meId: string): Promise<'mine' | 'theirs' | 'pending'> {
  try {
    await db.load(COVE_COLL);
    const there = db.get<CoveDoc>(COVE_COLL, COVE_ID)?.data;
    if (there) return there.foundedBy === meId ? 'mine' : 'theirs';
    await db.set(COVE_COLL, COVE_ID, { foundedBy: meId, foundedAt: now(), welcome: null } as unknown as Json, { ifRev: 0 });
  } catch (error) {
    if (error instanceof OfflineError) return 'pending';
    // the refusal brought the winning document with it
    if (error instanceof ConflictError) return db.get<CoveDoc>(COVE_COLL, COVE_ID)?.data?.foundedBy === meId ? 'mine' : 'theirs';
    throw error;
  }
  aside('the founding moment', activity.post({ feature: 'pet-cove', text: S.feedFounded, icon: '🌿', key: 'pet-cove:founded' }));
  return 'mine';
}

/** Send my otter round the point. Returns false when a real voyage is already out, which ends first run. */
export async function launchPaddle(meId: string, mine: Whereabouts, step: Step): Promise<boolean> {
  const at = now();
  const reward = (): void => aside('the first-run reward', rewards.grant({
    feature: 'pet-cove', reason: 'pet.first-run', shells: 10, xp: 5, key: `pet-cove:first-run:${meId}`,
  }));
  if (mine.state === 'voyage' && mine.until > at) {
    step({ type: 'launch-skipped', now: at });
    reward();
    return false;
  }
  await goodsReady();
  const findItemId = pickUnowned(keepsakePool(), 'first:' + meId) ?? 'shells';
  const fr = step({ type: 'launch', now: at, storyId: storyIdFor(meId), findItemId });
  if (fr.paddle) aside('the paddle flag', setWhereabouts({ state: 'voyage', until: fr.paddle.backAt, label: S.firstPaddleLabel }));
  reward();
  return true;
}

/** Bring a due First Paddle home. Another module may have moved my otter since: then only my own record changes. */
export function landPaddle(fr: FirstRun, mine: Whereabouts, step: Step): void {
  if (fr.state !== 'paddling' || !fr.paddle || now() < fr.paddle.backAt) return;
  step({ type: 'tick', now: now() });
  if (mine.state === 'voyage' && mine.label === S.firstPaddleLabel && mine.until === fr.paddle.backAt) {
    aside('coming home', setWhereabouts({ state: 'home' }));
  }
}

/** The name of a find, as it reads in a sentence. */
export const findPhrase = (id: ItemId | 'shells'): string => (id === 'shells' ? S.shellsFind : withArticle(itemName(id)));

/*
 * In the three functions below the callback of db.update returns `cur` itself for "leave it as it is": returning
 * undefined would delete the document.
 */

/**
 * "Keep it": the compare-and-set on my private doc decides which of my devices hands the find over, so it is
 * granted once. False when it was kept already.
 */
export async function keepFind(meId: string): Promise<boolean> {
  await goodsReady();
  let won: FirstRun | null = null;
  await db.update<MyCoveDoc>(ME_COLL, meId, (cur) => {
    won = null;
    if (!cur?.firstRun) return cur;
    const next = firstRunReducer(cur.firstRun, { type: 'keep', now: now() });
    if (next === cur.firstRun) return cur;
    won = next;
    return { ...cur, firstRun: next };
  });
  const find = (won as FirstRun | null)?.paddle?.findItemId;
  if (!find) return false;
  if (find === 'shells') {
    await rewards.grant({ feature: 'pet-cove', reason: 'pet.first-find', shells: 10, key: `pet-cove:first-find:${meId}` });
  } else {
    await grantItem(find, { to: meId, via: 'starter', key: `cove:first:${meId}` });
  }
  aside('the paddle moment', activity.post({ feature: 'pet-cove', text: S.feedPaddle(findPhrase(find)), icon: '🌊', key: `pet-cove:first-paddle:${meId}` }));
  return true;
}

/** Founder: leave (or change) the parcel. False when it has already been found. */
export async function leaveParcel(meId: string, itemId: ItemId, note: string): Promise<boolean> {
  let left = false;
  await db.update<CoveDoc>(COVE_COLL, COVE_ID, (cur) => {
    left = false;
    if (!cur) return cur;
    const next = leaveWelcome(cur, meId, itemId, note);
    if (next === cur) return cur;
    left = true;
    return next;
  });
  return left;
}

/** Second partner: open the welcome parcel. Null when there is nothing to claim. */
export async function openWelcome(meId: string, raftId: string): Promise<Welcome | null> {
  await goodsReady();
  const fallback = { itemId: candidates(raftId)[0], note: neighbourNote(raftId) };
  let got: Welcome | null = null;
  await db.update<CoveDoc>(COVE_COLL, COVE_ID, (cur) => {
    got = null;
    const next = cur ? claimWelcome(cur, meId, now(), fallback) : null;
    if (!next) return cur;
    got = next.welcome;
    return next;
  });
  const welcome = got as Welcome | null;
  if (!welcome) return null;
  await grantItem(welcome.itemId, { to: meId, via: 'starter', key: 'cove:welcome', meta: { from: welcome.from }, quiet: true });
  aside('the both-home Pearl', rewards.grant({ feature: 'pet-cove', reason: 'pet.both-home', pearls: 1, xp: 10, key: 'pet-cove:both-home' }));
  aside('the arrival moment', activity.post({ feature: 'pet-cove', text: S.feedArrived, icon: '🏡', together: true, key: `pet-cove:arrived:${meId}` }));
  return welcome;
}
