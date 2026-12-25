// Pick a sticker: four columns, each at least 44 px (spec 3.12).
import type { ReactElement } from 'react';
import { STICKERS } from '../content/stickers';
import { Sticker } from '../art/stickers';

export function StickerGrid({ onPick }: { onPick(id: string): void }): ReactElement {
  return (
    <div role="group" aria-label="Stickers" className="grid grid-cols-4 gap-1.5">
      {STICKERS.map(({ id }) => (
        <button
          key={id}
          type="button"
          className="grid aspect-square min-h-11 place-items-center rounded-control bg-surface-2/60 p-1.5 transition-transform duration-150 active:scale-90 motion-reduce:transition-none [&>svg]:h-full [&>svg]:w-full"
          onClick={() => onPick(id)}
        >
          <Sticker id={id} size={64} />
        </button>
      ))}
    </div>
  );
}
