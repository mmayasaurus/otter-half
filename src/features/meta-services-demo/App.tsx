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
  // Notes and waves link to their own paths: an item that links to the screen already open is read on arrival.
  const cameFrom = nav.match('/note') ? 'a note' : nav.match('/wave') ? 'a wave' : null;
  return (
    <Screen
      title="Services demo"
      subtitle={cameFrom ? `You followed the link in ${cameFrom}` : 'What the two of you share'}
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
