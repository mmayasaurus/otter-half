// Bottles: words for the other one to draw one day (spec 3.7). My texts are only ever shown to me.
import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { usePartner } from '@/core/sdk';
import { Badge, Card, IconButton, Screen, Section, confirmDialog, formatDate, toast } from '@/core/ui';
import { BottleEditor, bottleSlot, useCustomCards } from '@/kits/party-deck-kit';
import { HostLine } from '@/kits/party-stage-kit';
import { DECK_ID } from '../config';

export function Bottles() {
  const partner = usePartner();
  const { mine, partnerWaiting, remove } = useCustomCards(DECK_ID);
  const [editing, setEditing] = useState<string | undefined>(undefined);
  const slot = bottleSlot(DECK_ID);
  const drop = async (id: string, text: string): Promise<void> => {
    if (!(await confirmDialog({ title: `Fish "${text}" back out?`, confirmLabel: 'Take it out', danger: true }))) return;
    if (editing === id) setEditing(undefined);
    await remove(id).catch(() => toast('It slipped away. Give it another go.', { tone: 'warn' }));
  };
  return (
    <Screen title="Bottles" subtitle="Words for the jar">
      <div className="flex flex-col gap-5">
        <HostLine text="Inside jokes welcome. Whoever fishes it out has to draw it." />
        {slot && <Card><BottleEditor key={editing ?? 'new'} slot={slot} editId={editing} onSaved={() => setEditing(undefined)} /></Card>}
        {partnerWaiting > 0 && partner && <p className="text-center font-semibold text-ink-2">Some from {partner.name} are drifting your way.</p>}
        <Section title="My bottles">
          {mine.length === 0 ? <p className="text-sm font-semibold text-ink-2">None yet. The first one is always the strangest.</p> : (
            <ul className="flex flex-col gap-2">
              {[...mine].sort((a, b) => b.createdAt - a.createdAt).map((b) => (
                <li key={b.id}>
                  <Card padded="sm">
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-lg break-words text-ink">{b.text}</p>
                        <Badge tone={b.dealtAt === undefined ? 'play' : 'neutral'}>{b.dealtAt === undefined ? 'drifting' : `washed up ${formatDate(b.dealtAt)}`}</Badge>
                      </div>
                      {b.dealtAt === undefined && (
                        <>
                          <IconButton label={`Edit ${b.text}`} icon={Pencil} onClick={() => { setEditing(b.id); window.scrollTo({ top: 0 }); }} />
                          <IconButton label={`Remove ${b.text}`} icon={Trash2} onClick={() => void drop(b.id, b.text)} />
                        </>
                      )}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </Screen>
  );
}
