// Deep links into a game (spec 4.14). Kept free of React so any code can build them.
import { link } from '@/core/nav';
import type { ArcadeGameId } from '../types';

export function challengeLink(view: { id: string; gameId: ArcadeGameId }): string {
  return link(view.gameId, `/?challenge=${encodeURIComponent(view.id)}`);
}

export function dailyLink(view: { raftDay: string; gameId: ArcadeGameId }): string {
  return link(view.gameId, `/?daily=${encodeURIComponent(view.raftDay)}`);
}
