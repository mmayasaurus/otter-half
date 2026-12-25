// Open buds: the ones left for me, and the ones I left.
import { Menu, cx } from '@/core/ui';
import { copy } from '../data/copy';
import type { People } from '../hooks/usePeople';
import { budLabel } from '../logic/buds';
import type { Bud } from '../logic/buds';

function BudArt() {
  return (
    <svg viewBox="0 0 20 24" width="16" height="19" aria-hidden="true" className="flex-none">
      <path d="M10 13V23" stroke="var(--oh-good)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M10 1C14.6 4.6 16 8.4 14.6 12 13.6 14.4 12 15.4 10 15.4 8 15.4 6.4 14.4 5.4 12 4 8.4 5.4 4.6 10 1Z" fill="var(--oh-accent)" />
      <path d="M10 1C8.6 6 8.8 11 10 15.4 11.2 11 11.4 6 10 1Z" fill="var(--oh-accent-soft)" />
    </svg>
  );
}

export function BudStrip({ incoming, mine, people, onTakeBack }: { incoming: readonly Bud[]; mine: readonly Bud[]; people: People; onTakeBack: (bud: Bud) => void }) {
  if (incoming.length + mine.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" data-testid="buds">
      {incoming.map((b) => (
        <li key={b.id} className={cx('wan-bud', 'wan-pop')}>
          <BudArt />
          <span aria-hidden="true">{copy.budFromChip(budLabel(b.payload), people.nameOf(b.from))}</span>
          <span className="sr-only">{copy.budIncoming(people.nameOf(b.from), budLabel(b.payload))}</span>
        </li>
      ))}
      {people.partner && mine.map((b) => (
        <li key={b.id}>
          <Menu
            label={copy.budForChip(budLabel(b.payload), people.partner?.name ?? '')}
            items={[{ label: copy.budMineMenu, onSelect: () => onTakeBack(b) }]}
            trigger={(props) => (
              <button type="button" className="wan-bud wan-pop" data-mine="true" {...props}>
                <BudArt />
                {copy.budForChip(budLabel(b.payload), people.partner?.name ?? '')}
              </button>
            )}
          />
        </li>
      ))}
    </ul>
  );
}
