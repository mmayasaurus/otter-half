import { useMemo } from 'react';
import { useNav } from '@/core/nav';
import { useToday } from '@/core/services';
import { ARCADE_GAMES, formatScore, useAvailableGames, useDaily } from '@/kits/arcade-kit';
import type { ArcadeGameMeta, DailyView, ScoreSpec, VariantMeta } from '@/kits/arcade-kit';
import { hasDaily } from '../logic/catalogView';
import { diffDays, isDayKey } from '../logic/dayMath';
import { dipState } from '../logic/dipState';
import type { DipState } from '../logic/dipState';
import { beyondLog } from '../logic/log';
import { useMyDipLog } from './useMyDipLog';
import type { DipLogApi } from './useMyDipLog';

const POINTS: ScoreSpec = { unit: 'points', better: 'higher' };

export interface Dip {
  raftDay: string;
  /** Nothing to show yet (local cache still being read). */
  loading: boolean;
  /** No installed game can host a dip. */
  empty: boolean;
  view?: DailyView;
  state?: DipState;
  /** Undefined when this build has never heard of the day's game. */
  game?: ArcadeGameMeta;
  variant?: VariantMeta;
  gameTitle: string;
  gameIcon: string;
  spec: ScoreSpec;
  format(score: number): string;
  log: DipLogApi;
}

export const findGame = (id: string): ArcadeGameMeta | undefined => ARCADE_GAMES.find((g) => g.id === id);

/** One Raft day as this phone sees it. Leave `raftDay` out for today. */
export function useDip(raftDay?: string): Dip {
  const today = useToday();
  const target = raftDay ?? today;
  const view = useDaily(target);
  const { games, loading: listing } = useAvailableGames();
  const log = useMyDipLog();

  return useMemo<Dip>(() => {
    const game = view && findGame(view.gameId);
    const variant = game?.variants.find((v) => v.id === view?.variantId);
    const spec = variant?.score ?? POINTS;
    const empty = !listing && !view && !games.some(hasDaily);
    let state: DipState | undefined;
    if (view && !log.loading) {
      state = dipState({
        age: diffDays(today, target),
        mineIn: view.mine !== undefined,
        theirsIn: view.theirsIn || view.theirs !== undefined,
        // For a few days around its thirtieth, an old shared day can be missing the partner's number on one phone while
        // the kit still has the pair score (docs/requests/arcade-daily-dip--kit-daily-gaps.md). It stays a pair day.
        theirsVisible: view.theirs !== undefined || (view.pairScore !== undefined && beyondLog(target, today)),
        seen: log.seenOf(target),
        playable: games.some((g) => g.id === view.gameId),
      });
    }
    return {
      raftDay: target, loading: isDayKey(target) && !empty && state === undefined, empty,
      view, state, game, variant,
      gameTitle: game?.title ?? 'a pool from another tide', gameIcon: game?.icon ?? '🌊',
      spec, format: (score) => formatScore(spec, score), log,
    };
  }, [view, games, listing, log, target, today]);
}

/** Deep links into a game; the game reads `?daily=` through the kit. */
export function useOpenGame(): { dip(view: DailyView): void; lobby(gameId: string): void } {
  const nav = useNav();
  return useMemo(() => ({
    dip: (view) => nav.open(view.gameId, `/?daily=${encodeURIComponent(view.raftDay)}`),
    lobby: (gameId) => nav.open(gameId, '/'),
  }), [nav]);
}
