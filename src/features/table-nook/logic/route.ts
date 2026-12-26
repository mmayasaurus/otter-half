// The hub's own addresses (spec 3.0). Pure.
import { SHOW_TONIGHT } from '../config';

export type Tab = 'shelf' | 'matches' | 'records' | 'passport';
export interface Place {
  tab: Tab;
  /** The sheet over Records or Passport. */
  game?: string;
}

export const TAB_PATH: Record<Tab, string> = { shelf: '/', matches: '/matches', records: '/records', passport: '/passport' };
const isTab = (x: string | null | undefined): x is Tab => typeof x === 'string' && Object.hasOwn(TAB_PATH, x);

/** Where the `?tab=` alias leads, or null without one. A tab this version does not have leads to the Shelf. */
export function aliasPath(tab: string | null): string | null {
  if (tab === null) return null;
  if (tab === 'night' && SHOW_TONIGHT) return '/night';
  return isTab(tab) ? TAB_PATH[tab] : '/';
}

/** The place a path names; null when it names none and the Shelf should open instead. */
export function placeOf(path: string, isGame: (id: string) => boolean): Place | null {
  const [head, game, ...rest] = path.split('/').filter(Boolean);
  if (head === undefined) return { tab: 'shelf' };
  if (rest.length > 0 || head === 'shelf' || !isTab(head)) return null;
  if (game === undefined) return { tab: head };
  return (head === 'records' || head === 'passport') && isGame(game) ? { tab: head, game } : null;
}
