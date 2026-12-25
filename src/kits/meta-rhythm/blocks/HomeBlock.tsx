// Shell slot `home.cards`: the kit's pieces on the built-in Home. A home that places the chart or the pad itself
// (meta-home) makes the whole block step aside.
import { Card } from '@/core/ui';
import { InHomeBlock, useElsewhere } from '../components/surface';
import { PawHoldPad } from '../components/PawHoldPad';
import { TideChart } from '../components/TideChart';
import { TideGoalCard } from '../components/TideGoalCard';
import { TuckInButton } from '../components/TuckInButton';

export default function HomeBlock() {
  const chart = useElsewhere('chart');
  const pad = useElsewhere('pad');
  if (chart || pad) return null;
  return (
    <InHomeBlock value={true}>
      <Card><TideChart /></Card>
      <Card className="flex justify-center"><PawHoldPad /></Card>
      <TideGoalCard />
      <TuckInButton variant="row" />
    </InHomeBlock>
  );
}
