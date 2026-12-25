// What one can do with the card on the table. "Not for us" is the game's own: it also takes the card out of this round.
import { useState } from 'react';
import type { JSX } from 'react';
import { Bookmark, CircleSlash, Flag, Heart } from 'lucide-react';
import { haptics } from '@/core/fx';
import { Button, Menu, Sheet, confirmDialog, toast } from '@/core/ui';
import { useDeck } from '@/kits/party-deck-kit';
import { quietly, setAside } from '../commit';
import { deckOf } from '../decks';
import type { Family } from '../types';

const REASONS = [
  { why: 'wrong', label: 'It has a mistake in it' }, { why: 'assumes', label: "It assumes something that isn't so" }, { why: 'dull', label: "It's a bit dull" },
] as const;

export function QuestionMenu({ family, sessionId, step, cardId, canSetAside }: { family: Family; sessionId: string; step: number; cardId: string; canSetAside: boolean }): JSX.Element {
  const deck = useDeck(deckOf(family));
  const [flagging, setFlagging] = useState(false);
  const loved = deck.hearts.mine.has(cardId);
  const saved = deck.saved.has(cardId);
  const away = async () => {
    const ok = await confirmDialog({
      title: 'Set this card aside for good?', body: 'Nobody is told who did. The round carries on without it.', confirmLabel: 'Set it aside', cancelLabel: 'Keep it',
    });
    if (!ok) return;
    haptics.light();
    quietly(Promise.all([deck.retire(cardId), setAside(sessionId, step, cardId)]));
    toast('Set aside. Plenty more in the sea.');
  };
  return (
    <>
      <Menu label="Card options" items={[
        { label: 'Heart', icon: Heart, checked: loved, onSelect: () => { haptics.light(); quietly(deck.heart(cardId, !loved)); } },
        { label: 'Save for later', icon: Bookmark, checked: saved, onSelect: () => { haptics.light(); quietly(deck.saveForLater(cardId, !saved)); } },
        'divider',
        canSetAside && { label: 'Not for us', icon: CircleSlash, onSelect: () => { void away(); } },
        { label: "Something's off with this card", icon: Flag, onSelect: () => setFlagging(true) },
      ]} />
      <Sheet open={flagging} onClose={() => setFlagging(false)} title="What's off with it?" description="A note for this phone's card list. The card stays in the round.">
        <div className="flex flex-col gap-2 pb-2">
          {REASONS.map((r) => (
            <Button key={r.why} variant="secondary" block onClick={() => { deck.flag(cardId, r.why); setFlagging(false); toast('Noted. Thank you.'); }}>{r.label}</Button>
          ))}
        </div>
      </Sheet>
    </>
  );
}
