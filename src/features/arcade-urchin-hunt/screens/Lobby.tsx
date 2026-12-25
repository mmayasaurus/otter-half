// / — the kit's lobby with our tide pool on top and the joint bests below.
import { useCollection, useMe, usePartner } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Card } from '@/core/ui';
import { ArcadeLobby, useRivalry } from '@/kits/arcade-kit';
import { useMyTurnCount } from '@/core/match';
import { describeComfort, POOL_HOW_TO } from '../content/howto';
import { GAME, POOLS, type PoolDoc } from '../data/docs';
import { isPoolDoc, usePoolPresence } from '../data/usePool';
import { HuntGame } from '../logic/hunt';
import { Hero } from '../ui/Hero';
import { JointBests } from './Pools';

function Extras() {
  const me = useMe();
  const partner = usePartner();
  const rivalry = useRivalry(GAME);
  return (
    <Card>
      <p className="mb-2 font-bold">Joint best</p>
      <JointBests />
      {partner && (
        <p className="mt-3 flex items-center justify-between border-t border-line pt-3">
          <span className="font-bold">Hunts</span>
          <span className="nums" data-testid="uh-hunts">{me.name} {rivalry.myWins} · {partner.name} {rivalry.partnerWins}</span>
        </p>
      )}
    </Card>
  );
}

export function Lobby() {
  const nav = useNav();
  const partner = usePartner();
  const { docs } = useCollection<PoolDoc>(POOLS);
  const { inPool } = usePoolPresence();
  const turns = useMyTurnCount(HuntGame);
  const open = docs.filter((d) => isPoolDoc(d.data) && !d.data.done).length;
  return (
    <ArcadeLobby
      gameId={GAME} hero={<Hero />} extras={<Extras />} howTo={POOL_HOW_TO} describeComfort={describeComfort}
      modes={[
        {
          id: 'pool', title: 'Shared Pool', blurb: 'One pool, two otters. Open it together, now or later.', model: 'async-coop',
          badge: inPool && partner ? `${partner.name} is here` : open > 0 ? `${open} open` : undefined, onSelect: () => nav.go('/pools'),
        },
        {
          id: 'hunt', title: 'The Hunt', blurb: 'Take turns. Find an urchin, dip again. First to 15.', model: 'async-turns', needsPartner: false,
          badge: turns > 0 ? 'Your turn' : undefined, onSelect: () => nav.go('/hunt'),
        },
        { id: 'solo', title: 'Solo pool', blurb: 'A quiet pool of your own, three sizes.', model: 'solo', onSelect: () => nav.go('/solo') },
        { id: 'quick', title: 'Quick Dip', blurb: 'A timed 10×10. Send it as a challenge.', model: 'solo', variantId: 'solo10', onSelect: () => nav.go('/run') },
      ]}
    />
  );
}
