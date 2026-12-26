import { useNav } from '@/core/nav';
import { Screen } from '@/core/ui';
import { Vanished } from './components/Gate';
import './components/flotsam.css';
import { LiveRoom } from './screens/LiveRoom';
import { Lobby } from './screens/Lobby';
import { RackPlay } from './screens/RackPlay';
import { RackResult } from './screens/RackResult';
import { Setup } from './screens/Setup';
import { Solo } from './screens/Solo';
import { SoloSummary } from './screens/SoloSummary';
import { UntanglePlay } from './screens/UntanglePlay';
import { UntangleResult } from './screens/UntangleResult';

export default function App() {
  const nav = useNav();
  if (nav.match('/')) return <Lobby />;
  if (nav.match('/new')) return <Setup />;
  if (nav.match('/solo')) return <Solo />;
  const summary = nav.match('/solo/run/:runId');
  if (summary) return <SoloSummary key={summary.runId} runId={summary.runId} />;
  const live = nav.match('/live/:roundId');
  if (live) return <LiveRoom key={live.roundId} roundId={live.roundId} />;
  const rack = nav.match('/r/:roundId');
  if (rack) return <RackPlay key={rack.roundId} roundId={rack.roundId} />;
  const haul = nav.match('/r/:roundId/result');
  if (haul) return <RackResult key={haul.roundId} roundId={haul.roundId} />;
  const knots = nav.match('/u/:roundId');
  if (knots) return <UntanglePlay key={knots.roundId} roundId={knots.roundId} />;
  const untangled = nav.match('/u/:roundId/result');
  if (untangled) return <UntangleResult key={untangled.roundId} roundId={untangled.roundId} />;
  return <Screen title="Flotsam"><Vanished /></Screen>;
}
