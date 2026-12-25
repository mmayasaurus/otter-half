// Two device settings (spec section 9). There is deliberately none that changes amounts.
import { type ReactElement } from 'react';
import { Card, Section, SegmentedControl, Stack, Switch } from '@/core/ui';
import { t } from '../strings';
import { useChipMode, useSounds, type ChipMode } from './juice';

export default function EconomySettings(): ReactElement {
  const [mode, setMode] = useChipMode();
  const [sounds, setSounds] = useSounds();
  const options: { value: ChipMode; label: string }[] = [
    { value: 'lively', label: t('settings.chips.lively') },
    { value: 'subtle', label: t('settings.chips.subtle') },
    { value: 'off', label: t('settings.chips.off') },
  ];
  return (
    <Section title={t('settings.title')}>
      <Card>
        <Stack gap={5}>
          <div>
            <p className="font-bold text-ink">{t('settings.chips')}</p>
            <p className="mb-3 text-sm text-ink-2">{t('settings.chips.line')}</p>
            <SegmentedControl label={t('settings.chips')} options={options} value={mode} onChange={setMode} />
          </div>
          <Switch label={t('settings.sounds')} description={t('settings.sounds.line')} value={sounds} onChange={setSounds} />
        </Stack>
      </Card>
    </Section>
  );
}
