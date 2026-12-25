// Shell slot `settings.sections`: pace, going ashore, tap instead of hold, and what the partner can see.
import { useState } from 'react';
import { ListRow, Section, Switch, Card } from '@/core/ui';
import { dateLabel } from '@/core/copy';
import { usePref } from '@/core/prefs';
import { AshoreSheet } from '../components/Ashore';
import { Suitcase } from '../components/art';
import { PacePicker } from '../components/PacePicker';
import { PREFS } from '../config';
import { useAshore } from '../hooks';
import { t } from '../strings';

export default function SettingsBlock() {
  const [open, setOpen] = useState(false);
  const { ashore, until } = useAshore();
  const [tap, setTap] = usePref(PREFS.pawOneTap, false);
  return (
    <Section title={t('settings.title')}>
      <Card><PacePicker /></Card>
      <Card padded="sm" className="flex flex-col gap-1">
        <ListRow
          leading={<Suitcase size={28} />} title={t('settings.ashore')} clamp={false} onClick={() => setOpen(true)}
          subtitle={ashore && until ? t('ashore.now', { date: dateLabel(until, 'soft') }) : t('settings.ashore.sub')}
        />
        <Switch label={t('settings.tap')} description={t('settings.tap.sub')} value={tap} onChange={setTap} />
      </Card>
      <Card variant="inset">
        <h3 className="font-bold text-ink">{t('settings.sees.title')}</h3>
        <p className="mt-1 text-[0.95rem] text-ink-2">{t('settings.sees')}</p>
      </Card>
      <AshoreSheet open={open} onClose={() => setOpen(false)} />
    </Section>
  );
}
