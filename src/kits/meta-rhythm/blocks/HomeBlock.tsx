// Shell slot `home.cards`: the kit's pieces for whatever Home there is. A Home that comes from a kit (meta-home) places
// the chart, the pad and its own way to end the day, and may leave one out on purpose (no chart on the first day, a line
// instead of the pad once paws met). So what is on screen right now cannot decide it: the route does. Only the Tide
// Goal is left to add there, unless that Home shows it too.
import { useShellRoute } from '@/core/registry';
import { Card } from '@/core/ui';
import { InHomeBlock, useElsewhere } from '../components/surface';
import { PawHoldPad } from '../components/PawHoldPad';
import { TideChart } from '../components/TideChart';
import { TideGoalCard } from '../components/TideGoalCard';
import { TuckInButton } from '../components/TuckInButton';

export default function HomeBlock() {
  const chart = useElsewhere('chart');
  const pad = useElsewhere('pad');
  const tide = useElsewhere('tide');
  const { match, loading } = useShellRoute('/');
  const placed = loading || match !== null || chart || pad;
  return (
    <InHomeBlock value={true}>
      {!placed && <Card><TideChart /></Card>}
      {!placed && <Card className="flex justify-center"><PawHoldPad /></Card>}
      {!tide && <TideGoalCard />}
      {!placed && <TuckInButton variant="row" />}
    </InHomeBlock>
  );
}
