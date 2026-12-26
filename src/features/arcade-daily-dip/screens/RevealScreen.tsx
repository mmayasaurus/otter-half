import { useEffect, useState } from 'react';
import { usePartner } from '@/core/sdk';
import { Button, OtterAvatar, Screen, Skeleton } from '@/core/ui';
import { useMe } from '@/core/sdk';
import { Clam } from '../art/Clam';
import { useDip, useOpenGame } from '../hooks/useDip';
import { useWays } from '../hooks/useWays';
import { ceremonyKind } from '../logic/ceremony';
import { isDayKey } from '../logic/dayMath';
import { weekday } from '../logic/dayWords';
import { canDip } from '../logic/dipState';
import { CeremonyScreen } from '../sections/Ceremony';

/** A notification can be tapped before the documents it is about have arrived. */
const GRACE_MS = 1500;

export function RevealScreen({ raftDay }: { raftDay: string }) {
  const valid = isDayKey(raftDay);
  const dip = useDip(raftDay);
  const me = useMe();
  const partner = usePartner();
  const { from, leave } = useWays();
  const open = useOpenGame();
  const [patient, setPatient] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setPatient(false), GRACE_MS);
    return () => clearTimeout(timer);
  }, []);

  const { state, view } = dip;
  if (state && ceremonyKind(state)) return <CeremonyScreen key={raftDay} dip={dip} />;

  const title = valid ? `${weekday(raftDay)}’s dip` : 'A dip';
  if (valid && patient && (!state || state === 'closed')) {
    return (
      <Screen title={title} tone="play">
        <div className="flex flex-col gap-4" aria-busy="true">
          <Skeleton variant="card" height={220} /><Skeleton variant="text" lines={2} />
        </div>
      </Screen>
    );
  }

  // A pool that has not opened, or has closed, keeps its name to itself.
  const named = view !== undefined && state !== undefined && state !== 'closed' && state !== 'not-yet';
  const canPlay = state !== undefined && canDip(state) && view !== undefined;
  const text = state === 'sealed'
    ? (partner ? `Still sealed. It opens when ${partner.name} dips, or when today ends.` : 'Still sealed. It opens when today ends.')
    : canPlay ? 'You haven’t dipped this one yet.' : 'This pool isn’t open for you right now.';
  return (
    <Screen
      title={title} tone="play" subtitle={named ? [dip.gameTitle, dip.variant?.title].filter(Boolean).join(' · ') : undefined}
      footer={canPlay ? <Button block size="lg" onClick={() => open.dip(view)}>Dip in</Button>
        : <Button block onClick={leave}>{from === 'shore' ? 'Back to the shoreline' : 'Back to the Dip'}</Button>}
    >
      <div className="flex min-h-full flex-col items-center justify-center gap-6 py-6 text-center" data-testid="reveal-shut" data-state={state ?? 'closed'}>
        <div className="flex items-end justify-center gap-4">
          <span className="flex flex-col items-center"><OtterAvatar look={me.otter} size={56} mood="calm" /><Clam color={me.color} look={state === 'sealed' ? 'closed' : 'empty'} size={92} /></span>
          {partner && <span className="flex flex-col items-center"><OtterAvatar look={partner.otter} size={56} mood="sleepy" /><Clam color={partner.color} look={state === 'sealed' || state === 'open-partner-in' ? 'closed' : 'empty'} size={92} /></span>}
        </div>
        <p className="max-w-[30ch] text-lg text-ink">{text}</p>
      </div>
    </Screen>
  );
}
