// "Ask me this": questions about me, by me, for a round some day.
import { useState } from 'react';
import type { JSX } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Card, EmptyState, IconButton, ListRow, Screen, Section, Sheet, confirmDialog, toast } from '@/core/ui';
import { BottleEditor, useCustomCards } from '@/kits/party-deck-kit';
import { quietly } from '../commit';
import { KY_BOTTLE_SLOT } from '../decks';

export function Bottles(): JSX.Element {
  const { mine, partnerWaiting, remove } = useCustomCards(KY_BOTTLE_SLOT.deckId);
  const [editing, setEditing] = useState<string | null>(null);
  const drifting = mine.filter((c) => c.dealtAt === undefined);
  const drop = async (id: string) => {
    const ok = await confirmDialog({ title: 'Pull this bottle out?', body: 'It has not washed up yet, so nobody has read it.', confirmLabel: 'Pull it out', cancelLabel: 'Let it drift', danger: true });
    if (!ok) return;
    quietly(remove(id));
    toast('Out of the water.');
  };
  return (
    <Screen title="Ask me this">
      <div className="flex flex-col gap-6">
        <p className="leading-snug text-ink-2">Write a question about you, with your own answers. It drifts into a future round and your otter has to guess.</p>
        <Card><BottleEditor slot={KY_BOTTLE_SLOT} /></Card>
        <Section title="Yours, still drifting">
          {drifting.length === 0 ? <EmptyState compact icon="🍾" title="No bottles yet." body="Try: “The film I've rewatched most?”" /> : (
            <Card padded={false} data-drifting="">
              {drifting.map((c) => (
                <div key={c.id} className="flex items-center gap-1 pr-2">
                  <div className="min-w-0 flex-1"><ListRow leading="🍾" title={c.text} subtitle={[c.extra?.o1, c.extra?.o2, c.extra?.o3, c.extra?.o4].filter(Boolean).join(' · ')} clamp={false} /></div>
                  <IconButton label={`Change “${c.text}”`} icon={Pencil} onClick={() => setEditing(c.id)} />
                  <IconButton label={`Remove “${c.text}”`} icon={Trash2} onClick={() => { void drop(c.id); }} />
                </div>
              ))}
            </Card>
          )}
          {partnerWaiting > 0 ? <p className="mt-3 text-center font-semibold text-ink-2">{partnerWaiting} from your otter, sealed</p> : null}
        </Section>
      </div>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Change your bottle">
        {editing ? <BottleEditor slot={KY_BOTTLE_SLOT} editId={editing} onSaved={() => setEditing(null)} /> : null}
      </Sheet>
    </Screen>
  );
}
