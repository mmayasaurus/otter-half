// The Locker's one home card (spec 4.7): notice has been given, and either partner can call it off right here.
import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { go } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { Button, Card } from '@/core/ui';
import type { HomeCard } from '../types';
import { KeepButton } from '../data/PuttingAway';
import { useRaftLife } from '../data/life';
import { longDate } from '../platform/time';
import { str } from '../strings';

function AwayCard({ purgeAt }: { purgeAt: number }): ReactElement {
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Card variant="flat">
      <p className="font-bold">{str('left.calm.title', { date: longDate(purgeAt) })}</p>
      <p className="mb-3 text-ink-2">{str('left.calm.body')}</p>
      <div className="grid gap-2">
        <KeepButton onProblem={setProblem} />
        <Button block variant="secondary" onClick={() => go('/settings/data')}>{str('left.calm.save')}</Button>
      </div>
      {problem && <p role="alert" className="mt-2 text-sm">{problem}</p>}
    </Card>
  );
}

export function useLockerHomeCard(): HomeCard | null {
  const life = useRaftLife();
  const paired = usePartner() !== null;
  const purgeAt = paired && life.state === 'winding-down' ? life.purgeAt : null;
  return useMemo(
    () => (purgeAt === null ? null : { id: 'locker.away', priority: 90, dismissible: false, render: () => <AwayCard purgeAt={purgeAt} /> }),
    [purgeAt],
  );
}

/** The same card for the shell's 'home.cards' slot. */
export default function LockerHomeCard(): ReactElement | null {
  return useLockerHomeCard()?.render() ?? null;
}
