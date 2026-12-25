// The drawer's reminder of the secret word and what it is worth.
import type { PickedWord } from '../store/draft';
import { capitalised } from '../logic/words';

export function WordHeader({ word }: { word: Pick<PickedWord, 'text' | 'tier'> }) {
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
      <span data-testid="picked-word" className="font-display text-xl leading-tight break-words text-ink">{capitalised(word.text)}</span>
      <span className="rounded-pill bg-tone-soft px-2.5 py-0.5 text-sm font-extrabold text-ink">Worth {word.tier}</span>
    </p>
  );
}
