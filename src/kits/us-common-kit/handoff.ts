// Handoffs: a private draft for another feature's "new" screen (spec 4.4). The rules are in handoffRules.ts.
import { useCallback, useMemo } from 'react';
import { db, newId, now, useCollection, type Json } from '@/core/sdk';
import { go, link } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { people, usePeople } from './ctx';
import { HANDOFF_ROUTES, HANDOFF_TTL_MS, expiredDraftIds, pickDraft, routeMatches, sanitizeDraft, type HandoffDoc } from './handoffRules';
import { COLL, background, cached } from './platform';
import { useRerenderAt } from './time';
import type { Handoff, HandoffAction, HandoffDraft, UsModuleId } from './types';

/** Can `to` receive this action right now? Hide the button when it cannot. */
export function canHandoff(to: UsModuleId, action?: HandoffAction): boolean {
  const feature = getFeature(to);
  return feature != null && feature.status !== 'hidden' && routeMatches(to, action);
}

export async function deleteExpiredDrafts(): Promise<void> {
  await cached(COLL.handoffs);
  await Promise.all(expiredDraftIds(db.list<HandoffDoc>(COLL.handoffs), now()).map((id) => db.del(COLL.handoffs, id)));
}

/** Leave a draft only I can see, then open the feature that turns it into something. */
export function handoff(h: Handoff): void {
  if (!people() || !canHandoff(h.to, h.action)) return;
  const at = now();
  const data = { to: h.to, action: h.action, draft: sanitizeDraft(h), at, expiresAt: at + HANDOFF_TTL_MS };
  background('writing a handoff', db.set(COLL.handoffs, newId(), data as unknown as Json, { private: true }));
  background('deleting old handoffs', deleteExpiredDrafts());
  go(link(h.to, HANDOFF_ROUTES[h.action].route));
}

/** The newest live draft for an action, on the screen that receives it. Call `done()` on save and on cancel. */
export function useHandoff<A extends HandoffAction>(action: A): { draft: HandoffDraft<A>; done(): void } | null {
  usePeople();
  const { docs } = useCollection<HandoffDoc>(COLL.handoffs);
  const doc = pickDraft(docs, action, now());
  useRerenderAt(doc?.data?.expiresAt);
  const id = doc?.id ?? null;
  const draft = doc?.data?.draft as HandoffDraft<A> | undefined;
  const done = useCallback(() => {
    if (id) background('finishing a handoff', db.del(COLL.handoffs, id));
  }, [id]);
  return useMemo(() => (draft ? { draft, done } : null), [draft, done]);
}
