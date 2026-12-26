// Reaction store (spec 4.6): one document per member per target.
import { useMemo } from 'react';
import { db, now, useCollection } from '@/core/sdk';
import { people, usePeople } from './ctx';
import { reactionId, refKey } from './ids';
import { COLL, cached } from './platform';
import { indexReactions, type ReactionDoc } from './threadRules';
import { oneEmoji } from './text';
import type { MemberId, UsRef } from './types';

const indexes = new WeakMap<object, Map<string, Record<MemberId, string>>>();

export function useReactions(target: UsRef): { mine?: string; theirs?: string } {
  const { me, partner } = usePeople();
  const { docs } = useCollection<ReactionDoc>(COLL.reactions);
  let index = indexes.get(docs);
  if (!index) indexes.set(docs, (index = indexReactions(docs)));
  const both = index.get(refKey(target));
  const mine = both?.[me.id];
  const theirs = partner ? both?.[partner.id] : undefined;
  return useMemo(() => ({ ...(mine ? { mine } : {}), ...(theirs ? { theirs } : {}) }), [mine, theirs]);
}

/** Set my one reaction to something; null clears it, and so does choosing the same emoji again. */
export async function react(target: UsRef, emoji: string | null): Promise<void> {
  const p = people();
  if (!p) return;
  await cached(COLL.reactions);
  const id = reactionId(target, p.tag);
  const current = db.get<ReactionDoc>(COLL.reactions, id);
  if (!emoji || current?.data.emoji === emoji) {
    if (current) await db.del(COLL.reactions, id);
    return;
  }
  await db.set(COLL.reactions, id, { key: refKey(target), by: p.me.id, emoji: oneEmoji(emoji), at: now() });
}
