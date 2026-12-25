import { useNav } from '@/core/nav';
import { Screen, Section } from '@/core/ui';
import { DeckProgress, PackShelf } from '@/kits/party-deck-kit';
import { anyDeck } from '../deck';

export function Packs() {
  const nav = useNav();
  return (
    <Screen title="Packs" back={() => nav.back()}>
      <div className="flex flex-col gap-6">
        <Section title="Through the deck"><DeckProgress deck={anyDeck} /></Section>
        <Section title="What's in the water"><PackShelf deck={anyDeck} /></Section>
      </div>
    </Screen>
  );
}
