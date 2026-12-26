// Write a dilemma of your own and set it adrift (spec 6.4). The partner only ever learns that some exist.
import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Card, EmptyState, IconButton, Screen, Section, Sheet, confirmDialog, toast } from '@/core/ui';
import { BottleEditor, bottleSlot, useCustomCards } from '@/kits/party-deck-kit';
import { DECK_ID } from '../config';
import { nameOf, usePair } from '../hooks/usePair';
import { bottleHalves } from '../logic/bottle';

export function Bottles() {
  const nav = useNav();
  const { other } = usePair();
  const { mine, partnerWaiting, remove } = useCustomCards(DECK_ID);
  const [editing, setEditing] = useState<string | null>(null);
  const slot = bottleSlot(DECK_ID)!;
  const drop = async (id: string): Promise<void> => {
    if (!await confirmDialog({ title: 'Take this bottle out of the water?', body: 'It will not be dealt any more. Sets that already hold it keep it.', confirmLabel: 'Take it out', cancelLabel: 'Leave it' })) return;
    await remove(id);
    toast('Taken out of the water.');
  };
  return (
    <Screen title="Bottles" subtitle="Your own dilemmas" back={() => nav.back()}>
      {/* Clipped, because a corked bottle drifts off past the edge of the card. */}
      <Card padded="lg" className="overflow-hidden">
        <p className="mb-4 leading-snug text-ink-2">Your dilemma turns up unsigned among the other cards, and only says who wrote it once you have both answered.</p>
        <BottleEditor slot={slot} />
      </Card>
      <Section title="Yours, adrift">
        {partnerWaiting > 0 ? <p className="mb-3 text-[0.9375rem] text-ink-2">Some from {other.name} are out there too.</p> : null}
        {mine.length === 0 ? <EmptyState compact icon="🍾" title="None yet" body={`Write one with ${nameOf(other)} in mind.`} /> : (
          <ul className="flex flex-col gap-3">
            {mine.map((c) => {
              const { a, b } = bottleHalves(c);
              return (
                <li key={c.id}>
                  <Card className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 leading-snug">
                      <p className="font-semibold [overflow-wrap:anywhere]">{a}</p>
                      <p className="my-0.5 text-sm text-ink-2">or</p>
                      <p className="font-semibold [overflow-wrap:anywhere]">{b}</p>
                      {c.dealtAt ? <p className="mt-1.5 text-sm text-ink-2">Already found once</p> : null}
                    </div>
                    <IconButton label="Edit this bottle" icon={Pencil} onClick={() => setEditing(c.id)} />
                    <IconButton label="Take it out of the water" icon={Trash2} onClick={() => void drop(c.id)} />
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
