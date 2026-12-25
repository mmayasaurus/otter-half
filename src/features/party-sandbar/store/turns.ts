// Where turn data comes from; nothing else in the Sandbar knows (spec 4.1.6).
//
// The Match kit has no query for "matches of another feature where it is my move" (docs/requests/
// party-sandbar--match-turns.md), so turns are read from the inbox: the kit posts one `turn` notice per match and
// clears it when the move is made.
import { useMemo } from 'react';
import { useInbox } from '@/core/services';
import type { ModuleId, TurnRef } from '../model/types';

export const TURN_MODULES: readonly ModuleId[] = [
  'party-dare-share', 'party-fishy', 'party-twenty', 'party-yarn', 'party-doodle', 'party-emoji', 'party-trivia',
];

export interface InboxLike { id: string; kind: string; feature: string; link: string | null; key: string | null; at: number }

const MATCH = /\/m\/([^/?#]+)/;
const newest = (a: InboxLike, b: InboxLike) => b.at - a.at || (a.id < b.id ? 1 : -1);

/**
 * One ref per match. A notice that names no match (play-kit's own "your turn", which links to the game's lobby)
 * stands for the game as a whole: it counts only while nothing else is known to be waiting there, so the same
 * round is never counted twice.
 */
export function turnRefsFromInbox(items: readonly InboxLike[], sessionIdsByModule: Readonly<Record<ModuleId, readonly string[]>>): Record<ModuleId, TurnRef[]> {
  const out: Record<ModuleId, TurnRef[]> = {};
  const seen = new Set<string>();
  const lobby: InboxLike[] = [];
  for (const item of [...items].sort(newest)) {
    if (item.kind !== 'turn' || !item.link?.startsWith('/f/') || !TURN_MODULES.includes(item.feature)) continue;
    const link = item.link;
    const parts = link.split(/[/?#]/);
    if ((sessionIdsByModule[item.feature] ?? []).some((id) => parts.includes(id))) continue;
    const once = [item.key && `${item.feature} k ${item.key}`, `${item.feature} l ${link}`].filter((k): k is string => Boolean(k));
    if (once.some((k) => seen.has(k))) continue;
    once.forEach((k) => seen.add(k));
    const match = MATCH.exec(link)?.[1];
    if (match) (out[item.feature] ??= []).push({ id: match, at: item.at, link });
    else lobby.push(item);
  }
  for (const item of lobby) {
    if (out[item.feature] || (sessionIdsByModule[item.feature] ?? []).length > 0) continue;
    out[item.feature] = [{ id: item.key ?? item.id, at: item.at, link: item.link! }];
  }
  return out;
}

export function useTurnRefs(sessionIdsByModule: Readonly<Record<ModuleId, readonly string[]>>): Record<ModuleId, TurnRef[]> {
  const { items } = useInbox();
  return useMemo(() => turnRefsFromInbox(items, sessionIdsByModule), [items, sessionIdsByModule]);
}
