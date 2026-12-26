import { useState } from 'react';
import { usePref } from '@/core/prefs';
import { now, OfflineError } from '@/core/sdk';
import { Button, Card, confirmDialog, formatTime, Switch, toast } from '@/core/ui';
import { ROLLOVER_HOUR } from '../config';
import { realIO } from '../io';
import { deviceZone } from '../platform';
import { currentConfig, offsetMinutes, useRaftDay, zoneEndsDay } from '../raft-day';
import { fill, S } from '../strings';
import { warnDev } from '../validate';
import { QUICK_REVEAL_PREF } from './SealedRevealCard';

/** 'America/Argentina/Buenos_Aires' → 'Buenos Aires'. */
export function zoneLabel(zone: string): string {
  return (zone.split('/').pop() ?? zone).replace(/_/g, ' ');
}

const rolloverTime = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(ROLLOVER_HOUR * 3_600_000);

export function DuoSettings() {
  const { zone, nextRolloverAt, ready, setZone } = useRaftDay();
  const [quick, setQuick] = usePref(QUICK_REVEAL_PREF, false);
  const [busy, setBusy] = useState(false);
  const here = deviceZone();
  const elsewhere = ready && offsetMinutes(here, nextRolloverAt) !== offsetMinutes(zone, nextRolloverAt);

  const move = async (): Promise<void> => {
    const ends = zoneEndsDay(here, now(), currentConfig(realIO()));
    const yes = await confirmDialog({
      title: `${S.settingsUseZone}?`, body: ends ? S.settingsConfirmEnds : S.settingsConfirm,
      confirmLabel: S.settingsYes, cancelLabel: S.settingsNo,
    });
    if (!yes) return;
    setBusy(true);
    try {
      await setZone(here);
      toast(S.settingsMoved, { tone: 'good' });
    } catch (err) {
      if (!(err instanceof OfflineError)) warnDev('could not change the Raft zone', err);
      toast(S.settingsOffline, { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card padded={false}>
      <div className="p-4">
        <p>{fill(S.settingsDay, { time: rolloverTime, zone: zoneLabel(zone) })}</p>
        {elsewhere && (
          <>
            <p className="text-ink-2">{fill(S.settingsLocal, { time: formatTime(nextRolloverAt) })}</p>
            <Button className="mt-3" size="sm" variant="secondary" loading={busy} onClick={() => void move()}>{S.settingsUseZone}</Button>
          </>
        )}
      </div>
      <div className="border-t border-line p-4">
        <Switch label={S.settingsQuick} description={S.settingsQuickHint} value={quick} onChange={setQuick} />
      </div>
    </Card>
  );
}
