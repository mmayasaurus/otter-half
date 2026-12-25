// The kit's settings: two for the Raft, one that is only mine.
import { Card, ChipGroup, Switch } from '@/core/ui';
import type { SettingsSection } from '../types';
import { WEEKDAYS } from '../logic/dates';
import { useReportSettings, useWelcomeBackSetting } from '../hooks';
import { text } from '../strings';

const DAYS = WEEKDAYS.map((name, value) => ({ value, label: name.slice(0, 3) }));

export function ReportDaySetting() {
  const { dow, weekly, set } = useReportSettings();
  const [welcome, setWelcome] = useWelcomeBackSetting();
  return (
    <Card className="flex flex-col gap-4">
      <Switch label={text('settings.weekly')} description={text('settings.weekly.hint')} value={weekly} onChange={(on) => void set({ weekly: on })} />
      {weekly && <ChipGroup label={text('settings.day')} hint={text('settings.day.hint')} options={DAYS} value={dow} onChange={(day) => void set({ dow: day })} />}
      <Switch label={text('settings.welcome')} description={text('settings.welcome.hint')} value={welcome} onChange={setWelcome} />
    </Card>
  );
}

export const recapSettingsSection: SettingsSection = {
  id: 'recap', title: text('settings.title'), icon: '🍾', order: 65, render: () => <ReportDaySetting />,
};
