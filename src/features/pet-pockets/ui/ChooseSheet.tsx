// "What goes in?" (spec 3.1, item 9). Says something about the day's limits only once one is reached.
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { useMe } from '@/core/sdk';
import { day, useToday } from '@/core/services';
import { Sheet } from '@/core/ui';
import { giftsLeftToday } from '@/kits/pet-goods-kit';
import { S } from '../content/strings';
import { useParcels } from '../data';
import { paperLeftToday } from '../logic/parcels';
import type { PaperKind } from '../types';

export function ChooseSheet({ open, onClose, onThing, onPaper }: { open: boolean; onClose(): void; onThing(): void; onPaper(kind: PaperKind): void }): ReactNode {
  const me = useMe();
  const parcels = useParcels();
  const paper = paperLeftToday(parcels, me.id, useToday(), day.key);
  const options = [
    { icon: '🐚', title: S.choose.thing, sub: S.choose.thingSub, tap: onThing },
    { icon: '✍️', title: S.choose.note, sub: S.choose.noteSub, tap: () => onPaper('note') },
    { icon: '🎟️', title: S.choose.coupon, sub: S.choose.couponSub, tap: () => onPaper('coupon') },
  ];
  return (
    <Sheet open={open} onClose={onClose} title={S.choose.title}>
      <div className="flex flex-col gap-2.5 pb-2">
        {options.map((o) => (
          <button key={o.title} type="button" onClick={o.tap}
            className="pk-press flex min-h-18 w-full items-center gap-4 rounded-card bg-tone-soft px-4 py-3 text-left focus-visible:outline-3 focus-visible:outline-tone">
            <span className="text-3xl" aria-hidden="true">{o.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-semibold text-ink">{o.title}</span>
              <span className="block text-sm text-ink-2">{o.sub}</span>
            </span>
            <ChevronRight size={20} aria-hidden="true" className="text-tone" />
          </button>
        ))}
        {open && giftsLeftToday() === 0 && <p className="text-sm text-ink-2">{S.choose.thingsFull}</p>}
        {paper === 0 && <p className="text-sm text-ink-2">{S.choose.paperFull}</p>}
      </div>
    </Sheet>
  );
}
