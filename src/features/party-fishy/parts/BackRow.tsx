// One step back through what I have already sealed, and forward again.
import type { JSX } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Button, IconButton } from '@/core/ui';

export function BackRow(p: { back?: number; forward?: number; onGo: (f: number) => void }): JSX.Element | null {
  const { back, forward } = p;
  if (back === undefined && forward === undefined) return null;
  return (
    <div className="-mb-2 -mt-1 flex items-center justify-between">
      {back !== undefined ? <IconButton label="Back one fact" icon={ChevronLeft} onClick={() => p.onGo(back)} /> : <span />}
      {forward !== undefined ? <Button size="sm" variant="ghost" onClick={() => p.onGo(forward)}>Forward</Button> : null}
    </div>
  );
}
