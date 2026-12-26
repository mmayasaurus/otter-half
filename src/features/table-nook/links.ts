// Deep links into a table game, as the sub-path for `nav.open(game, …)`. Thin wrappers over the shell's own builder.
import { buildTableLink } from '@/kits/table-shell-kit';
import type { TableMode } from '@/kits/table-core-kit';

export const lobbyLink = (): string => buildTableLink({ kind: 'lobby' });
export const matchLink = (matchId: string): string => buildTableLink({ kind: 'match', matchId });
/** Whether a practice game is already running is the lobby's business, so the menu always asks for a new one. */
export const newMatchLink = (o: { mode: TableMode; presetId?: string; tags?: Record<string, string> }): string =>
  buildTableLink({ kind: 'new', ...o });
