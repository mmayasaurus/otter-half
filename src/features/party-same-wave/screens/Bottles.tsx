// Write a line of your own and set it adrift (spec 3.12, 6.6). The partner only ever learns that some exist.
import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Card, EmptyState, IconButton, Screen, Section, Sheet, confirmDialog, toast } from '@/core/ui';
import { BottleEditor, bottleSlot, useCustomCards } from '@/kits/party-deck-kit';
import { BuoyLine } from '../components/BuoyLine';
import { PAIRS_ID } from '../config';
import { nameOf, usePair } from '../hooks/usePair';
import { bottleEnds } from '../logic/bottle';

export function Bottles() {
  const nav = useNav();
  const { other } = usePair();
  const { mine, partnerWaiting, remove } = useCustomCards(PAIRS_ID);
  const [editing, setEditing] = useState<string | null>(null);
  const slot = bottleSlot(PAIRS_ID)!;
  const drop = async (id: string): Promise<void> => {
    if (!await confirmDialog({ title: 'Take this bottle out of the water?', body: 'It will not be dealt any more.', confirmLabel: 'Take it out', cancelLabel: 'Leave it' })) return;
    await remove(id);
    toast('Taken out of the water.');
  };
  return (
    <Screen title="Bottles" subtitle="Your own lines" back={() => nav.back()}>
      {/* Clipped, because a corked bottle drifts off past the edge of the card. */}
      <Card padded="lg" className="overflow-hidden">
        <p className="mb-4 leading-snug text-ink-2">Two ends that things can land between. Phrases beat single words. It turns up unsigned among the other lines, and is signed after its reveal.</p>
        <BottleEditor slot={slot} />
      </Card>
      <Section title="Yours, adrift">
        {partnerWaiting > 0 ? <p className="mb-3 text-[0.9375rem] text-ink-2">Some from {other.name} are out there too.</p> : null}
        {mine.length === 0 ? <EmptyState compact icon="🍾" title="None yet" body={`Write one with ${nameOf(other)} in mind.`} /> : (
          <ul className="flex flex-col gap-3">
            {mine.map((c) => {
              const { left, right } = bottleEnds(c);
              return (
                <li key={c.id}>
                  <Card>
                    <BuoyLine left={left} right={right} />
                    <div className="mt-2 flex items-center gap-1">
                      <p className="min-w-0 flex-1 text-sm font-bold text-ink-2">{c.dealtAt ? 'Sailed' : 'Still adrift'}</p>
                      {c.dealtAt ? null : (
                        <>
                          <IconButton label="Edit this bottle" icon={Pencil} onClick={() => setEditing(c.id)} />
                          <IconButton label="Take it out of the water" icon={Trash2} onClick={() => void drop(c.id)} />
                        </>
                      )}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Edit your bottle">
        {editing ? <BottleEditor slot={slot} editId={editing} onSaved={() => setEditing(null)} /> : null}
      </Sheet>
    </Screen>
  );
}
