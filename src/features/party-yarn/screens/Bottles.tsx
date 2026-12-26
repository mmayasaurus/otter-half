// First lines for stories nobody has started yet (spec 3.9). I only ever see my own.
import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, IconButton, Screen, Sheet, confirmDialog, toast } from '@/core/ui';
import { BottleEditor, bottleSlot, useCustomCards } from '@/kits/party-deck-kit';
import { DECK } from '../config';

export function Bottles() {
  const { mine, remove } = useCustomCards(DECK.openers);
  const slot = bottleSlot(DECK.openers);
  const [editor, setEditor] = useState<{ id?: string } | null>(null);
  const bottles = [...mine].sort((a, b) => b.createdAt - a.createdAt);
  const drop = async (id: string): Promise<void> => {
    if (!await confirmDialog({ title: 'Take this bottle out of the water?', body: 'The opener inside is gone for good.', confirmLabel: 'Take it out', danger: true })) return;
    await remove(id).catch((err: unknown) => { console.warn('[party-yarn] the bottle stays', err); toast("That didn't go through. Try again.", { tone: 'warn' }); });
  };
  const add = <Button block={bottles.length > 0} size="lg" icon={Plus} onClick={() => setEditor({})}>Cork an opener</Button>;
  return (
    <Screen title="Opener bottles" footer={bottles.length > 0 ? add : undefined}>
      {bottles.length === 0 ? <EmptyState icon="🍾" title="No bottles yet" body="Cork a first line for a story you haven't started yet." action={add} /> : (
        <ul className="flex flex-col gap-3">
          {bottles.map((b) => (
            <li key={b.id}>
              <Card>
                <p className="font-display text-lg leading-snug [overflow-wrap:anywhere]">{b.text}</p>
                <div className="mt-2 flex min-h-11 items-center justify-between gap-2">
                  <Badge tone={b.dealtAt === undefined ? 'play' : 'neutral'}>{b.dealtAt === undefined ? 'Drifting' : 'Washed up'}</Badge>
                  {b.dealtAt === undefined ? (
                    <span className="flex gap-1">
                      <IconButton label="Edit this bottle" icon={Pencil} onClick={() => setEditor({ id: b.id })} />
                      <IconButton label="Take this bottle out" icon={Trash2} onClick={() => void drop(b.id)} />
                    </span>
                  ) : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-center text-sm font-semibold text-ink-2">Bottles wash up when either of you starts a yarn.</p>
      <Sheet open={editor !== null} onClose={() => setEditor(null)} title={editor?.id ? 'Edit the bottle' : 'Cork an opener'}>
        {slot ? <BottleEditor slot={slot} {...(editor?.id ? { editId: editor.id } : {})} onSaved={() => setEditor(null)} /> : null}
      </Sheet>
    </Screen>
  );
}
