// A hidden note whose day has come, as its reader sees it (spec 4.9).
import { createContext, use, useState, type ReactElement } from 'react';
import { Button, toast } from '@/core/ui';
import { sfx } from '@/core/fx';
import { Sticker, keep, useIsKept } from '@/kits/us-common-kit';
import { EnvelopeCard, OpenEnvelopeSheet, useEnvelope } from '@/kits/us-seal-kit';
import { SLOTS, slotRef, type MemberId, type Row, type SlotBody, type SlotIndex } from '../model';
import { background } from '../data/core';
import { dayText } from '../logic/time';

/** The words of a note on paper. */
export function NoteBody({ body }: { body: SlotBody }): ReactElement {
  return (
    <div className="flex flex-col items-center gap-3">
      {body.sticker && <Sticker id={body.sticker} size={88} />}
      <p className="w-full text-lg break-words whitespace-pre-wrap">{body.text}</p>
    </div>
  );
}

function KeepNote({ slot, title, body, from }: { slot: Row<SlotIndex>; title: string; body: SlotBody; from: MemberId }): ReactElement {
  const source = slotRef(slot.id, title);
  const kept = useIsKept(source);
  if (kept) return <p className="pt-3 text-center text-sm font-bold text-ink-2">Kept in Driftwood</p>;
  return (
    <Button
      variant="secondary" block className="mt-4"
      onClick={() => {
        background('keeping a note', keep({ kind: 'letter', day: slot.data.occ, title: title.slice(0, 80), body: body.text.slice(0, 500), by: from, source }));
        sfx.play('pop');
        toast('Kept in Driftwood', { icon: '🪵' });
      }}
    >
      Keep in Driftwood
    </Button>
  );
}

/** Opens a note in the sheet that `App` keeps: reading it takes its card off the list it was opened from. */
export const ReadNoteContext = createContext<(slot: Row<SlotIndex>) => void>(() => undefined);

export function NoteSheet({ slot, onClose }: { slot: Row<SlotIndex> | null; onClose(): void }): ReactElement {
  // The last note stays while the sheet slides away.
  const [last, setLast] = useState(slot);
  if (slot && slot !== last) setLast(slot);
  const envelope = useEnvelope<SlotBody>(SLOTS, last?.data.env);
  return (
    <OpenEnvelopeSheet
      collection={SLOTS} envelope={envelope} look="letter" open={slot !== null} onClose={onClose}
      renderBody={(body: SlotBody, from) => (
        <>
          <NoteBody body={body} />
          {last && envelope && <KeepNote slot={last} title={`${envelope.label}, ${dayText(last.data.occ)}`} body={body} from={from} />}
        </>
      )}
    />
  );
}

export function NoteCard({ slot, size = 'card' }: { slot: Row<SlotIndex>; size?: 'card' | 'row' }): ReactElement | null {
  const envelope = useEnvelope<SlotBody>(SLOTS, slot.data.env);
  const read = use(ReadNoteContext);
  return envelope ? <EnvelopeCard envelope={envelope} look="letter" size={size} onOpen={() => read(slot)} /> : null;
}
