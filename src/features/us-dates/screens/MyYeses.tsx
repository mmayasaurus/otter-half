// My own answers, for my eyes only: yeses still in my clam, and what I passed on (spec 3.3, 4.4).
import { useMemo, useState, type ReactElement } from 'react';
import { Send } from 'lucide-react';
import { sfx, haptics } from '@/core/fx';
import { Button, Checkbox, PartnerGate, Sheet, Tabs, TabPanel, TextField, toast } from '@/core/ui';
import { FLOATED, pickLine, tagLine } from '../copy';
import { useDates } from '../context';
import { EmojiTile } from '../components/DateCardFace';
import { floatedToday, floatScout, LIMIT } from '../store';

const TABS = [{ value: 'sealed', label: 'Sealed yeses' }, { value: 'passed', label: 'Passed' }] as const;
type Tab = 'sealed' | 'passed';

export function MyYeses({ tab, onTab, onClose }: { tab: Tab | null; onTab(tab: Tab): void; onClose(): void }): ReactElement {
  const [last, setLast] = useState<Tab>('sealed');
  if (tab && tab !== last) setLast(tab);
  return (
    <Sheet open={tab !== null} onClose={onClose} title="My yeses" size="full">
      <div className="mb-3"><Tabs label="My answers" idPrefix="us-dates-mine" tabs={[...TABS]} value={last} onChange={(t) => onTab(t as Tab)} fit /></div>
      <TabPanel idPrefix="us-dates-mine" value={last}>{last === 'sealed' ? <Sealed onFloated={onClose} /> : <Passed />}</TabPanel>
    </Sheet>
  );
}

function Sealed({ onFloated }: { onFloated(): void }): ReactElement {
  const { bm, order, cardOf, partner, partnerName, scouts, me, today } = useDates();
  const [ticked, setTicked] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const mine = useMemo(() => [...order].reverse().filter((id) => bm.myVotes[id] === 'yes' && !bm.matches.includes(id)).flatMap((id) => cardOf(id) ?? []), [order, bm.myVotes, bm.matches, cardOf]);
  const today0 = floatedToday(scouts, me.id, today);
  const chosen = ticked.filter((id) => mine.some((c) => c.id === id));

  if (mine.length === 0) return <p className="py-8 text-center text-ink-2">No sealed yeses yet. Swipe a handful.</p>;
  const float = (): void => {
    const id = floatScout(chosen, note);
    if (!id) return;
    sfx.play('whoosh');
    haptics.light();
    onFloated();
    toast(pickLine(FLOATED, id), { icon: '🔭' });
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-2">Tucked in your clam. They surface when {partnerName} says yes too.</p>
      <ul className="overflow-hidden rounded-card border border-line">
        {mine.map((c) => {
          const on = chosen.includes(c.id);
          const gone = today0?.ids.includes(c.id);
          return (
            <li key={c.id} className="flex items-center gap-3 border-b border-line bg-surface px-3 py-1.5 last:border-b-0">
              <div className="min-w-0 flex-1">
                {today0 || !partner ? (
                  <p className="py-1.5"><span className="block font-semibold">{c.title}</span><span className="text-sm text-ink-2">{gone ? `Floated to ${partnerName}` : tagLine(c)}</span></p>
                ) : (
                  <Checkbox label={c.title} description={tagLine(c)} value={on} disabled={!on && chosen.length >= LIMIT.scout}
                    onChange={(v) => setTicked((t) => (v ? [...t, c.id] : t.filter((x) => x !== c.id)))} />
                )}
              </div>
              <EmojiTile card={c} />
            </li>
          );
        })}
      </ul>
      <PartnerGate compact title="Float a shortlist" body="Once your other half is aboard, you can show them a few favourites first.">
        {today0 ? <p className="rounded-control bg-surface-2 px-3 py-3 text-sm text-ink-2">One shortlist a day keeps it special.</p> : (
          <div className="flex flex-col gap-3 rounded-card bg-surface-2 p-3">
            <p className="text-sm text-ink-2">Tick up to five and {partnerName} sees them first, with your name on. That does tell them you said yes to these.</p>
            <TextField label="A note" optional value={note} onChange={setNote} maxLength={LIMIT.note} placeholder="Rainy Sunday material" />
            <Button block icon={Send} disabled={chosen.length === 0} onClick={float}>Float to {partnerName}</Button>
          </div>
        )}
      </PartnerGate>
    </div>
  );
}

function Passed(): ReactElement {
  const { bm, order, cardOf, cast } = useDates();
  const rows = useMemo(() => [...order].reverse().filter((id) => bm.myVotes[id] === 'no' || bm.myVotes[id] === 'later').flatMap((id) => cardOf(id) ?? []), [order, bm.myVotes, cardOf]);
  if (rows.length === 0) return <p className="py-8 text-center text-ink-2">Nothing passed on so far.</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-2">Only you can see this list.</p>
      <ul className="overflow-hidden rounded-card border border-line">
        {rows.map((c) => (
          <li key={c.id} className="border-b border-line bg-surface p-3 last:border-b-0">
            <div className="flex items-center gap-3">
              <EmojiTile card={c} />
              <p className="min-w-0 flex-1"><span className="block font-semibold">{c.title}</span><span className="text-sm text-ink-2">{bm.myVotes[c.id] === 'no' ? 'Not for us' : 'Later'} · {tagLine(c)}</span></p>
            </div>
            <div className="mt-1 flex flex-wrap gap-2 pl-14">
              <Button size="sm" variant="secondary" onClick={() => cast(c.id, 'yes')}>Yes after all</Button>
              {bm.myVotes[c.id] === 'no' && <Button size="sm" variant="ghost" onClick={() => bm.unvote(c.id)}>Back in my deck</Button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
