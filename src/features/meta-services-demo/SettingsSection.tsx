import { useMutualOptIn, useMySetting, useSpaceSetting } from '@/core/services';
import { Card, Section, Stack, Stepper, Switch } from '@/core/ui';
import { FEATURE } from './ids';

export function SettingsSection() {
  const [minutes, setMinutes] = useSpaceSetting(`${FEATURE}.minutes`, 5);
  const [hints, setHints] = useMySetting(`${FEATURE}.hints`, true);
  const late = useMutualOptIn(`${FEATURE}.late`);
  return (
    <Section title="Settings">
      <Card>
        <Stack gap={4}>
          <Stepper inline={false} label="Minutes per round" hint="Shared by both of you" value={minutes} min={1} max={30} onChange={(v) => void setMinutes(v)} />
          <Switch label="Show hints" description="Only for you, on all your devices" value={hints} onChange={(v) => void setHints(v)} />
          <Switch label="Late-night questions" description="They open once you have both switched this on" value={late.mine} onChange={(v) => void late.set(v)} />
          <p data-testid="optin" className="text-ink-2">{late.active ? 'Late-night questions are open' : 'Late-night questions are closed'}</p>
        </Stack>
      </Card>
    </Section>
  );
}
