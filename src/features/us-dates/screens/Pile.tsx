// The Yes pile: what we both want (spec 3.4).
import { useMemo, useState, type ReactElement } from 'react';
import { ArrowUpDown, ChevronDown, Plus } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, cx, EmptyState, IconButton, ListRow, Menu, Screen } from '@/core/ui';
import { SyncWave } from '@/kits/us-common-kit';
import { FilterChips, OfflineLine, ThreadIfAny, toggled } from '../components/bits';
import { EmojiTile } from '../components/DateCardFace';
import { plural, shortDay, tagLine } from '../copy';
import { useDates } from '../context';
import { passesChips, type DeckFilter } from '../logic/deal';
import { ideaState, openPlan, sortPile, tuckedIds, type PileSort } from '../logic/pile';
import { ideaRef } from '../refs';
import { bringBack } from '../store';
import { DECK_CHIPS } from './Deck';

type PileChip = DeckFilter | 'planned' | 'ours';
const CHIPS: { value: PileChip; label: string }[] = [...DECK_CHIPS, { value: 'planned', label: 'Pencilled in' }, { value: 'ours', label: 'Ours' }];
const SORTS: { value: PileSort; label: string }[] = [{ value: 'newest', label: 'Newest' }, { value: 'shortest', label: 'Shortest first' }, { value: 'free', label: 'Free first' }];

export function Pile(): ReactElement {
  const { pile, ctx, today, cardOf } = useDates();
  const nav = useNav();
  const [chips, setChips] = useState<PileChip[]>([]);
  const [sort, setSort] = useState<PileSort>('newest');
  const [drawer, setDrawer] = useState(false);
  const planOf = (id: string): string | null => (ideaState(id, ctx, today) === 'pencilled' ? openPlan(id, ctx)?.day ?? null : null);
  const rows = sortPile(pile.filter(({ card }) => passesChips(card, chips)
    && (!chips.includes('planned') || planOf(card.id) !== null) && (!chips.includes('ours') || card.custom === true)), sort);
  const tucked = useMemo(() => tuckedIds(ctx).flatMap((id) => cardOf(id) ?? []), [ctx, cardOf]);

  return (
    <Screen
      title="Yes pile" subtitle={pile.length > 0 ? `${plural(pile.length, 'idea')} you both want` : undefined}
      actions={<>
        {pile.length > 1 && <Menu label="Sort" icon={ArrowUpDown} items={SORTS.map((s) => ({ label: s.label, checked: s.value === sort, onSelect: () => setSort(s.value) }))} />}
        <IconButton label="We made this up" icon={Plus} onClick={() => nav.go('/new')} />
      </>}
      headerExtra={pile.length > 0 ? <FilterChips label="Show" options={CHIPS} on={chips} onToggle={(c) => setChips((l) => toggled(l, c))} /> : undefined}
      footer={pile.length > 0 ? <Button block onClick={() => nav.go('/jar')}>Shake the jar</Button> : undefined}
    >
      <OfflineLine />
      {pile.length === 0 ? (
        <EmptyState icon="🫙" title="Your overlaps land here" body="Swipe a handful each, or put in something you made up."
          action={<div className="flex flex-col gap-2"><Button onClick={() => nav.go('/deck')}>Open the deck</Button><Button variant="secondary" onClick={() => nav.go('/new')}>We made this up</Button></div>} />
      ) : rows.length === 0 ? (
        <EmptyState icon="🔎" title="Nothing in the pile fits those chips." action={<Button variant="secondary" onClick={() => setChips([])}>Clear chips</Button>} />
      ) : (
        <Card padded={false}>
          <ul>
            {rows.map(({ card, pending }) => {
              const day = planOf(card.id);
              return (
                <li key={card.id} className="flex items-center gap-1 border-b border-line pr-2 last:border-b-0">
                  <div className="min-w-0 flex-1">
                    <ListRow leading={<EmojiTile card={card} />} title={card.title} clamp={false} onClick={() => nav.go(`/idea/${card.id}`)} chevron={false}
                      subtitle={tagLine(card)}
                      trailing={day || pending ? <span className="flex items-center gap-2">{day && <Chip size="sm" tone="cove">{shortDay(day)}</Chip>}<SyncWave pending={pending} /></span> : undefined} />
                  </div>
                  <ThreadIfAny target={ideaRef(card.id, card)} />
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {tucked.length > 0 && (
        <div className="mt-6">
          <button type="button" aria-expanded={drawer} onClick={() => setDrawer((o) => !o)} className="flex min-h-11 w-full items-center gap-2 text-sm font-bold text-ink-2">
            Tucked away ({tucked.length})<ChevronDown size={16} aria-hidden="true" className={cx('transition-transform duration-200', drawer && 'rotate-180')} />
          </button>
          {drawer && (
            <Card variant="flat" padded={false}>
              {tucked.map((card) => (
                <ListRow key={card.id} leading={<EmojiTile card={card} />} title={card.title} clamp={false}
                  trailing={<Button size="sm" variant="ghost" onClick={() => bringBack(card.id)}>Bring back</Button>} />
              ))}
            </Card>
          )}
        </div>
      )}
    </Screen>
  );
}
