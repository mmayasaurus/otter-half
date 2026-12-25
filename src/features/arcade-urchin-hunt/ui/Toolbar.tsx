// The thumb zone, 56 px tall: Dip | Kelp as a switch (quick taps) or as two buttons for the chosen cell
// (careful taps), with Hint or Sonar on the left.
import type { ReactNode } from 'react';
import { Droplet, Lightbulb, Radar, Sprout } from 'lucide-react';
import { Button, SegmentedControl } from '@/core/ui';

export type TapMode = 'dip' | 'kelp';

export function ToolbarFrame({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex h-14 w-full max-w-md flex-none items-center gap-2 px-3" data-testid="uh-toolbar">{children}</div>;
}

export function QuickTools({ mode, onMode, kelpReady, left }: { mode: TapMode; onMode: (m: TapMode) => void; kelpReady: boolean; left?: ReactNode }) {
  return (
    <ToolbarFrame>
      {left}
      <SegmentedControl<TapMode>
        label="What a tap does" value={mode} onChange={onMode} className="min-w-0 flex-1"
        options={[{ value: 'dip', label: 'Dip', icon: Droplet }, { value: 'kelp', label: 'Kelp', icon: Sprout, disabled: !kelpReady }]}
      />
    </ToolbarFrame>
  );
}

export function CarefulTools({ second, canDip, canMark, onDip, onMark, left }: {
  second: 'Kelp' | 'Note';
  canDip: boolean;
  canMark: boolean;
  onDip: () => void;
  onMark: () => void;
  left?: ReactNode;
}) {
  return (
    <ToolbarFrame>
      {left}
      <Button className="min-w-0 flex-1" icon={Droplet} disabled={!canDip} onClick={onDip} data-testid="uh-dip">Dip</Button>
      <Button className="min-w-0 flex-1" variant="secondary" icon={Sprout} disabled={!canMark} onClick={onMark} data-testid="uh-mark">{second}</Button>
    </ToolbarFrame>
  );
}

export function HintButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return <Button variant="secondary" icon={Lightbulb} onClick={onClick} disabled={disabled} data-testid="uh-hint">Hint</Button>;
}

export function SonarButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled: boolean }) {
  return <Button variant="secondary" icon={Radar} onClick={onClick} disabled={disabled} data-testid="uh-sonar">{label}</Button>;
}
