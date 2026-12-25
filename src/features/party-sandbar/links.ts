// Where the Sandbar sends people. The only file that knows how other party games are addressed.
import { go, link } from '@/core/nav';
import type { DeepLink, ModuleId } from './model/types';

type PathOf = (sessionId: string) => string;

/**
 * Games whose session route is not the party-domain `/s/:sessionId`. `null` opens the game's own lobby.
 * Empty today: every party spec mounts `/s/:id`, and play-kit's `sessionLink` is built on it.
 */
export const SESSION_PATHS: Readonly<Record<ModuleId, PathOf | null>> = {};

/** The in-feature path of a session. */
export function sessionPath(moduleId: ModuleId, sessionId: string, table: Readonly<Record<ModuleId, PathOf | null>> = SESSION_PATHS): string {
  const own = Object.hasOwn(table, moduleId) ? table[moduleId] : undefined;
  if (own === null) return '/';
  return own ? own(sessionId) : `/s/${sessionId}`;
}

export function sessionLinkOf(moduleId: ModuleId, sessionId: string): DeepLink {
  return link(moduleId, sessionPath(moduleId, sessionId));
}

export const HERE = 'party-sandbar';
export const keepsakeLink = (id: string): DeepLink => link(HERE, `/shelf/i/${id}`);

/** Only in-app addresses are ever followed; anything else is ignored. */
export function openLink(to: DeepLink): void {
  if (to.startsWith('/f/')) go(to);
}
