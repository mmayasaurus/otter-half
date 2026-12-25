// "Never a dead end" (spec section 11): the waiting panel always offers three things to do.
import type { DuoAction } from './types';
import { fill, S } from './strings';

export interface FallbackSource {
  /** The game asking; it is never suggested to itself. */
  moduleId: string;
  /** The oldest waiting "your turn" of another word game. */
  turn: { feature: string; link: string | null } | null;
  /** A game's title, or null when this build does not have it. */
  title(featureId: string): string | null;
  /** Path of a game's front page. */
  path(featureId: string): string;
}

const GAMES = [
  { id: 'word-tide-table', text: S.fallbackTable, icon: '🌊' },
  { id: 'word-anemone', text: S.fallbackRing, icon: '🪸' },
  { id: 'word-pocket', text: S.fallbackPocket, icon: '👝' },
] as const;

export function fillActions(own: readonly DuoAction[], source: FallbackSource): DuoAction[] {
  const actions: DuoAction[] = own.slice(0, 3);
  const used = new Set<string>([source.moduleId]);
  const add = (id: string, text: string, icon: string, href: string): void => {
    const g = source.title(id);
    if (actions.length >= 3 || used.has(id) || !g || actions.some((a) => a.href === href)) return;
    used.add(id);
    actions.push({ label: fill(text, { g }), icon, href });
  };
  if (source.turn) add(source.turn.feature, S.fallbackTurn, '🎲', source.turn.link ?? source.path(source.turn.feature));
  for (const game of GAMES) add(game.id, game.text, game.icon, source.path(game.id));
  if (actions.length < 3) actions.push({ label: S.fallbackShore, icon: '🏖️', href: '/' });
  return actions;
}
