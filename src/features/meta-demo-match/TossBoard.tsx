// The board of Tide Toss: three picks. `myTurn` turns false once my pick is locked in; `sealedMove` says which it was.
import clsx from 'clsx';
import { haptics, sfx } from '@/core/fx';
import type { BoardProps } from '@/core/match';
import { PICKS, type Pick, type TossMove, type TossState } from './toss';

const LOOK: Record<Pick, { icon: string; name: string; beats: string }> = {
  shell: { icon: '🐚', name: 'Shell', beats: 'scoops kelp' },
  kelp: { icon: '🌿', name: 'Kelp', beats: 'calms the wave' },
  wave: { icon: '🌊', name: 'Wave', beats: 'washes shells away' },
};

export default function TossBoard({ state, viewSeat, myTurn, busy, play, sealedMove, opponent }: BoardProps<TossState, TossMove>) {
  const theirSeat = viewSeat === 0 ? 1 : 0;
  const { last, scores } = state;
  const lock = async (pick: Pick) => {
    haptics.tap();
    if (await play({ pick })) sfx.play('place');
    else haptics.error();
  };
  return (
    <div className="flex w-full max-w-[22rem] flex-col items-center gap-5">
      <p data-testid="toss-score" className="font-display text-4xl font-semibold text-ink" aria-label={`You ${scores[viewSeat]}, ${opponent.name} ${scores[theirSeat]}`}>
        {scores[viewSeat]} – {scores[theirSeat]}
      </p>
      <p data-testid="toss-last" className="min-h-12 text-center text-ink-2">
        {last
          ? `You: ${LOOK[last.picks[viewSeat]].name}. ${opponent.name}: ${LOOK[last.picks[theirSeat]].name}. ${last.winner === null ? 'Nobody scores.' : last.winner === viewSeat ? 'Your point!' : `${opponent.name} scores.`}`
          : 'First to two points. Both choose, then both see.'}
      </p>
      <div role="group" aria-label="Your pick" className="grid w-full grid-cols-3 gap-3">
        {PICKS.map((pick) => {
          const locked = sealedMove?.pick === pick;
          const playable = myTurn && !busy;
          return (
            <button
              key={pick}
              type="button"
              aria-pressed={locked}
              aria-disabled={!playable}
              onClick={playable ? () => void lock(pick) : undefined}
              className={clsx(
                'flex min-h-32 flex-col items-center justify-center gap-1 rounded-card p-2 text-center shadow-card outline-none transition-colors focus-visible:ring-4 focus-visible:ring-primary/50',
                locked ? 'bg-primary-soft ring-[3px] ring-primary' : 'bg-surface',
                !playable && !locked && 'opacity-60',
              )}
            >
              <span className="text-4xl" aria-hidden="true">
                {LOOK[pick].icon}
              </span>
              <span className="font-display font-semibold text-ink">{LOOK[pick].name}</span>
              <span className="text-xs leading-tight text-ink-2">{LOOK[pick].beats}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
