// /settings — my usual paper, what I removed, and how the cork works.
import { useState, type ReactElement } from 'react';
import { now } from '@/core/sdk';
import { useMySetting, useSpaceSetting } from '@/core/services';
import { Button, Card, ListRow, Screen, Section, Sheet } from '@/core/ui';
import { isMonthDay, recentlySunk } from './capsule';
import { raise } from './capsuleStore';
import { CapsuleDayPicker, monthDayWords } from './CapsuleDay';
import { recentlyRemoved } from './logic';
import { CAPSULE_DAY, USUAL_PAPER, type PaperId } from './model';
import { paperOf } from './papers';
import { Swatch } from './Paper';
import { PaperPicker } from './PaperPicker';
import { quietly, restoreLetter } from './store';
import { useAllOpened, useCapsules, useRemoved, type Us } from './useNotes';

export function Settings({ us }: { us: Us }): ReactElement {
  const [paper, setPaper] = useMySetting<PaperId>(USUAL_PAPER, 'sand');
  const [md, setMd] = useSpaceSetting<string | null>(CAPSULE_DAY, null);
  const removed = useRemoved();
  const opened = useAllOpened();
  const { all } = useCapsules();
  const [picking, setPicking] = useState<'paper' | 'day' | null>(null);
  const gone = recentlyRemoved(removed, now()).flatMap((id) => opened.find((e) => e.id === id) ?? []);
  const sunk = all.filter((c) => recentlySunk(c, now()));
  return (
    <Screen title="Bottle Notes settings">
      <div className="flex flex-col">
        <Section title="My usual paper">
          <Card padded={false}><ListRow title={paperOf(paper).name} subtitle="New bottles start on this" leading={<Swatch paper={paper} />} onClick={() => setPicking('paper')} /></Card>
        </Section>
        <Section title="Capsule day">
          <Card padded={false}><ListRow title={isMonthDay(md) ? monthDayWords(md) : 'Not picked yet'} subtitle="Changing it affects future years only" leading="🏺" chevron={false} clamp={false}
            trailing={<Button size="sm" variant="secondary" onClick={() => setPicking('day')}>{isMonthDay(md) ? 'Change' : 'Pick'}</Button>} /></Card>
        </Section>
        <Section title="Recently removed">
          {gone.length + sunk.length === 0 ? <p className="px-1 text-ink-2">Nothing here. What you remove can be put back for 30 days.</p> : (
            <Card padded={false}>
              {gone.map((e) => (
                <div key={e.id} data-removed={e.id}><ListRow title={e.label} leading={<Swatch paper={e.body?.paper} />} chevron={false}
                  trailing={<Button size="sm" variant="secondary" onClick={() => quietly(restoreLetter(e.id))}>Put it back</Button>} /></div>
              ))}
              {sunk.map((c) => (
                <ListRow key={c.id} title={c.title} leading={c.emoji ?? '⏳'} chevron={false}
                  trailing={<Button size="sm" variant="secondary" onClick={() => quietly(raise(c.id))}>Bring it back</Button>} />
              ))}
            </Card>
          )}
        </Section>
        <Card variant="inset" className="mt-7">
          <h2 className="font-display text-lg">How sealing works here</h2>
          <p className="mt-1 text-ink-2">Bottles are sealed with a courtesy cork: the app won't show either of you what's inside before its moment. It's a promise, not a vault.</p>
        </Card>
      </div>
      <Sheet open={picking === 'paper'} onClose={() => setPicking(null)} title="My usual paper" size="half">
        <PaperPicker value={paperOf(paper).id} onPick={(id) => { setPaper(id); setPicking(null); }} />
      </Sheet>
      <Sheet open={picking === 'day'} onClose={() => setPicking(null)} title="Pick your capsule day">
        <CapsuleDayPicker us={us} onPick={(day) => { setMd(day); setPicking(null); }} />
      </Sheet>
    </Screen>
  );
}
