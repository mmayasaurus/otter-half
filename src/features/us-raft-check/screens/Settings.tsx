import { useState } from 'react';
import type { ReactElement } from 'react';
import { Card, ListRow, Screen, Section, Stack, Switch } from '@/core/ui';
import { ProfileSheet } from '@/kits/us-common-kit';
import { useRaft } from '../raft';
import { BiggerThanAnApp, RangeLine } from '../ui/bits';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function Settings(): ReactElement {
  const { profile, prefs, setPrefs } = useRaft();
  const [week, setWeek] = useState(false);
  return (
    <Screen title="Raft Check settings">
      <Stack gap={5}>
        <RangeLine />
        <Section title="For both of you">
          <Card padded={false}><ListRow leading="🗓️" title="Ritual day" subtitle="The same day as the Sea-Glass Jar" clamp={false} trailing={<span className="font-bold text-ink-2">{DAYS[profile.jarDay]}</span>} chevron onClick={() => setWeek(true)} /></Card>
        </Section>
        <Section title="Just for you">
          <Card>
            <Stack gap={4}>
              <Switch label="Invite me on the ritual day" description="One line on Home, gone by midnight. Never a notification." value={prefs.invite} onChange={(invite) => setPrefs({ invite })} />
              <Switch label="Tide ring" description="A ring that fills slowly over a turn. It never hurries anyone on." value={prefs.ring} onChange={(ring) => setPrefs({ ring })} />
              <Switch label="Keep the screen awake" description="While you two are side by side on this phone." value={prefs.awake} onChange={(awake) => setPrefs({ awake })} />
              <Switch label="Facing layout for topics" description="Turns the listener's half round, for when you sit opposite each other." value={prefs.facing} onChange={(facing) => setPrefs({ facing })} />
            </Stack>
          </Card>
        </Section>
        <BiggerThanAnApp />
      </Stack>
      <ProfileSheet open={week} onClose={() => setWeek(false)} focus="week" />
    </Screen>
  );
}
