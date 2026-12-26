// Every number that is not nought.
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, cx, EmptyState, ListRow, Screen, Stack } from '@/core/ui';
import { COPY } from '../content/copy';
import { labelFor, shownNumbers } from '../numbers';
import { useHiddenFacts } from '../parts/FunFact';
import { HOLDER, ROW } from '../parts/narrow';
import { useNumbers } from '../parts/NumbersGrid';
import { useInstalled } from '../platform';
import { figure } from '../words';

export function NumbersScreen(): ReactElement {
  const nav = useNav();
  const installed = useInstalled();
  const { values, ready, probe } = useNumbers();
  const hidden = useHiddenFacts();
  const rows = shownNumbers(values);
  const start = COPY.numbers.starts.find((s) => installed.has(s.feature));
  return (
    <Screen title={COPY.numbers.title}>
      {probe}
      {rows.length === 0 && ready ? (
        <EmptyState icon="🐚" title={COPY.numbers.emptyTitle} body={COPY.numbers.empty} action={start ? <Button variant="secondary" onClick={() => nav.open(start.feature)}>{start.label}</Button> : undefined} />
      ) : null}
      {rows.length > 0 ? (
        <Stack gap={4} className={cx(HOLDER, 'pb-6')}>
          <Card padded={false}>
            {rows.map((n) => {
              const opens = n.opens;
              return (
                <ListRow
                  key={n.key}
                  className={ROW}
                  clamp={false}
                  leading={n.emoji}
                  title={<span className="font-normal">{labelFor(n, n.value)}</span>}
                  trailing={<span className="nums font-display text-xl font-semibold text-ink">{figure(n.value)}</span>}
                  onClick={opens && installed.has(opens) ? () => nav.open(opens) : undefined}
                />
              );
            })}
          </Card>
          <p className="px-2 text-center text-sm text-ink-3">{COPY.numbers.footer}</p>
        </Stack>
      ) : null}
      {hidden.count > 0 ? (
        <div className="flex justify-center pb-6">
          <Button variant="ghost" onClick={hidden.restore}>{COPY.facts.bringBack(hidden.count)}</Button>
        </div>
      ) : null}
    </Screen>
  );
}
