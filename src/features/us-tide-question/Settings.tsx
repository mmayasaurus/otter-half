// Tide Question — my delivery time and invitation, and the shared kit's depth and topic consent.
import type { ReactElement } from 'react';
import { go, link } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { Card, Screen, Section, Select, Stack, Switch } from '@/core/ui';
import { DepthDial, TopicSwitches } from '@/kits/us-prompt-kit';
import { SET_DELIVER_AT, SET_INVITE } from './model';

const ANY = 'any';
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const OPTIONS = [{ value: ANY, label: 'Whenever I open the app' }, ...TIMES.map((t) => ({ value: t, label: t }))];
const HELP = link('us-almanac', '/bigger-than-an-app');

export function Settings(): ReactElement {
  const [deliverAt, setDeliverAt] = useMySetting<string | null>(SET_DELIVER_AT, null);
  const [invite, setInvite] = useMySetting<boolean>(SET_INVITE, true);
  return (
    <Screen title="Tide Question settings">
      <Stack gap={6}>
        <Section title="On Home">
          <Card>
            <Stack gap={4}>
              <Select
                label="My delivery time" options={OPTIONS} value={deliverAt ?? ANY} onChange={(v) => setDeliverAt(v === ANY ? null : v)}
                hint="This is when Home tells you a new question washed up. You can always open it earlier."
              />
              <Switch label="Daily invitation" description="Show 'A new question washed up' on Home" value={invite} onChange={setInvite} />
            </Stack>
          </Card>
        </Section>
        <Section title="Depth" description="Daily questions stay at the gentler of your two settings."><DepthDial /></Section>
        <Section title="Topics" description="Switch a subject off and it won't come up. Nobody sees which."><Card><TopicSwitches /></Card></Section>
        <p className="text-sm text-ink-2">
          Some things are bigger than an app.{' '}
          <a href={HELP} className="inline-block py-2 underline" onClick={(e) => { e.preventDefault(); go(HELP); }}>Where to find people who can help</a>
        </p>
      </Stack>
    </Screen>
  );
}
