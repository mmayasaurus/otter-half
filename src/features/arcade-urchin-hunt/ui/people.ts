// Colours and initials on the board, and the player's own settings for it.
import { useMemo } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { useComfort } from '@/kits/arcade-kit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { BOT_OTTER_COLORS } from '@/kits/arcade-board-kit';
import { GAME } from '../data/docs';
import type { Who } from '../logic/pool';
import type { BoardPerson } from './PoolBoard';

const initialOf = (name: string): string => (Array.from(name.trim())[0] ?? '?').toLocaleUpperCase();

/** 1 is me, 2 the other one. Pass `bot` when the other one is the otter. */
export function useBoardPeople(bot = false): Record<Who, BoardPerson> {
  const me = useMe();
  const partner = usePartner();
  const other = bot ? undefined : partner;
  return useMemo(() => ({
    1: { color: me.color, initial: initialOf(me.name) },
    2: other ? { color: other.color, initial: initialOf(other.name) } : { color: BOT_OTTER_COLORS.accent, initial: 'O' },
  }), [me.color, me.name, other]);
}

export interface TouchSettings {
  comfort: ComfortLevel;
  /** Pools: tap selects, buttons act. */
  careful: boolean;
  /** The Hunt; always on under calm comfort. */
  carefulHunt: boolean;
  guides: boolean;
  holdMs: number;
  slopPx: number;
}

export const CAREFUL = 'arcade-urchin-hunt.careful';
export const CAREFUL_HUNT = 'arcade-urchin-hunt.carefulHunt';
export const GUIDES = 'arcade-urchin-hunt.guides';

export function useTouch(): TouchSettings {
  const [comfort] = useComfort(GAME);
  const [careful] = useMySetting(CAREFUL, false);
  const [carefulHunt] = useMySetting(CAREFUL_HUNT, true);
  const [guides] = useMySetting(GUIDES, true);
  const calm = comfort === 'calm';
  return { comfort, careful, carefulHunt: calm || carefulHunt, guides, holdMs: calm ? 550 : 380, slopPx: calm ? 14 : 10 };
}
