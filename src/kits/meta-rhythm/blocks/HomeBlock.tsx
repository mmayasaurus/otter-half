// Shell slot `home.cards`: the kit's pieces for whatever Home there is. A home that places the chart or the pad
// itself (meta-home) also has its own way to end the day; only the Tide Goal is left to add, unless it has that too.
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
  const placed = chart || pad;
  return (
    <InHomeBlock value={true}>
      {!placed && <Card><TideChart /></Card>}
      {!placed && <Card className="flex justify-center"><PawHoldPad /></Card>}
      {!tide && <TideGoalCard />}
      {!placed && <TuckInButton variant="row" />}
    </InHomeBlock>
  );
}
