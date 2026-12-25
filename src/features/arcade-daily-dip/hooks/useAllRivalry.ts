import { ARCADE_GAMES, useRivalry } from '@/kits/arcade-kit';
import type { Rivalry } from '@/kits/arcade-kit';

/** Totals over the whole catalog. ARCADE_GAMES is a constant of fixed length, so the hook order never changes. */
export function useAllRivalry(): Rivalry {
  const total: Rivalry = { myWins: 0, partnerWins: 0, ties: 0, coopWins: 0 };
  for (const game of ARCADE_GAMES) {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- fixed-length constant, see above
    const r = useRivalry(game.id);
    total.myWins += r.myWins;
    total.partnerWins += r.partnerWins;
    total.ties += r.ties;
    total.coopWins += r.coopWins;
  }
  return total;
}
