// What has gone by this hand (spec 3.6). All of it is public: nobody should lose for forgetting a card from Tuesday.
import type { ReactElement } from 'react';
import { Section, Sheet } from '@/core/ui';
import { CardChips, type CardId } from '@/kits/table-cards-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { LOOK_BACK } from './content';
import type { GinState } from './rules';

const PER_ROW = 8;
const rowsOf = (cards: CardId[]): CardId[][] => Array.from({ length: Math.ceil(cards.length / PER_ROW) }, (_, i) => cards.slice(i * PER_ROW, (i + 1) * PER_ROW));

export function LookBack({ view, me, names, open, onClose }: {
  view: GinState; me: Seat; names: readonly [string, string]; open: boolean; onClose(): void;
}): ReactElement {
  const picked = ([[otherSeat(me), LOOK_BACK.pickedUp(names[otherSeat(me)])], [me, LOOK_BACK.youPickedUp]] as const).filter(([seat]) => view.picked[seat].length > 0);
  return (
    <Sheet open={open} onClose={onClose} title={LOOK_BACK.title} description={LOOK_BACK.about}>
      <div className="flex flex-col gap-1.5 text-lg" data-testid="gin-lookback-list">
        {view.discard.length === 0 && <p className="text-base text-ink-2">{LOOK_BACK.empty}</p>}
        {rowsOf([...view.discard].reverse()).map((row, i) => <div key={i}><CardChips cards={row} wrap /></div>)}
      </div>
      {picked.map(([seat, title]) => (
        <Section key={seat} title={title} description={LOOK_BACK.still}>
          <span className="text-lg"><CardChips cards={view.picked[seat]} wrap /></span>
        </Section>
      ))}
    </Sheet>
  );
}
