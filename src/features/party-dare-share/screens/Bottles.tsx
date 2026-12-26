import { useState } from 'react';
import { Badge, Button, Card, EmptyState, ListRow, PartnerGate, Screen, Section, Sheet, confirmDialog, toast } from '@/core/ui';
import { BottleEditor, bottleSlot, useCustomCards, type BottleSlot, type CustomCard } from '@/kits/party-deck-kit';
import { daresDeck, sharesDeck } from '../decks';
import { useRows } from '../matchApi';
import { foundBottles } from '../view';

const SHARES = sharesDeck.def.id;
const DARES = daresDeck.def.id;
interface Mine { deckId: string; card: CustomCard }

export function Bottles() {
  return <Screen title="Bottles" subtitle="Unsigned until they are played"><PartnerGate><Shelf /></PartnerGate></Screen>;
}

function Shelf() {
  const shares = useCustomCards(SHARES);
  const dares = useCustomCards(DARES);
  const { rows } = useRows();
  const found = foundBottles(rows);
  const [open, setOpen] = useState<Mine | null>(null);
  const slots = [bottleSlot(SHARES), bottleSlot(DARES)].filter((s): s is BottleSlot => s !== undefined);
  const mine: Mine[] = [...shares.mine.map((card) => ({ deckId: SHARES, card })), ...dares.mine.map((card) => ({ deckId: DARES, card }))];

  const remove = async (m: Mine) => {
    if (!await confirmDialog({ title: 'Remove this bottle?', body: 'It leaves the deck for good.', confirmLabel: 'Remove', cancelLabel: 'Keep it', danger: true })) return;
    try {
      await (m.deckId === SHARES ? shares : dares).remove(m.card.id);
      setOpen(null);
    } catch { toast('That bottle would not budge. Give it another go.', { key: 'ds-bottle' }); }
  };
  const slotOpen = open ? bottleSlot(open.deckId) : undefined;
  return (
    <div className="flex flex-col gap-6">
      {slots.map((slot) => (
        <Card key={slot.deckId} className="flex flex-col gap-2 overflow-hidden">
          <BottleEditor slot={slot} />
          {slot.deckId === DARES ? <p className="text-sm text-ink-2">Kind, doable anywhere, and stoppable. They can always pass.</p> : null}
        </Card>
      ))}
      <Section title="Yours">
        {mine.length === 0 ? (
          <EmptyState compact icon="🍾" title="No bottles yet." body="Write one and forget about it. That's the fun." />
        ) : (
          <Card padded={false}>
            {mine.map((m) => (
              <ListRow key={m.card.id} clamp={false} title={m.card.text} subtitle={m.deckId === SHARES ? 'A share' : 'A dare'} onClick={() => setOpen(m)}
                trailing={found.has(`btl_${m.card.id}`) ? <Badge tone="good">found</Badge> : <Badge>adrift</Badge>} />
            ))}
          </Card>
        )}
      </Section>
      <Sheet open={open !== null} onClose={() => setOpen(null)} label="Your bottle">
        {open && slotOpen ? (
          <div className="flex flex-col gap-3">
            <BottleEditor slot={slotOpen} editId={open.card.id} onSaved={() => setOpen(null)} />
            <Button variant="ghost" onClick={() => void remove(open)}>Remove this bottle</Button>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
