// One small screen that exercises every platform service; e2e.play.mjs drives it on two phones.
import { useNav } from '@/core/nav';
import { Screen, Stack } from '@/core/ui';
import { DaySection } from './DaySection';
import { FeedSection } from './FeedSection';
import { InboxSection } from './InboxSection';
import { SettingsSection } from './SettingsSection';
import { StatsSection } from './StatsSection';
import { WalletSection } from './WalletSection';

export default function App() {
  const nav = useNav();
  const note = nav.match('/note');
  return (
    <Screen
      title="Services demo"
      subtitle={note ? 'You followed the link in a note' : 'Everything the platform remembers for the two of you'}
    >
      <Stack gap={6}>
        <WalletSection />
        <InboxSection />
        <StatsSection />
        <DaySection />
        <FeedSection />
        <SettingsSection />
      </Stack>
    </Screen>
  );
}
