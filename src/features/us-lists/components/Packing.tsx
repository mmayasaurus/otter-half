// The packing list's own furniture: three panes, the trip line, and the card for when everything is in.
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { PencilLine } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { Button, Card, ChipGroup, OtterAvatar, SegmentedControl, Sheet, Stack, Stepper, confirmDialog } from '@/core/ui';
import { whoColor } from '@/kits/us-common-kit';
import type { Who } from '@/kits/us-common-kit';
import { TAG_LABEL, TRIP_TAGS } from '../content/packing.data';
import { useListsApp } from '../hooks';
import type { ListRowData } from '../hooks';
import type { ItemRow } from '../logic/itemState';
import { tripLine } from '../logic/packing';
import type { TripTag } from '../types';

/** Panes a row can sit in; anything unknown (a partner who left) is shown with mine rather than lost. */
export const paneOf = (row: ItemRow, me: string, partner: string | undefined): Who =>
  row.data.col === 'both' || (partner !== undefined && row.data.col === partner) ? (row.data.col as Who) : me;

export function TagPicker({ value, onChange }: { value: TripTag[]; onChange(v: TripTag[]): void }) {
  return (
    <ChipGroup
      label="What kind of trip" multiple value={value} onChange={onChange}
      options={TRIP_TAGS.map((t) => ({ value: t.id, label: `${t.emoji} ${t.label}` }))}
    />
  );
}

export function PackingHead({ list, rows, pane, onPane, panes }: {
  list: ListRowData; rows: readonly ItemRow[]; pane: Who; onPane(p: Who): void; panes: boolean;
}) {
  const { me, partner } = useListsApp();
  const [editing, setEditing] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const trip = list.data.trip ?? { nights: 2, tags: [] };
  const order: Who[] = partner ? [me.id, partner.id, 'both'] : [me.id];
  const tally = (who: Who): string => {
    const all = rows.filter((r) => paneOf(r, me.id, partner?.id) === who);
    return `${all.filter((r) => r.data.done).length}/${all.length}`;
  };
  return (
    <div
      className="pb-3"
      onPointerDown={(e) => {
        start.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const s = start.current;
        start.current = null;
        if (!s || !panes) return;
        const dx = e.clientX - s.x;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(e.clientY - s.y) * 1.5) return;
        const next = order[order.indexOf(pane) + (dx < 0 ? 1 : -1)];
        if (next) onPane(next);
      }}
    >
      <button type="button" className="flex min-h-11 w-full touch-pan-y items-center gap-2 px-1 text-left text-sm font-bold text-ink-2" onClick={() => setEditing(true)}>
        <span className="min-w-0 truncate">🧳 {tripLine(trip.nights, trip.tags, TAG_LABEL)}</span>
        <PencilLine role="img" aria-label="Change the trip" className="size-4 shrink-0" />
      </button>
      {panes && partner && (
        <>
          <SegmentedControl
            label="Whose bag" value={pane} onChange={onPane} block
            options={[
              { value: me.id, label: `Mine ${tally(me.id)}` }, { value: partner.id, label: `${partner.name} ${tally(partner.id)}` }, { value: 'both', label: `Ours ${tally('both')}` },
            ]}
          />
          <div aria-hidden="true" className="mt-2 h-1 rounded-pill" style={{ background: whoColor(pane, me, partner) }} />
        </>
      )}
      <TripSheet key={`${trip.nights}|${trip.tags.join()}`} list={list} rows={rows} open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}

function TripSheet({ list, rows, open, onClose }: { list: ListRowData; rows: readonly ItemRow[]; open: boolean; onClose(): void }) {
  const { act } = useListsApp();
  const old = list.data.trip ?? { nights: 2, tags: [] };
  const [nights, setNights] = useState(old.nights);
  const [tags, setTags] = useState<TripTag[]>(old.tags);
  const save = async (): Promise<void> => {
    onClose();
    const scales = nights !== old.nights && rows.some((r) => r.data.perNight === true);
    const rescale = scales && await confirmDialog({
      title: 'Rescale countables?', body: `Socks and the like, from ${old.nights} to ${nights} nights.`, confirmLabel: 'Rescale', cancelLabel: 'Leave the numbers',
    });
    act.setTrip(list, { nights, tags }, rescale);
  };
  return (
    <Sheet open={open} onClose={onClose} title="The trip" footer={<Button block onClick={() => void save()}>Save</Button>}>
      <Stack gap={5}>
        <Stepper label="Nights" value={nights} onChange={setNights} min={1} max={30} />
        <TagPicker value={tags} onChange={setTags} />
      </Stack>
    </Sheet>
  );
}

export function PackedCard({ onArchive }: { onArchive(): void }) {
  const { me, partner } = useListsApp();
  const reduced = useReducedMotion();
  const hop = (delay: number): object => (reduced ? {} : { initial: { y: 24, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { type: 'spring', stiffness: 380, damping: 14, delay } });
  const packer = (look: typeof me.otter, delay: number): ReactNode => (
    <motion.span className="relative inline-block" {...hop(delay)}>
      <OtterAvatar look={look} size={60} mood="excited" />
      <span aria-hidden="true" className="absolute -right-2 bottom-0 text-2xl">🎒</span>
    </motion.span>
  );
  return (
    <Card tone="pearl" className="mb-4 text-center">
      <div className="flex justify-center gap-4">{packer(me.otter, 0)}{partner && packer(partner.otter, 0.12)}</div>
      <p className="mt-2 font-display text-xl font-semibold text-ink">All packed</p>
      <p className="mb-3 text-sm font-semibold text-ink-2">Archive it when you’re off. Next time starts from this one.</p>
      <Button onClick={onArchive}>Archive this trip</Button>
    </Card>
  );
}
