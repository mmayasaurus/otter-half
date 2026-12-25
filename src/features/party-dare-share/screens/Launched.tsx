import { useEffect, useState } from 'react';
import { useNav } from '@/core/nav';
import { useConnection, usePartner } from '@/core/sdk';
import { Button, EmptyState, PartnerGate, Screen } from '@/core/ui';
import { leaveTo, type PartyLaunch } from '@/kits/party-play-kit';
import { openLaunch } from '../launch';

export function Launched({ launch }: { launch: PartyLaunch }) {
  const nav = useNav();
  const partner = usePartner();
  const { online } = useConnection();
  const [trouble, setTrouble] = useState<'offline' | 'error' | null>(null);
  const [turn, setTurn] = useState(0);
  const paired = partner !== null;
  useEffect(() => {
    if (!paired) return;
    let here = true;
    setTrouble(null);
    void openLaunch(launch).then((res) => {
      if (!here) return;
      if ('id' in res) nav.go(`/m/${res.id}`, { replace: true });
      else setTrouble('offline' in res ? 'offline' : 'error');
    });
    return () => { here = false; };
  }, [launch, nav, paired, online, turn]);
  return (
    <Screen title="Dare or Share" back={() => leaveTo(launch.returnTo)}>
      <PartnerGate>
        {trouble ? (
          <EmptyState icon="⛵" title={trouble === 'offline' ? 'Dare or Share needs a connection to start.' : 'Something went sideways.'}
            body={trouble === 'offline' ? 'It will try again as soon as you are back online.' : 'Give it another go.'}
            action={(
              <div className="flex flex-wrap justify-center gap-2">
                {trouble === 'error' ? <Button onClick={() => setTurn((n) => n + 1)}>Try again</Button> : null}
                <Button variant="secondary" onClick={() => leaveTo(launch.returnTo)}>Back to Moonpath</Button>
              </div>
            )} />
        ) : <EmptyState icon="🎲" title="Dealing you in…" />}
      </PartnerGate>
    </Screen>
  );
}
