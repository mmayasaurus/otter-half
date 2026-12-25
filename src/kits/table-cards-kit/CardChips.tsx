// Small inline cards for score lines: "7♥ 8♥ 9♥" as text a line of copy can hold.
import type { JSX } from 'react';
import { cx } from '@/core/ui';
import { KitStyles } from './KitStyles';
import { SuitIcon, STARFISH_PATH } from './art/suits';
import { JOKER_A, isStandard, rankOf, suitOf } from './model';
import { suitVar } from './palette';
import { useCardStyle } from './style';
import { cardName, rankLabel } from './text';
import type { CardId } from './types';

export function CardChips(p: { cards: CardId[]; wrap?: boolean }): JSX.Element {
  const { fourColour } = useCardStyle();
  return (
    <span className={cx('inline-flex gap-1 align-middle', p.wrap && 'flex-wrap')}>
      <KitStyles />
      {p.cards.map((c, i) => {
        const suit = isStandard(c) ? suitOf(c) : null;
        const color = suit ? suitVar(suit, fourColour) : c === JOKER_A ? 'var(--tck-red)' : 'var(--tck-dark)';
        return (
          <span
            key={`${c}-${i}`}
            role="img"
            aria-label={cardName(c)}
            className="nums inline-flex flex-none items-center gap-px rounded-md px-1 text-[0.92em] font-extrabold leading-[1.45]"
            style={{ backgroundColor: 'var(--tck-face)', color, boxShadow: 'inset 0 0 0 1px var(--tck-edge)' }}
          >
            {suit ? (
              <>
                {rankLabel(rankOf(c))}
                <SuitIcon suit={suit} size="0.78em" />
              </>
            ) : c >= 0 ? (
              <svg viewBox="0 0 100 100" width="1.1em" height="1.1em" aria-hidden="true" focusable="false">
                <path d={STARFISH_PATH} style={c === JOKER_A ? { fill: 'currentColor' } : { fill: 'none', stroke: 'currentColor', strokeWidth: 9 }} />
              </svg>
            ) : (
              '▮'
            )}
          </span>
        );
      })}
    </span>
  );
}
