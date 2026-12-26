// What a match sounds and feels like (spec section 8). Everything here also has a picture; sound is never needed.
import { haptics, sfx } from '@/core/fx';
import { playChainPop } from '@/kits/arcade-board-kit';
import type { CourtView } from '../logic/game';
import { WIN_SCORE } from '../logic/tuning';
import type { Seat, VolleyEvent } from '../logic/types';

/** `mine` is the seat this phone plays, or null when both ends share it. */
export function playSounds(events: readonly VolleyEvent[], view: CourtView, mine: Seat | null, together: boolean): void {
  for (const e of events) {
    switch (e.t) {
      case 'serve':
        sfx.play('pop');
        break;
      case 'return':
        playChainPop(Math.min(e.n, 12));
        if (mine === null || e.seat === mine) haptics.light();
        if (Math.abs(e.edge) > 0.8) sfx.play('splash', { volume: 0.5 });
        break;
      case 'save':
        sfx.play('success', { volume: 0.6 });
        break;
      case 'wall':
        sfx.play('tick', { volume: 0.4 });
        break;
      case 'tide':
        sfx.play('whoosh', { volume: 0.4 });
        break;
      case 'score':
        if (Math.max(...view.score) < WIN_SCORE) sfx.play('coin');
        if (!together && Math.max(...view.score) === WIN_SCORE - 1) {
          sfx.tone(523, 0.22, { type: 'sine', volume: 0.35, delay: 0.55 });
          sfx.tone(784, 0.3, { type: 'sine', volume: 0.35, delay: 0.78 });
        }
        break;
      case 'over':
        sfx.play('win');
        haptics.medium();
        break;
      case 'slip':
        break;
    }
  }
}
