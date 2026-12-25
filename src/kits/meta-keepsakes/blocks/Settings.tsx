// The Logbook's one setting (spec 9).
import { Card, Section, Switch } from '@/core/ui';
import { useMySetting } from '@/core/services';
import { TOASTS_SETTING } from '../ambient';
import { t } from '../strings';

export default function LogbookSettings() {
  const [on, setOn] = useMySetting(TOASTS_SETTING, true);
  return (
    <Section title={t('settings.title')}>
      <Card>
        <Switch label={t('settings.toasts')} description={t('settings.toasts.sub')} value={on} onChange={(next) => void setOn(next)} />
        <p className="mt-3 text-sm text-ink-2">{t('settings.private')}</p>
      </Card>
    </Section>
  );
}
