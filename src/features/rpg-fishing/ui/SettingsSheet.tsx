import type { JSX } from 'react';
import { SegmentedControl, Sheet, Switch } from '@/core/ui';
import { T } from '../content/lines';
import { say } from '../say';
import { useFishing } from '../state/useFishing';

function Choice<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: { value: V; label: string }[]; onChange(v: V): void }): JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-1">
      <span className="font-bold">{label}</span>
      <div className="min-w-44"><SegmentedControl label={label} options={options} value={value} onChange={onChange} /></div>
    </div>
  );
}
/** All of it stays on this phone. */
export function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }): JSX.Element {
  const { settings: s } = useFishing();
  return (
    <Sheet open={open} onClose={onClose} title={say(T.settings)}>
      <div className="flex flex-col gap-3 pb-2">
        <Switch label={say(T.relaxed)} description={`${say(T.relaxedHint)} ${say(T.nextCast)}`} value={s.relaxed} onChange={s.setRelaxed} />
        <Switch label={say(T.tapMode)} description={say(T.tapHint)} value={s.taps} onChange={s.setTaps} />
        <Switch label={say(T.calm)} description={say(T.calmHint)} value={s.calm} onChange={s.setCalm} />
        <Choice label={say(T.side)} value={s.side} onChange={s.setSide} options={[{ value: 'left', label: say(T.left) }, { value: 'right', label: say(T.right) }]} />
        <Choice label={say(T.units)} value={s.unit} onChange={s.setUnit} options={[{ value: 'cm', label: say(T.cm) }, { value: 'in', label: say(T.inches) }]} />
      </div>
    </Sheet>
  );
}
