// The first of each thing the two of you kept (spec 3.10, 4.10).
import { useMemo, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, formatDate, ListRow, Section } from '@/core/ui';
import { openRef, useKeepsakes, useUs } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { FIRSTS_SHOWN, firstsOf } from '../firsts';
import { useInstalled } from '../platform';
import { noonOf } from '../words';
import { ROW } from './narrow';

const T = COPY.firsts;

export function Firsts(): ReactElement | null {
  const { today } = useUs();
  const nav = useNav();
  const installed = useInstalled();
  const all = useKeepsakes();
  const rows = useMemo(() => firstsOf(all), [all]);
  if (rows.length === 0) return null;
  const more = rows.length > FIRSTS_SHOWN && installed.has('us-memories');
  return (
    <Section title={T.title} action={more ? <Button size="sm" variant="ghost" onClick={() => nav.open('us-memories')}>{T.all}</Button> : undefined}>
      <Card padded={false}>
        {rows.slice(0, FIRSTS_SHOWN).map(({ keepsake: k, label, named }) => {
          const date = formatDate(k.day, noonOf(today));
          return (
            <ListRow
              key={k.id}
              className={ROW}
              clamp={false}
              chevron={false}
              leading={k.source.emoji || installed.get(k.source.module)?.icon || '🧭'}
              title={label}
              subtitle={named ? undefined : k.title}
              trailing={<span className="nums whitespace-nowrap">{date}</span>}
              onClick={installed.has(k.source.module) ? () => openRef(k.source) : undefined}
            />
          );
        })}
      </Card>
    </Section>
  );
}
