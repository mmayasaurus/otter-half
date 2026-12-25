// Sea Glass Voyage: routes, and the one place that keeps the shared ledger level with the chart.
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen } from '@/core/ui';
import { useSettle, useVoyage } from './data/store';
import { LevelScreen } from './screens/LevelScreen';
import { Lobby } from './screens/Lobby';
import { MapScreen } from './screens/MapScreen';
import { RescueScreen } from './screens/RescueScreen';
import { TideScreen } from './screens/TideScreen';
import './voyage.css';

export default function App() {
  const nav = useNav();
  const voyage = useVoyage();
  useSettle(voyage);

  const level = nav.match('/level/:n');
  const rescue = nav.match('/rescue/:rid');
  if (nav.match('/')) return <Lobby voyage={voyage} />;
  if (nav.match('/map')) return <MapScreen voyage={voyage} />;
  if (level) return <LevelScreen voyage={voyage} param={level.n ?? ''} />;
  if (rescue) return <RescueScreen key={rescue.rid} voyage={voyage} rid={rescue.rid ?? ''} />;
  if (nav.match('/tide')) return <TideScreen />;
  return (
    <Screen title="Sea Glass Voyage" back tone="play">
      <EmptyState icon="⛵" title="Nothing on this stretch" body="That page is not on the chart." action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the lobby</Button>} />
    </Screen>
  );
}
