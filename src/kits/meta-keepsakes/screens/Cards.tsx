// Keepsakes: every page by month, newest first; tucked-away ones at the bottom (spec 4.16).
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { dateLabel } from '@/core/copy';
import { Card, Chip, EmptyState, Row, Screen, Section, Stack, cx } from '@/core/ui';
import { groupOf, type CardGroup } from '../cards';
import { KeepsakeCardView } from '../components';
import { useCards } from '../hooks';
import { t } from '../strings';
import type { StoredCard } from '../types';
import { openCard } from './bits';

const GROUPS: readonly CardGroup[] = ['recaps', 'milestones', 'more'];
const monthOf = (day: string): string =>
  new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));

function Grid({ cards }: { cards: readonly StoredCard[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.75rem),1fr))] gap-3">
      {cards.map((card) => (
        <li key={card.docId}>
          <button
            type="button" className="block w-full rounded-card transition-transform active:scale-[0.97]" onClick={() => openCard(card.docId)}
            aria-label={`${card.title}, ${dateLabel(card.day, 'long')}${card.pinned ? `, ${t('cards.pinned')}` : ''}`}
          >
            <KeepsakeCardView card={card} size="thumb" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Cards() {
  const all = useCards({ includeTucked: true });
  const [group, setGroup] = useState<CardGroup | 'all'>('all');
  const [showTucked, setShowTucked] = useState(false);
  const shown = all.filter((card) => !card.tucked && (group === 'all' || groupOf(card.kind) === group));
  const tucked = all.filter((card) => card.tucked);
  const months = new Map<string, StoredCard[]>();
  for (const card of shown) {
    const month = card.day.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), card]);
  }
  return (
    <Screen title={t('cards.title')}>
      <Stack gap={6}>
        {all.length > 0 && (
          <Row gap={2} wrap role="group" aria-label={t('cards.group.aria')}>
            <Chip selected={group === 'all'} onClick={() => setGroup('all')}>{t('cards.group.all')}</Chip>
            {GROUPS.map((g) => <Chip key={g} selected={group === g} onClick={() => setGroup(g)}>{t(`cards.group.${g}`)}</Chip>)}
          </Row>
        )}
        {all.length === 0 && <EmptyState icon="📖" title={t('cards.title')} body={t('cards.empty')} />}
        {all.length > 0 && shown.length === 0 && <p className="py-6 text-center text-ink-2">{t('cards.group.empty')}</p>}
        {[...months].map(([month, cards]) => (
          <Section key={month} title={monthOf(cards[0]!.day)}><Grid cards={cards} /></Section>
        ))}
        {tucked.length > 0 && (
          <section>
            <Card variant="flat" padded="sm" onClick={() => setShowTucked((on) => !on)} aria-expanded={showTucked} className="w-full text-left">
              <span className="flex w-full items-center gap-2">
                <span className="flex-1">
                  <span className="block font-bold text-ink">{t('cards.tucked')} ({tucked.length})</span>
                  <span className="block text-sm text-ink-2">{t('cards.tucked.sub')}</span>
                </span>
                <ChevronDown className={cx('text-ink-2 transition-transform', showTucked && 'rotate-180')} aria-hidden="true" />
              </span>
            </Card>
            {showTucked && <div className="mt-3"><Grid cards={tucked} /></div>}
          </section>
        )}
      </Stack>
    </Screen>
  );
}
