import type { ReactNode } from 'react';
import { NeighbourArt } from '@/kits/pet-world-kit';
import { COPY, fill } from '../content/copy';
import { neighbourOf, satchelItemOf } from '../data/places';
import type { Otters } from '../data/store';
import { crewIds } from '../logic/phase';
import type { VoyageDoc } from '../types';

/** The story, paragraph by paragraph. `upTo` = how many are out already; the satchels open after the last one. */
export function StoryBeats({ voyage, otters, upTo = Infinity }: { voyage: VoyageDoc; otters: Otters; upTo?: number }): ReactNode {
  const story = voyage.story;
  if (!story) return null;
  const neighbour = neighbourOf(story.neighbourId);
  const packed = crewIds(voyage).map((id) => {
    const seat = voyage.crew[id];
    const item = satchelItemOf(seat?.packed);
    const line = seat?.role === 'riding' ? COPY.packedNap : item ? COPY.packed : COPY.packedNothing;
    return fill(line, otters.named(id), { item: item?.inText ?? '' });
  });
  return (
    <div className="flex flex-col gap-4" data-testid="story">
      {story.beats.slice(0, upTo).map((beat, i) => (
        <div key={i} className="pvy-rise pvy-cross flex items-start gap-3">
          {neighbour && story.beatKinds[i] === 'neighbour' && (
            <span className="shrink-0"><NeighbourArt id={neighbour.id} size={72} pose="wave" label={neighbour.name} /></span>
          )}
          <p className="min-w-0 flex-1 text-[1.0625rem] leading-relaxed text-pretty text-ink">{beat}</p>
        </div>
      ))}
      {upTo >= story.beats.length && (
        <p className="pvy-rise rounded-card bg-surface-2 px-3.5 py-2.5 text-sm text-ink-2">{fill(COPY.satchelReveal, undefined, { list: packed.join(' ') })}</p>
      )}
    </div>
  );
}
