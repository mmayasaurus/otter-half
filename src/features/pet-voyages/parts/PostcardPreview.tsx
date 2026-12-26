// The postcard of a finished trip, always drawn from the voyage itself. A line that is still sealed says so.
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { now } from '@/core/sdk';
import { formatDate } from '@/core/ui';
import { DestinationArt, backdropTide, fillBlank } from '@/kits/pet-world-kit';
import { COPY } from '../content/copy';
import { blankFor, placeOf } from '../data/places';
import type { Otters } from '../data/store';
import type { RepliesView } from '../logic/reveal';
import type { Voyage } from '../types';

export function PostcardPreview({ voyage, view, otters }: { voyage: Voyage; view: RepliesView; otters: Otters }): ReactNode {
  const { data } = voyage;
  const place = placeOf(data.destinationId);
  const stamped = useRef(false);
  const fresh = data.reveal !== undefined && now() - data.reveal.at < 15_000;
  useEffect(() => {
    if (!fresh || stamped.current) return;
    stamped.current = true;
    const t = setTimeout(() => sfx.play('place'), 700);
    return () => clearTimeout(t);
  }, [fresh]);
  const story = data.story;
  if (!story) return null;
  return (
    <figure className="mx-auto w-[280px] max-w-full rounded-[10px] bg-[#fdf6e6] p-2 pb-4 text-[#3a2f22] shadow-card" data-testid="postcard">
      <div className="pvy-place relative aspect-[3/2] w-full">
        {place.known && <DestinationArt id={data.destinationId} width={264} height={176} variant="postcard" timeOfDay={data.sky.timeOfDay} tide={backdropTide(data.sky.tide)} />}
        <span className="pvy-stamp absolute right-4 bottom-4 grid size-16 -rotate-6 place-items-center rounded-full border-2 border-[#8d3b2f]/80 bg-[#fdf6e6]/70 text-center text-[0.625rem] leading-tight font-extrabold tracking-wide text-[#8d3b2f] uppercase" aria-hidden="true">
          <span>{formatDate(data.returnsAt)}<br />Cove<br />post</span>
        </span>
      </div>
      <figcaption className="px-3 pt-2">
        <p className="font-display text-lg font-semibold">{place.name}</p>
        {view.faces.map((f) => {
          const line = f.kind === 'real' || f.kind === 'standin' ? fillBlank(blankFor(story, f.memberId).stem, f.line) : COPY.stillSealed;
          return (
            <p key={f.memberId} className={`${f.kind === 'standin' ? 'pvy-pencil' : 'pvy-hand'} mt-1.5 leading-snug [overflow-wrap:anywhere]`}>
              {line} <span className="text-sm not-italic opacity-75">{f.kind === 'standin' ? otters.named(f.memberId).name : otters.human(f.memberId)}</span>
            </p>
          );
        })}
      </figcaption>
    </figure>
  );
}
