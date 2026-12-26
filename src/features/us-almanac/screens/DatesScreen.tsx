// All key dates. The editor is part of the address: `/dates/new` (with `?kind=`), `/date/:id`.
import { ChevronDown } from 'lucide-react';
import { useEffect, useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, cx, EmptyState, ListRow, Menu, Screen, Section, Stack } from '@/core/ui';
import { canHandoff, handoff, restoreKeyDate, ThreadButton, useKeyDates, useUs, type KeyDateKind } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { countdownLabel, dateRef, dateSubline, groupDates, type DateRow } from '../keyDateView';
import { KeyDateSheet, removeWithUndo } from '../parts/KeyDateSheet';
import { BESIDE, BESIDE_ROW, EVEN, HOLDER } from '../parts/narrow';
import { DateEmoji, DateTitle } from '../parts/rows';
import { SinceSheet } from '../parts/SinceSheet';
import { useInstalled, useLoaded } from '../platform';
import { TitleWithSync } from './UsPage';

const T = COPY.dates;
const KEY_DATES = ['us-common-kit.dates'];

export type DatesRoute = { open: 'none' } | { open: 'new'; kind: KeyDateKind | null } | { open: 'date'; id: string };

export function DatesScreen({ route }: { route: DatesRoute }): ReactElement {
  const { today } = useUs();
  const nav = useNav();
  const dates = useKeyDates({ includeRemoved: true });
  const loaded = useLoaded(KEY_DATES);
  useInstalled(); // the menu's "Keep as a memory" appears once features are known
  const groups = groupDates(dates, today, now());
  const [showRemoved, setShowRemoved] = useState(false);

  const wanted = route.open === 'date' ? dates.find((d) => d.id === route.id && d.deletedAt == null) : undefined;
  // Closed first, then the address follows, so the back gesture and the ✕ end in the same place.
  const [closing, setClosing] = useState(false);
  useEffect(() => setClosing(false), [nav.path]);
  const close = (): void => {
    if (closing) return;
    setClosing(true);
    nav.back();
  };
  const gone = route.open === 'date' && loaded && !wanted && !closing;
  useEffect(() => {
    if (gone) nav.go('/dates', { replace: true });
  }, [gone, nav]);

  const active = groups.soon.length + groups.later.length + groups.behind.length;
  const list = (title: string, rows: DateRow[]): ReactElement | null =>
    rows.length === 0 ? null : (
      <Section title={title}>
        <Card padded={false} className="divide-y divide-line">
          {rows.map((row) => <ActiveRow key={row.date.id} row={row} />)}
        </Card>
      </Section>
    );

  return (
    <Screen title={<TitleWithSync>{T.title}</TitleWithSync>} footer={<Button block onClick={() => nav.go('/dates/new')}>{COPY.addDate}</Button>}>
      <Stack gap={6} className={cx(HOLDER, EVEN, 'pb-4')}>
        {active === 0 && loaded ? <EmptyState icon="📌" title={T.emptyTitle} body={T.emptyBody} action={<Button variant="secondary" onClick={() => nav.go('/dates/new')}>{COPY.addDate}</Button>} /> : null}
        {list(T.soon, groups.soon)}
        {list(T.later, groups.later)}
        {list(T.behind, groups.behind)}
        {groups.removed.length > 0 ? (
          <section>
            <button type="button" className="flex min-h-11 w-full items-center gap-2 text-left font-bold text-ink-2" aria-expanded={showRemoved} onClick={() => setShowRemoved((v) => !v)}>
              <span className="flex-1">{T.removed} · <span className="nums">{groups.removed.length}</span></span>
              <ChevronDown aria-hidden="true" className={cx('size-5 motion-safe:transition-transform', showRemoved && 'rotate-180')} />
            </button>
            {showRemoved ? (
              <Card variant="flat" padded={false} className="divide-y divide-line">
                {groups.removed.map(({ date, occ }) => (
                  <div key={date.id} className={BESIDE}>
                    <ListRow className={BESIDE_ROW} clamp={false} leading={<DateEmoji emoji={date.emoji} today={false} />} title={date.title} subtitle={dateSubline(date, occ, today)} />
                    <span className="pb-3 pr-4 @min-[15rem]:pb-0">
                      <Button size="sm" variant="secondary" onClick={() => void restoreKeyDate(date.id).catch((error: unknown) => console.error('us-almanac: could not put a date back', error))}>{T.putBack}</Button>
                    </span>
                  </div>
                ))}
              </Card>
            ) : null}
          </section>
        ) : null}
      </Stack>
      <KeyDateSheet
        open={!closing && (route.open === 'new' || (wanted !== undefined && !wanted.fixed))}
        date={wanted ?? null}
        kind={route.open === 'new' ? route.kind : null}
        dates={dates}
        onClose={close}
      />
      <SinceSheet open={!closing && wanted?.fixed === 'together-since'} onClose={close} />
    </Screen>
  );
}

function ActiveRow({ row: { date, occ } }: { row: DateRow }): ReactElement {
  const { today } = useUs();
  const nav = useNav();
  const open = (): void => nav.go(`/date/${encodeURIComponent(date.id)}`);
  const keepable = occ.inDays < 0 && canHandoff('us-memories', 'new-memory');
  return (
    <div className={cx(BESIDE, 'pr-1.5')}>
      <ListRow
        className={BESIDE_ROW}
        clamp={false}
        chevron={false}
        leading={<DateEmoji emoji={date.emoji} today={occ.inDays === 0} />}
        title={<DateTitle date={date} />}
        subtitle={<><span className="nums font-bold text-ink">{countdownLabel(occ.inDays)}</span> · {dateSubline(date, occ, today)}</>}
        onClick={open}
      />
      {date.fixed ? null : (
        <>
          <ThreadButton target={dateRef(date)} compact />
          <Menu
            label={`Options for ${date.title}`}
            items={[
              keepable && { label: T.keep, onSelect: () => handoff({ to: 'us-memories', action: 'new-memory', draft: { title: date.title, day: date.day, from: dateRef(date) } }) },
              { label: T.edit, onSelect: open },
              { label: T.remove, danger: true, onSelect: () => removeWithUndo(date) },
            ]}
          />
        </>
      )}
    </div>
  );
}
