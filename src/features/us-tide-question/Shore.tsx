// Tide Question — the shore: everything still answerable, and what has settled into the driftwood pile.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, Card, EmptyState, Screen, Section, Stack, cx } from '@/core/ui';
import { DayRow } from './Rows';
import { PAGE_SIZE } from './model';
import type { TideDay } from './model';
import { useTide } from './tide';

export function Shore(): ReactElement {
  const { shelves } = useTide();
  const { ashore, driftOpen, driftTucked } = shelves;
  const drift = driftOpen.length + driftTucked.length > 0;
  return (
    <Screen title="The shore">
      {ashore.length === 0 && !drift ? (
        <EmptyState icon="🌊" title="The shore's clear" body="Anything you don't get to waits here. Nothing ever expires." />
      ) : (
        <Stack gap={6}>
          {ashore.length > 0 && (
            <Section title="Washed ashore"><Card padded={false}><ul>{ashore.map((d) => <DayRow key={d.day} day={d} actions />)}</ul></Card></Section>
          )}
          {drift && (
            <Section title="Driftwood pile" description="Older questions, and ones you let go. All still good.">
              <Stack gap={3}>
                <Pile title="Still answerable" days={driftOpen} />
                <Pile title="Tucked away" days={driftTucked} />
              </Stack>
            </Section>
          )}
        </Stack>
      )}
    </Screen>
  );
}

function Pile({ title, days }: { title: string; days: TideDay[] }): ReactElement | null {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(PAGE_SIZE);
  if (days.length === 0) return null;
  return (
    <Card padded={false}>
      <button type="button" aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 text-left" onClick={() => setOpen(!open)}>
        <span className="min-w-0 flex-1 font-bold text-ink">{title}</span>
        <ChevronDown size={20} aria-hidden="true" className={cx('flex-none text-ink-2 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-t border-line">
          <ul>{days.slice(0, shown).map((d) => <DayRow key={d.day} day={d} actions />)}</ul>
          {days.length > shown && <div className="p-3"><Button block variant="ghost" onClick={() => setShown(shown + PAGE_SIZE)}>Show more</Button></div>}
        </div>
      )}
    </Card>
  );
}
