// Low Tide (spec 3.9): each control saves as it is touched. Nobody else sees any of it unless I say so.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button, ChipGroup, Sheet, Stack, Switch, toast } from '@/core/ui';
import { WISH_CHIPS, setLowTide, squeeze, useCareToday, useLowTide } from '@/kits/pet-cove-kit';
import type { LowTideOpts, WishChip } from '@/kits/pet-cove-kit';
import { dateLabel } from '@/core/copy';
import { day } from '@/core/services';
import { addDays } from './night';
import { useCove } from './state';
import { S } from './strings';

/** The kit tags its own Low Tide squeeze with this refId (spec A6). */
const SQUEEZE = 'squeeze';
type Span = 'open' | 'today' | 'three' | 'week';

/** The last day of rest. The kit counts that day in, so "just today" ends today. */
export function spanUntil(span: Span, today: string): string | undefined {
  return span === 'open' ? undefined : addDays(today, span === 'today' ? 0 : span === 'three' ? 2 : 6);
}

/** The chip that stands for a stored end of rest; null for a day none of them would pick, some days into the rest. */
export function spanOf(until: string | undefined, today: string): Span | null {
  if (!until) return 'open';
  return (['today', 'three', 'week'] as const).find((s) => spanUntil(s, today) === until) ?? null;
}

export function LowTideSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactNode {
  return <Sheet open={open} onClose={onClose} tone="cove" title={S.ltTitle} description={S.ltBody}><LowTideBody onClose={onClose} /></Sheet>;
}

function LowTideBody({ onClose }: { onClose(): void }): ReactNode {
  const { partner, myName, showCare } = useCove();
  const view = useLowTide();
  const care = useCareToday();
  const today = day.today();
  const [picked, setPicked] = useState<Span | null>(null);
  const [busy, setBusy] = useState(false);
  const squeezed = care.some((e) => e.refId === SQUEEZE);
  const partnerWord = partner?.name ?? S.yourPartner;
  const span = picked ?? spanOf(view.until, today);

  const save = (patch: Partial<LowTideOpts> & { on: boolean }): void => {
    const next: LowTideOpts = { on: patch.on };
    if (patch.on) {
      next.visibleToPartner = patch.visibleToPartner ?? view.visibleToPartner;
      const until = 'until' in patch ? patch.until : view.until ?? (span ? spanUntil(span, today) : undefined);
      if (until) next.until = until;
      const wish = 'wish' in patch ? patch.wish : view.wish;
      if (wish && next.visibleToPartner) next.wish = wish;
    }
    setLowTide(next).catch((error: unknown) => {
      console.warn('[pet-cove] Low Tide was not saved', error);
      toast(S.kitError);
    });
  };
  const pressSqueeze = async (): Promise<void> => {
    setBusy(true);
    try {
      const r = await squeeze();
      onClose();
      showCare(r);
    } catch (error) {
      console.warn('[pet-cove] the squeeze did not land', error);
      toast(S.kitError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack gap={5}>
      <Switch label={S.ltSwitch} value={view.on} onChange={(on) => save({ on })} />
      <ChipGroup<Span> label={S.ltHowLong} value={span} hint={span === null && view.until ? S.ltUntil(dateLabel(view.until, 'long')) : undefined}
        options={[{ value: 'open', label: S.ltUntilISay }, { value: 'today', label: S.ltToday }, { value: 'three', label: S.lt3 }, { value: 'week', label: S.ltWeek }]}
        onChange={(s) => { setPicked(s); if (view.on) save({ on: true, until: spanUntil(s, today) }); }} />
      {view.on && (
        <>
          <Switch label={S.ltVisible(partnerWord)} description={view.visibleToPartner ? S.ltVisibleOn(partnerWord) : S.ltVisibleOff(myName)}
            value={view.visibleToPartner} onChange={(v) => save({ on: true, visibleToPartner: v })} />
          {view.visibleToPartner && (
            <ChipGroup<WishChip> label={S.ltWish} multiple optional options={WISH_CHIPS.map((w) => ({ value: w.id, label: S.wish[w.id] ?? w.label }))}
              value={view.wish ? [view.wish] : []} onChange={(all) => save({ on: true, wish: all.find((w) => w !== view.wish) })} />
          )}
          <Button block variant="secondary" icon="🫶" loading={busy} disabled={squeezed} onClick={() => void pressSqueeze()}>{squeezed ? S.ltSqueezed : S.ltSqueeze}</Button>
        </>
      )}
      <p className="m-0 text-center text-sm text-ink-2">{S.ltFoot}</p>
      <Button block onClick={onClose}>{S.done}</Button>
    </Stack>
  );
}
