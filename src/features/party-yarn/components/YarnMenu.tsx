// The yarn's own menu (spec 3.8): my lines, keep it quiet, let it drift.
import { useState } from 'react';
import { Feather, VolumeX, Waves } from 'lucide-react';
import { useMe } from '@/core/sdk';
import { Button, Card, ListRow, Menu, Sheet, confirmDialog, toast } from '@/core/ui';
import { keepQuiet, letDrift, liftLine } from '../data';
import type { Flow } from '../hooks/useYarnFlow';
import { isMyLine, isMyTurn, playDrift } from '../store';

export function YarnMenu({ flow }: { flow: Flow }) {
  const me = useMe();
  const { yarn, meta, lines, book } = flow;
  const [open, setOpen] = useState(false);
  const quiet = meta?.quiet === true;
  const mine = [...lines.values()].filter((l) => l.t <= yarn.state.n && isMyLine(yarn, l.t, me.id) && l.text !== null).sort((a, b) => a.t - b.t);

  const lift = async (t: number): Promise<void> => {
    if (!await confirmDialog({ title: 'Lift this line out of the story?', body: "It can't be put back.", confirmLabel: 'Lift out', danger: true })) return;
    await liftLine(yarn.id, t);
    toast('Lifted out.', { icon: '🪶' });
  };
  const hush = async (): Promise<void> => {
    if (await confirmDialog({ title: 'Keep this one quiet?', body: 'No feed line and no preview on the shelf. Quiet stays on for this yarn.', confirmLabel: 'Keep it quiet' })) await keepQuiet(yarn.id);
  };
  const drift = async (): Promise<void> => {
    if (!await confirmDialog({ title: 'Let this yarn drift off?', body: 'It leaves the line for both of you.', confirmLabel: 'Let it drift', danger: true })) return;
    await letDrift(yarn.id);
    // The flag is what counts; the match itself is closed now or, failing that, by the root chores.
    if (isMyTurn(yarn, me.id)) void playDrift(yarn.id);
  };

  return (
    <>
      <Menu label="Yarn options" items={[
        { label: 'My lines', icon: Feather, onSelect: () => setOpen(true) },
        { label: quiet ? 'This one is quiet' : 'Keep this one quiet', icon: VolumeX, checked: quiet, disabled: quiet, onSelect: () => void hush() },
        'divider',
        { label: 'Let it drift', icon: Waves, danger: true, onSelect: () => void drift() },
      ]} />
      <Sheet open={open} onClose={() => setOpen(false)} title="My lines" description="Only yours, and only until the book is bound.">
        {mine.length === 0 ? <p className="py-4 text-center text-ink-2">None of your lines are in this yarn right now.</p> : (
          <Card padded={false}>
            {mine.map((l) => (
              <ListRow key={l.t} clamp={false} title={<span className="font-normal">{l.text}</span>} subtitle={`Turn ${l.t}`}
                trailing={book ? undefined : <Button size="sm" variant="ghost" aria-label={`Lift out turn ${l.t}`} onClick={() => void lift(l.t)}>Lift out</Button>} />
            ))}
          </Card>
        )}
      </Sheet>
    </>
  );
}
