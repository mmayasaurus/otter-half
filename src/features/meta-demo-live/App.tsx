import { useNav } from '@/core/nav';
import { Card, ListRow, Screen } from '@/core/ui';
import { RaceScreen } from './RaceScreen';
import { WaveScreen } from './WaveScreen';

export default function App() {
  const nav = useNav();
  if (nav.match('/race')) return <RaceScreen />;
  if (nav.match('/wave')) return <WaveScreen />;
  return (
    <Screen title="Live kit demo" subtitle="Two tiny games, two ways to share a moment">
      <div className="flex flex-col gap-3">
        <Card padded={false}>
          <ListRow leading="🏁" title="Tap Race" subtitle="Together, right now. Ten seconds of frantic tapping." clamp={false} onClick={() => nav.go('/race')} />
        </Card>
        <Card padded={false}>
          <ListRow leading="📻" title="Same Wavelength" subtitle="Whenever you like. Pick a number, then see how close you were." clamp={false} onClick={() => nav.go('/wave')} />
        </Card>
      </div>
    </Screen>
  );
}
