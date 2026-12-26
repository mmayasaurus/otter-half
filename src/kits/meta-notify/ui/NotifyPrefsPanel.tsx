// What may chime, and when (spec 9). Private to the member. Mounted by meta-settings; also a screen of its own.
import { useState } from 'react';
import type { ComponentProps } from 'react';
import { Button, Card, Divider, Screen, Switch, TextField } from '@/core/ui';
import { NOTIFY_CONFIG } from '../config';
import { parseClock } from '../logic/time';
import { useDevicePref, useNotifyPrefs, useQuietTide } from '../store/hooks';
import { useKit } from '../store/KitContext';
import { t } from '../strings';
import { quietLabel } from './parts';
import { QuietTideSheet } from './QuietTide';

function Clock({ label, value, onChange }: { label: string; value: string; onChange(v: string): void }) {
  return (
    <TextField
      type="time" label={label} value={value} className="min-w-0 flex-1"
      onChange={(v) => {
        // The phone's picker can be cleared; a cleared time changes nothing.
        if (parseClock(v) !== null) onChange(v);
      }}
    />
  );
}

/** With very large text the switch goes under its words instead of squeezing them into a few letters a line. */
function Row(props: ComponentProps<typeof Switch>) {
  return <Switch {...props} className="flex-wrap justify-end [&>.oh-toggle\_\_text]:basis-36" />;
}

export function NotifyPrefsPanel() {
  const { platform } = useKit();
  const [prefs, patch] = useNotifyPrefs();
  const [long, setLong] = useDevicePref('longToasts');
  const { until } = useQuietTide();
  const [sheet, setSheet] = useState(false);
  const partner = platform.partner()?.name;
  const { classes, digestTime, quietHours } = prefs;
  const daily = digestTime !== null;
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <Row
          label={partner ? t('prefs.partner', { partner }) : t('prefs.partner.solo')} description={t('prefs.partner.note')}
          value={classes.partner} onChange={(on) => patch({ classes: { ...classes, partner: on } })}
        />
        <Divider />
        <Row
          label={t('prefs.turn')} description={t('prefs.turn.note')}
          value={classes.turn} onChange={(on) => patch({ classes: { ...classes, turn: on } })}
        />
        <Divider />
        <Row
          label={t('prefs.app')} description={t('prefs.app.note')} value={daily}
          onChange={(on) => patch({ digestTime: on ? NOTIFY_CONFIG.digest.suggestedTime : null, classes: { ...classes, app: on } })}
        />
        {daily && (
          <div className="pb-3">
            <Clock label={t('prefs.app.time')} value={digestTime} onChange={(v) => patch({ digestTime: v, classes: { ...classes, app: true } })} />
          </div>
        )}
      </Card>
      <Card>
        <Row
          label={t('prefs.hours')} description={t('prefs.hours.note')}
          value={quietHours.on} onChange={(on) => patch({ quietHours: { ...quietHours, on } })}
        />
        {quietHours.on && (
          <div className="flex gap-3 pb-3">
            <Clock label={t('prefs.hours.from')} value={quietHours.start} onChange={(start) => patch({ quietHours: { ...quietHours, start } })} />
            <Clock label={t('prefs.hours.to')} value={quietHours.end} onChange={(end) => patch({ quietHours: { ...quietHours, end } })} />
          </div>
        )}
        <Divider />
        <Row label={t('prefs.discreet')} description={t('prefs.discreet.note')} value={prefs.discreet} onChange={(on) => patch({ discreet: on })} />
        <Divider />
        <Row label={t('prefs.long')} value={long} onChange={setLong} />
      </Card>
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-40 flex-1">
            <p className="font-bold text-ink">{t('quiet.title')}</p>
            <p className="text-sm text-ink-2">{t('prefs.tide.note')}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setSheet(true)}>
            {until === null ? t('quiet.title') : quietLabel(platform, until)}
          </Button>
        </div>
      </Card>
      <p className="px-4 pb-2 text-center text-sm text-ink-3">{t('prefs.foot')}</p>
      <QuietTideSheet open={sheet} onClose={() => setSheet(false)} />
    </div>
  );
}

/** The panel as a screen, for builds whose settings do not mount it themselves. */
export function NotifyPrefsScreen() {
  return <Screen title={t('prefs.screen')} tone="cove"><NotifyPrefsPanel /></Screen>;
}
