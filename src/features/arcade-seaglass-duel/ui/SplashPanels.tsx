// Turns move logs into the splash replays: my own after a dip, both once a challenge is open (spec 3.6 to 3.8 and 4.8).
import { useMemo, useState } from 'react';
import { Waves } from 'lucide-react';
import { useMe, usePartner } from '@/core/sdk';
import { Button, Card } from '@/core/ui';
import type { ChallengeView } from '@/kits/arcade-kit';
import { tide } from '../content';
import { useTides } from '../data';
import { logId, verifyLog, type LocalRun, type Splash } from '../rules/tideLog';
import { CascadeReplay } from './CascadeReplay';

const mineCaption = (splash: Splash | null): string => (splash ? tide.mySplash(splash.index, splash.tally) : tide.noSplash(null));

/** After a dip that opened nothing: my own biggest splash, to watch if I like. */
export function MySplash({ run }: { run: LocalRun }) {
  const splash = useMemo(() => verifyLog(run, run), [run]);
  const [open, setOpen] = useState(false);
  if (!splash) return null;
  return (
    <Card className="flex flex-col items-center gap-3 text-center" data-testid="tot-my-splash">
      {open ? <CascadeReplay mine={{ splash, caption: mineCaption(splash) }} partnerName="" autoPlay /> : (
        <>
          <p>{mineCaption(splash)}</p>
          <Button size="sm" variant="secondary" icon={Waves} onClick={() => setOpen(true)}>{tide.watch}</Button>
        </>
      )}
    </Card>
  );
}

/** Both biggest splashes of an opened challenge. Render it only when `view.status` is 'revealed': it reads the partner's log. */
export function BothSplashes({ view, autoPlay }: { view: ChallengeView; autoPlay: boolean }) {
  const me = useMe();
  const partner = usePartner();
  const docs = useTides();
  const name = partner?.name ?? 'Your partner';
  const partnerId = partner?.id;
  const logs = useMemo(() => {
    const of = (memberId: string | undefined): LocalRun | undefined => docs.find((doc) => memberId && doc.id === logId(view.id, memberId))?.data;
    return {
      mine: view.mine ? verifyLog(of(me.id), { seed: view.seed, score: view.mine.score }) : null,
      theirs: view.theirs ? verifyLog(of(partnerId), { seed: view.seed, score: view.theirs.score }) : null,
    };
  }, [docs, view.id, view.seed, view.mine, view.theirs, me.id, partnerId]);
  return (
    <Card className="flex flex-col gap-3" data-testid="tot-both-splashes">
      <h2 className="text-center font-display text-lg font-semibold">{tide.panel}</h2>
      <CascadeReplay
        autoPlay={autoPlay} partnerName={name}
        mine={{ splash: logs.mine, caption: mineCaption(logs.mine) }}
        theirs={{ splash: logs.theirs, caption: logs.theirs ? tide.theirSplash(name, logs.theirs.index, logs.theirs.tally) : tide.noSplash(name) }}
      />
    </Card>
  );
}
