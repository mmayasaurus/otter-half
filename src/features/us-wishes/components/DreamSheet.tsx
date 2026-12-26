// Add or edit a dream (spec 3.1). Mounted only while it is open, so every opening starts fresh.
import { useState, type ReactElement } from 'react';
import { Button, Card, ChipGroup, Sheet, TextArea, TextField } from '@/core/ui';
import { TITLE_MAX, WHY_MAX } from '../constants';
import { CATEGORY } from '../content/categories';
import { DREAM_PLACEHOLDERS, WHY_PLACEHOLDERS } from '../content/placeholders';
import { COPY } from '../copy';
import { useDreams, usePick } from '../hooks';
import { sameTitle, type DreamRow } from '../logic/dreams';
import type { DreamInput } from '../store';
import { CATEGORIES } from '../types';

export function AlreadyThere({ row, onOpen, onAnyway }: { row: DreamRow; onOpen(): void; onAnyway(): void }): ReactElement {
  return (
    <Card variant="flat" padded="sm" tone="shell" role="status">
      <p className="font-bold text-ink">{COPY.add.already}: {row.data.title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={onOpen}>{COPY.add.open}</Button>
        <Button size="sm" variant="ghost" onClick={onAnyway}>{COPY.add.anyway}</Button>
      </div>
    </Card>
  );
}

export function DreamSheet({ onClose, onSave, onOpen, editing, initial }: {
  onClose(): void;
  onSave(d: DreamInput): void;
  onOpen(id: string): void;
  editing?: DreamRow;
  initial?: Partial<DreamInput>;
}): ReactElement {
  const { open } = useDreams();
  const [d, setD] = useState<DreamInput>(() => (editing ? { title: editing.data.title, why: editing.data.why, cat: editing.data.cat } : { title: '', cat: 'adventures', ...initial }));
  const [twin, setTwin] = useState<DreamRow | null>(null);
  const titleHint = usePick(DREAM_PLACEHOLDERS);
  const whyHint = usePick(WHY_PLACEHOLDERS);
  const change = (patch: Partial<DreamInput>): void => {
    setD({ ...d, ...patch });
    setTwin(null);
  };
  const finish = (): void => {
    onSave(d);
    onClose();
  };
  const submit = (): void => {
    if (!d.title.trim()) return;
    const same = editing ? undefined : sameTitle(open, d.title);
    if (same) setTwin(same);
    else finish();
  };
  return (
    <Sheet open onClose={onClose} title={editing ? 'Edit this dream' : 'A new dream'} footer={<Button block disabled={!d.title.trim()} onClick={submit}>{editing ? 'Save' : 'Put it up there'}</Button>}>
      <div className="flex flex-col gap-4">
        <TextField label="What would you love to do?" value={d.title} maxLength={TITLE_MAX} placeholder={titleHint} autoFocus onChange={(title) => change({ title })} onSubmit={submit} />
        {twin && <AlreadyThere row={twin} onOpen={() => onOpen(twin.id)} onAnyway={finish} />}
        <ChipGroup label="What kind of dream?" options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY[c].label, icon: CATEGORY[c].emoji }))} value={d.cat} onChange={(cat) => change({ cat })} />
        <TextArea label="Why this one?" optional value={d.why ?? ''} maxLength={WHY_MAX} minRows={2} placeholder={whyHint} onChange={(why) => change({ why })} />
      </div>
    </Sheet>
  );
}
