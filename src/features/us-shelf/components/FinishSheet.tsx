// "Finished!": which day, both of you or just me so far (spec 3.4).
import { useState, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useSpaceSetting } from '@/core/services';
import { Button, SegmentedControl, Sheet, Switch, TextField, toast } from '@/core/ui';
import { addDays, isLocalDay } from '@/kits/us-plan-kit';
import { SETTING, drift, finish, undoDrift } from '../actions';
import { DRIFTED, steady } from '../copy';
import { useShelf } from '../shelf';
import type { Item } from '../types';
import { partnerName } from './parts';

/** Lets it go, with a way back for a slip of the thumb. */
export function letDrift(item: Item): void {
  sfx.play('splash', { volume: 0.4 });
  drift(item);
  toast(steady(DRIFTED, item.id), { icon: '🌊', action: { label: 'Undo', onClick: () => undoDrift(item) } });
}

export function FinishSheet({ item, onClose, onFinished, onDrift }: { item: Item | null; onClose(): void; onFinished(item: Item): void; onDrift?(): void }): ReactElement {
  return (
    <Sheet open={item !== null} onClose={onClose} title="Finished!" description={item?.title}>
      {item && <FinishForm key={item.id} item={item} onClose={onClose} onFinished={onFinished} onDrift={onDrift ?? (() => letDrift(item))} />}
    </Sheet>
  );
}

function FinishForm({ item, onClose, onFinished, onDrift }: { item: Item; onClose(): void; onFinished(item: Item): void; onDrift(): void }): ReactElement {
  const shelf = useShelf();
  const { today, partner } = shelf;
  const [feedTitles] = useSpaceSetting<boolean>(SETTING.feedTitles, true);
  const [when, setWhen] = useState<'today' | 'yesterday' | 'pick'>('today');
  const [picked, setPicked] = useState(today);
  const [quiet, setQuiet] = useState<boolean | null>(null);
  const ours = item.who === 'both' && partner !== null;
  // My partner has said so already: this can only be about me.
  const both = ours && item.doneBy?.[partner.id] === undefined;
  const day = when === 'today' ? today : when === 'yesterday' ? addDays(today, -1) : picked;
  const fine = isLocalDay(day) && day <= today;

  const done = (together: boolean): void => {
    if (!fine) return;
    finish(shelf, item, { day, both: together, ...(ours ? { offFeed: quiet ?? !feedTitles } : {}) });
    sfx.play('flip');
    haptics.light();
    onClose();
    onFinished(item);
  };
  return (
    <div className="flex flex-col gap-4 pb-2">
      <SegmentedControl label="Which day?" value={when} onChange={setWhen} options={[{ value: 'today', label: 'Today' }, { value: 'yesterday', label: 'Yesterday' }, { value: 'pick', label: 'Pick a day' }]} />
      {when === 'pick' && <TextField label="The day" type="date" max={today} value={picked} onChange={setPicked} error={fine ? undefined : 'Pick today or a day before it.'} />}
      {both ? (
        <div className="grid gap-2.5">
          <Button block size="lg" disabled={!fine} onClick={() => done(true)}>We both finished it</Button>
          <Button block size="lg" variant="secondary" disabled={!fine} onClick={() => done(false)}>Just me so far</Button>
          <p className="text-center text-sm text-balance text-ink-2">Either way, your verdict stays sealed until {partnerName(shelf)} adds theirs.</p>
        </div>
      ) : <Button block size="lg" disabled={!fine} onClick={() => done(false)}>Finished it</Button>}
      {ours && <Switch label="Keep the title off the feed" description="It will only say that you finished something." value={quiet ?? !feedTitles} onChange={setQuiet} />}
      <Button variant="ghost" onClick={() => { onClose(); onDrift(); }}>{item.who === 'both' ? 'We gave up on it' : 'I gave up on it'}</Button>
    </div>
  );
}
