// "Change which?" for a repeating plan (spec 4.4).
import type { ReactElement } from 'react';
import { Button, Sheet } from '@/core/ui';

export interface ScopeChoice { label: string; onPick(): void; danger?: boolean }

export function ScopeSheet({ open, title, choices, onClose }: { open: boolean; title: string; choices: readonly ScopeChoice[]; onClose(): void }): ReactElement {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="flex flex-col gap-2">
        {choices.map((c) => (
          <Button key={c.label} block variant={c.danger ? 'danger' : 'secondary'} onClick={() => {
            onClose();
            c.onPick();
          }}>{c.label}</Button>
        ))}
        <Button block variant="ghost" onClick={onClose}>Never mind</Button>
      </div>
    </Sheet>
  );
}
