// Four quick questions about tonight. One row that scrolls inside itself; the page never moves sideways.
import { Heart } from 'lucide-react';
import { sfx } from '@/core/fx';
import { Button, Chip, cx } from '@/core/ui';
import { SHELF_TIME_CHIPS } from '../config';
import { isFiltered } from '../logic/shelf';
import type { FlavourChip, ShelfFilter } from '../logic/shelf';

const FLAVOURS: { id: FlavourChip; label: string }[] = [{ id: 'luck', label: 'Luck' }, { id: 'skill', label: 'Skill' }, { id: 'bluff', label: 'Bluff' }];

export function FilterBar({ filter, onChange, onClear }: { filter: ShelfFilter; onChange(next: ShelfFilter): void; onClear(): void }) {
  const set = (change: Partial<ShelfFilter>) => (): void => {
    sfx.play('tap');
    onChange({ ...filter, ...change });
  };
  return (
    <div className="sticky -top-5 z-20 -mx-4 flex items-center bg-bg/95 py-0.5 backdrop-blur-sm">
      <div
        role="group"
        aria-label="Filter the shelf"
        className={cx(
          'flex min-w-0 flex-1 items-center gap-2 overflow-x-auto overscroll-x-contain px-4 py-1.5 [scrollbar-width:none]',
          isFiltered(filter) && '[mask-image:linear-gradient(to_left,transparent,#000_1rem)]',
        )}
      >
        {SHELF_TIME_CHIPS.map((t) => (
          <Chip key={t} selected={filter.time === t} onClick={set({ time: filter.time === t ? null : t })} className="shrink-0">
            <span aria-hidden="true">{t} min</span>
            <span className="sr-only">Games that fit in about {t} minutes</span>
          </Chip>
        ))}
        <span className="h-5 w-px shrink-0 bg-line-strong" aria-hidden="true" />
        {FLAVOURS.map((f) => (
          <Chip key={f.id} selected={filter.flavour === f.id} onClick={set({ flavour: filter.flavour === f.id ? null : f.id })} className="shrink-0">
            {f.label}
          </Chip>
        ))}
        <span className="h-5 w-px shrink-0 bg-line-strong" aria-hidden="true" />
        <Chip selected={filter.apart} onClick={set({ apart: !filter.apart })} className="shrink-0">Good while apart</Chip>
        <Chip icon={Heart} selected={filter.favs} onClick={set({ favs: !filter.favs })} className="shrink-0">Favourites</Chip>
      </div>
      {isFiltered(filter) && (
        <Button variant="ghost" size="sm" className="mr-2 shrink-0" onClick={onClear}>Clear</Button>
      )}
    </div>
  );
}
