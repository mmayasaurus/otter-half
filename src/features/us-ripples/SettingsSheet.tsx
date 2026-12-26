// Settings (spec section 9): when hellos reach me, how the paw pad holds, sound, and our own ripples.
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { usePref } from '@/core/prefs';
import { useMySetting, useSpaceSetting } from '@/core/services';
import { ListRow, SegmentedControl, Select, Sheet, Switch } from '@/core/ui';
import { background } from './actions';
import { COPY } from './catalog';
import { AM_RANGE, HOURS_STEP, PM_RANGE, PREF_ARRIVAL_SOUND, SETTING_HOLD_MODE, hoursSettingKey } from './constants';
import { cleanHours, clockLabel } from './delivery';
import { useRaft, useRouteSheet } from './hooks';
import type { CustomRipple, Hours } from './types';

export type HoldMode = 'press' | 'tap';

const steps = ([lo, hi]: readonly [number, number]): { value: string; label: string }[] => {
  const out: { value: string; label: string }[] = [];
  for (let m = lo; m <= hi; m += HOURS_STEP) out.push({ value: String(m), label: clockLabel(m) });
  if (hi % HOURS_STEP !== 0) out.push({ value: String(hi), label: clockLabel(hi) });
  return out;
};
const AM = steps(AM_RANGE);
const PM = steps(PM_RANGE);

export function SettingsSheet({ custom }: { custom: Record<1 | 2, CustomRipple | null> }): ReactElement {
  const { open, close } = useRouteSheet();
  const { me } = useRaft();
  const nav = useNav();
  const [raw, setHours] = useSpaceSetting<Hours | null>(hoursSettingKey(me.id), null);
  const hours = cleanHours(raw);
  const [mode, setMode] = useMySetting<HoldMode>(SETTING_HOLD_MODE, 'press');
  const [sound, setSound] = usePref(PREF_ARRIVAL_SOUND, true);
  const save = (patch: Partial<Hours>): void => background('saving your hours', setHours(cleanHours({ ...hours, ...patch })));

  return (
    <Sheet open={open} onClose={close} title="Settings">
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] items-end gap-3">
          <Select label="Good mornings reach me at" options={AM} value={String(hours.am)} onChange={(v) => save({ am: Number(v) })} />
          <Select label="Goodnights reach me at" options={PM} value={String(hours.pm)} onChange={(v) => save({ pm: Number(v) })} />
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="font-bold text-ink">Paw pad</h3>
          <SegmentedControl
            label="Paw pad" value={mode} onChange={(v: HoldMode) => background('saving the paw pad', setMode(v))}
            options={[{ value: 'press', label: 'Press and hold' }, { value: 'tap', label: 'Tap to hold' }]}
          />
        </div>
        <Switch label="Play a sound when ripples arrive" value={sound} onChange={setSound} />
        <div className="flex flex-col gap-1">
          <h3 className="font-bold text-ink">Our own ripples</h3>
          {([1, 2] as const).map((slot) => (
            <ListRow key={slot} leading={custom[slot]?.emoji ?? '＋'} title={custom[slot]?.label ?? 'Design one'} subtitle={`Slot ${slot}`} onClick={() => nav.go(`/custom/${slot}`)} />
          ))}
        </div>
        <p className="text-center text-sm text-ink-2">{COPY.settingsFooter}</p>
      </div>
    </Sheet>
  );
}
