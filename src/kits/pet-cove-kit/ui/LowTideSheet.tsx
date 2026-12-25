// Low Tide: rest without giving a reason. Hidden from the partner unless I say otherwise.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useSession } from '@/core/sdk';
import { useToday as useDayKey } from '@/core/services';
import { Button, ChipGroup, Sheet, Stack, Switch, formatDay, toast } from '@/core/ui';
import { LOW_TIDE, WISH_CHIPS, fill } from '../content/copy';
import { CoveError } from '../errors';
import { addDays } from '../logic/dates';
import { setLowTide, squeeze, useLowTide } from '../rest';
import type { CareResult, LocalDay, LowTideOpts, LowTideSheetProps, LowTideView, SqueezeButtonProps, WishChip } from '../types';
import { useCareToast } from './CareToast';
import { explain } from './parts';

/** One tap of minimum presence. Shows its own toast unless `onResult` is given. */
export function SqueezeButton({ block, onResult }: SqueezeButtonProps): ReactNode {
  const { toastNode, show } = useCareToast();
  const [busy, setBusy] = useState(false);
  const press = async (): Promise<void> => {
    setBusy(true);
    try {
      const r: CareResult = await squeeze();
      (onResult ?? show)(r);
    } catch (error) {
      toast(error instanceof CoveError && error.code === 'not-resting' ? LOW_TIDE.notResting : explain(error));
    } finally {
      setBusy(false);
    }
  };
  return <><Button block={block} variant="secondary" icon="🫶" loading={busy} onClick={() => void press()}>{LOW_TIDE.squeeze}</Button>{toastNode}</>;
}

export interface LowTideFormProps {
  view: LowTideView;
  today: LocalDay;
  partnerName: string;
  onSave(opts: LowTideOpts): void;
  squeezeButton?: ReactNode;
  busy?: boolean;
}
export function LowTideForm({ view, today, partnerName, onSave, squeezeButton, busy }: LowTideFormProps): ReactNode {
  const [until, setUntil] = useState<string>(view.until ?? 'open');
  const [wish, setWish] = useState<WishChip | null>(view.wish ?? null);
  const [visible, setVisible] = useState(view.visibleToPartner);
  const ends = [
    { value: 'open', label: LOW_TIDE.untilOpen },
    { value: addDays(today, 1), label: LOW_TIDE.untilTomorrow },
    ...[3, 7, 14].map((n) => ({ value: addDays(today, n), label: fill(LOW_TIDE.untilDays, { n }) })),
  ];
  if (view.until && !ends.some((e) => e.value === view.until)) ends.splice(1, 0, { value: view.until, label: formatDay(view.until) });
  const save = (): void => onSave({ on: true, visibleToPartner: visible, ...(until === 'open' ? {} : { until }), ...(wish ? { wish } : {}) });
  return (
    <Stack gap={5}>
      <p className="text-ink-2">{view.on ? LOW_TIDE.resting : LOW_TIDE.intro}</p>
      {view.on && squeezeButton}
      <ChipGroup label={LOW_TIDE.untilLabel} options={ends} value={until} onChange={setUntil} />
      <ChipGroup label={LOW_TIDE.wishLabel} optional multiple options={WISH_CHIPS.map((w) => ({ value: w.id, label: w.label }))}
        value={wish ? [wish] : []} onChange={(all) => setWish(all.at(-1) ?? null)} />
      <Switch label={fill(LOW_TIDE.visibleLabel, { partner: partnerName })} description={visible ? LOW_TIDE.visibleHelp : LOW_TIDE.hiddenHelp} value={visible} onChange={setVisible} />
      <Stack gap={2}>
        <Button block loading={busy} onClick={save}>{view.on ? LOW_TIDE.save : LOW_TIDE.on}</Button>
        {view.on && <Button block variant="ghost" disabled={busy} onClick={() => onSave({ on: false })}>{LOW_TIDE.off}</Button>}
      </Stack>
    </Stack>
  );
}

export function LowTideSheet({ open, onClose }: LowTideSheetProps): ReactNode {
  const view = useLowTide();
  const today = useDayKey();
  const { partner } = useSession();
  const [busy, setBusy] = useState(false);
  const { toastNode, show } = useCareToast();
  const save = async (opts: LowTideOpts): Promise<void> => {
    setBusy(true);
    try {
      await setLowTide(opts);
      toast(opts.on ? LOW_TIDE.resting : LOW_TIDE.ended, { icon: opts.on ? '🛌' : '🌊' });
      onClose();
    } catch (error) {
      toast(explain(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Sheet open={open} onClose={onClose} title={LOW_TIDE.title} tone="cove">
        <LowTideForm view={view} today={today} partnerName={partner?.name ?? LOW_TIDE.partnerWord} busy={busy} onSave={(o) => void save(o)}
          squeezeButton={<SqueezeButton block onResult={(r) => { show(r); onClose(); }} />} />
      </Sheet>
      {toastNode}
    </>
  );
}
