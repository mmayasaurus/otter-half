import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now, usePartner } from '@/core/sdk';
import { Card, confirmDialog, EmptyState, formatDay, IconButton, Screen, Section, Sheet, toast } from '@/core/ui';
import { BottleEditor, useCustomCards } from '@/kits/party-deck-kit';
import { DECK_ID, DEEP_DIVE_BOTTLE_SLOT } from '../deck';

export function Bottles() {
  const nav = useNav();
  const partner = usePartner();
  const { mine, partnerWaiting, remove } = useCustomCards(DECK_ID);
  const [editing, setEditing] = useState<string | null>(null);

  const drop = async (id: string): Promise<void> => {
    if (!await confirmDialog({ title: 'Take this bottle out of the sea?', confirmLabel: 'Take it out', danger: true })) return;
    remove(id).catch((err: unknown) => {
      console.warn('[party-deep-dive] could not remove a bottle', err);
      toast("That didn't take. Try once more.");
    });
  };

  return (
    <Screen title="Bottles" subtitle="Cards from you, sealed until they turn up in a dive." back={() => nav.back()}>
      <div className="flex flex-col gap-6">
        <Card><BottleEditor slot={DEEP_DIVE_BOTTLE_SLOT} /></Card>
        {partnerWaiting > 0 && partner ? <p className="text-center font-semibold leading-snug">{partnerWaiting} from {partner.name} out there somewhere.</p> : null}
        {mine.length === 0 ? (
          <EmptyState compact icon="🌊" title="Write the question you've been meaning to ask." body="It turns up in a dive when it's ready." />
        ) : (
          <Section title="Yours, adrift">
            <ul className="flex flex-col gap-3">
              {mine.map((c) => (
                <Card key={c.id} as="li" padded="sm">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1 py-1 pl-1">
                      <p className="font-semibold leading-snug [overflow-wrap:anywhere]">{c.text}</p>
                      {c.dealtAt !== undefined ? <p className="mt-1 text-sm text-ink-2">washed up {formatDay(c.dealtAt, now()).replace(/^(Today|Yesterday)$/, (d) => d.toLowerCase())}</p> : null}
                    </div>
                    {c.dealtAt === undefined ? (
                      <>
                        <IconButton label="Edit this bottle" icon={Pencil} onClick={() => setEditing(c.id)} />
                        <IconButton label="Take it out" icon={Trash2} onClick={() => void drop(c.id)} />
                      </>
                    ) : null}
                  </div>
                </Card>
              ))}
            </ul>
          </Section>
        )}
      </div>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Edit this bottle">
        {editing ? <BottleEditor slot={DEEP_DIVE_BOTTLE_SLOT} editId={editing} onSaved={() => setEditing(null)} /> : null}
      </Sheet>
    </Screen>
  );
}
