// The small controls that appear in more than one place: Tonight, my filters, and the sheets around the table.
import { useMySetting } from '@/core/services';
import { Button, SegmentedControl, Sheet, Switch } from '@/core/ui';
import { ComfortPanel, DeckProgress, PackShelf, useTonight, type Deck } from '@/kits/party-deck-kit';
import { FilterChips } from '@/kits/party-stage-kit';
import { NO_FILTERS, type Filters } from '../deal';
import { daresDeck, sharesDeck } from '../decks';
import { MODULE } from '../store';

export const useFilters = () => useMySetting<Filters>(`${MODULE}.filters`, NO_FILTERS);

export function filterLine(f: Filters): string {
  const parts = [f.energy === 'any' ? 'Any energy' : f.energy === 'cozy' ? 'Cozy' : 'Lively', ...(f.noProps ? ['no props'] : [])];
  return parts.join(' · ');
}

export function TonightChips({ label }: { label: string }) {
  const { tonight, isSet, set, clear } = useTonight();
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <p className="text-sm font-bold text-ink-2">{label}</p>
      <FilterChips single options={[{ id: 'together', label: 'Together' }, { id: 'apart', label: 'Apart' }]}
        value={isSet ? [tonight.setting] : []}
        onChange={([setting]) => { if (setting) set({ setting }); else clear(); }} />
    </div>
  );
}

export function FilterFields() {
  const [filters, setFilters] = useFilters();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-ink-2">Energy</p>
        <SegmentedControl label="Energy" value={filters.energy} onChange={(energy) => setFilters({ ...filters, energy })}
          options={[{ value: 'any', label: 'Any' }, { value: 'cozy', label: 'Cozy' }, { value: 'lively', label: 'Lively' }]} />
      </div>
      <Switch label="No props" description="Skip dares that need a spoon, a sock or similar." value={filters.noProps}
        onChange={(noProps) => setFilters({ ...filters, noProps })} />
    </div>
  );
}

interface Panel { open: boolean; onClose: () => void }

export function FiltersSheet({ open, onClose, onFresh }: Panel & { onFresh?: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Filters" description={onFresh ? 'These count from your next card.' : 'These are yours alone and count for every game.'}
      footer={onFresh
        ? <Button block variant="secondary" onClick={() => { onClose(); onFresh(); }}>Deal a fresh card</Button>
        : <Button block onClick={onClose}>Done</Button>}>
      <div className="flex flex-col gap-5">
        <TonightChips label="Where are you two right now?" />
        <FilterFields />
      </div>
    </Sheet>
  );
}

export function ComfortSheet({ open, onClose }: Panel) {
  return <Sheet open={open} onClose={onClose} title="Comfort" size="full"><ComfortPanel /></Sheet>;
}

export function DecksSheet({ open, onClose }: Panel) {
  return (
    <Sheet open={open} onClose={onClose} title="Decks" size="half">
      <div className="flex flex-col gap-6">
        {[sharesDeck, daresDeck].map((deck) => (
          <div key={deck.def.id} className="flex flex-col gap-3">
            <PackShelf deck={deck as Deck<unknown>} />
            <DeckProgress deck={deck as Deck<unknown>} compact />
          </div>
        ))}
      </div>
    </Sheet>
  );
}
