// A list's emoji: a square button beside the name, and the picker in a sheet.
import { useState } from 'react';
import { EmojiPicker, Sheet } from '@/core/ui';

export function IconPick({ value, onChange }: { value: string; onChange(emoji: string): void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={`Icon: ${value}. Change it`} className="grid size-13 shrink-0 place-items-center rounded-control border border-line-strong bg-surface text-2xl active:scale-95" onClick={() => setOpen(true)}>
        <span aria-hidden="true">{value}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Pick an icon">
        <EmojiPicker
          label="Icon" value={value}
          onChange={(e) => {
            onChange(e);
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}
