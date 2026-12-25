// The eight papers as swatches, and the photo slot of a sheet.
import type { ReactElement } from 'react';
import { Check, X } from 'lucide-react';
import { blobs } from '@/core/sdk';
import { IconButton, TextField, cx } from '@/core/ui';
import { LIMITS, type PaperId, type PhotoRef } from './model';
import { PAPERS } from './papers';
import { PaperSheet } from './Paper';

export function PaperPicker({ value, onPick }: { value: PaperId; onPick(id: PaperId): void }): ReactElement {
  return (
    <div role="radiogroup" aria-label="Paper" className="grid grid-cols-2 gap-3 p-1">
      {PAPERS.map((p) => (
        <button key={p.id} type="button" role="radio" aria-checked={p.id === value} onClick={() => onPick(p.id)} data-paper-choice={p.id}
          className={cx('relative rounded-control text-left transition-transform active:scale-[0.97]', p.id === value && 'outline-3 outline-offset-3 outline-primary')}>
          <PaperSheet paper={p.id} className="overflow-hidden" style={{ padding: p.id === 'kelp-lines' ? '14px 8px 10px 38px' : '14px 12px 10px', height: 92 }}>
            <span className="ub-paper__text block leading-tight">{p.name}</span>
          </PaperSheet>
          {p.id === value && <span className="absolute right-2 bottom-2 grid size-6 place-items-center rounded-pill bg-primary text-primary-ink"><Check size={15} strokeWidth={3} aria-hidden="true" /></span>}
        </button>
      ))}
    </div>
  );
}

export function PhotoSlot({ photo, onCaption, onRemove }: { photo: PhotoRef; onCaption(text: string): void; onRemove(): void }): ReactElement {
  return (
    <div className="flex items-start gap-3 rounded-card border border-line bg-surface p-3" data-photo-slot>
      <img src={blobs.url(photo.id)} alt={photo.alt?.trim() || 'Your photo'} className="size-20 shrink-0 rounded-control bg-surface-2 object-cover" />
      <TextField label="Say what's in the photo" optional value={photo.alt ?? ''} maxLength={LIMITS.caption} onChange={onCaption} />
      <IconButton label="Remove the photo" icon={X} onClick={onRemove} />
    </div>
  );
}
