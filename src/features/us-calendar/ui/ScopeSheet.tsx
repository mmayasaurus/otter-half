// "Change which?" for a repeating plan (spec 4.4).
import { useRef, type ReactElement } from 'react';
import { Button, Sheet } from '@/core/ui';

export interface ScopeChoice { label: string; onPick(): void; danger?: boolean }

export function ScopeSheet({ open, title, choices, onClose }: { open: boolean; title: string; choices: readonly ScopeChoice[]; onClose(): void }): ReactElement {
  // While it slides away it still says what it said, and a second tap on it means nothing.
  const said = useRef({ title, choices });
  if (open) said.current = { title, choices };
  return (
    <Sheet open={open} onClose={onClose} title={said.current.title}>
      <div className="flex flex-col gap-2">
        {said.current.choices.map((c) => (
          <Button key={c.label} block variant={c.danger ? 'danger' : 'secondary'} onClick={() => {
            if (!open) return;
            onClose();
            c.onPick();
          }}>{c.label}</Button>
        ))}
        <Button block variant="ghost" onClick={onClose}>Never mind</Button>
      </div>
    </Sheet>
  );
}
