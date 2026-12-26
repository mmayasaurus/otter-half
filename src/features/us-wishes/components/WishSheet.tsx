// Add or edit one of my wishes (spec 3.7). "Where" stays plain text: it is never turned into a link or fetched.
import { useState, type ReactElement } from 'react';
import { Button, Chip, Sheet, Switch, TextArea, TextField } from '@/core/ui';
import { TITLE_MAX, WHERE_MAX, WISH_NOTE_MAX } from '../constants';
import { WISH_PLACEHOLDERS } from '../content/placeholders';
import { BAND } from '../copy';
import { usePick } from '../hooks';
import type { WishRow } from '../logic/wishes';
import type { WishInput } from '../store';
import { BANDS } from '../types';

export function WishSheet({ editing, initialTitle = '', onSave, onClose }: { editing?: WishRow; initialTitle?: string; onSave(w: WishInput, hint: boolean): void; onClose(): void }): ReactElement {
  const [w, setW] = useState<WishInput>(() => (editing ? { title: editing.data.title, note: editing.data.note, band: editing.data.band ?? null, where: editing.data.where } : { title: initialTitle }));
  const [hint, setHint] = useState(editing?.data.hintAt !== undefined);
  const placeholder = usePick(WISH_PLACEHOLDERS);
  const change = (patch: Partial<WishInput>): void => setW({ ...w, ...patch });
  const save = (): void => {
    if (!w.title.trim()) return;
    onClose();
    onSave(w, hint);
  };
  return (
    <Sheet open onClose={onClose} title={editing ? 'Edit this wish' : 'A new wish'} footer={<Button block disabled={!w.title.trim()} onClick={save}>{editing ? 'Save' : 'Put it on the list'}</Button>}>
      <div className="flex flex-col gap-4">
        <TextField label="What would you love?" value={w.title} maxLength={TITLE_MAX} placeholder={placeholder} autoFocus={!editing} onChange={(title) => change({ title })} onSubmit={save} />
        <TextArea label="Note" optional value={w.note ?? ''} maxLength={WISH_NOTE_MAX} minRows={2} hint="Size, colour, which one exactly" onChange={(note) => change({ note })} />
        <div role="group" aria-label="Price band">
          <p className="mb-2 font-bold text-ink">Roughly how much?</p>
          <div className="flex flex-wrap gap-2">{BANDS.map((b) => <Chip key={b} selected={w.band === b} onClick={() => change({ band: w.band === b ? null : b })}>{BAND[b]}</Chip>)}</div>
        </div>
        <TextField label="Where to find it" optional value={w.where ?? ''} maxLength={WHERE_MAX} onChange={(where) => change({ where })} />
        <Switch label="Hint hint" description="It floats to the top of the list. Three at a time." leading="👀" value={hint} onChange={setHint} />
      </div>
    </Sheet>
  );
}
