// Lantern Decks — hearts: one document per card per person (spec sections 3.8 and 4.7). Pure.
import type { MemberId, Prompt } from '@/kits/us-prompt-kit';
import type { HeartDoc } from './session';

export function heartId(promptId: string, member: MemberId): string {
  return `${promptId}.${member}`;
}

export interface HeartedCard { promptId: string; prompt: Prompt; mine: boolean; theirs: boolean; at: number }

/** One row per card, newest heart first. Hearts of people who are not on this Raft any more are left out. */
export function groupHearts(hearts: readonly HeartDoc[], me: MemberId, partner: MemberId | null): HeartedCard[] {
  const cards = new Map<string, HeartedCard>();
  for (const h of hearts) {
    const mine = h.by === me;
    if (!mine && h.by !== partner) continue;
    const old = cards.get(h.promptId);
    cards.set(h.promptId, {
      promptId: h.promptId,
      prompt: !old || h.at >= old.at ? h.prompt : old.prompt,
      mine: mine || (old?.mine ?? false),
      theirs: !mine || (old?.theirs ?? false),
      at: Math.max(h.at, old?.at ?? 0),
    });
  }
  return [...cards.values()].sort((a, b) => b.at - a.at || (a.promptId < b.promptId ? -1 : 1));
}

export type HeartFilter = 'all' | 'ours' | 'mine' | 'theirs';

export function filterHearts(cards: readonly HeartedCard[], filter: HeartFilter): HeartedCard[] {
  if (filter === 'all') return cards.slice();
  return cards.filter((c) => (filter === 'ours' ? c.mine && c.theirs : filter === 'mine' ? c.mine : c.theirs));
}
