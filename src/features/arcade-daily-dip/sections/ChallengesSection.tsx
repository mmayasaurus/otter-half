import { usePartner } from '@/core/sdk';
import { Badge, Section } from '@/core/ui';
import { OpenChallengesList, useOpenChallenges } from '@/kits/arcade-kit';
import { QuietNote } from './common';

export function ChallengesSection() {
  const partner = usePartner();
  const count = useOpenChallenges().length;
  return (
    <Section title="Open challenges" action={<Badge count={count} label={`${count} open`} />} data-testid="dip-challenges">
      {!partner ? <QuietNote>Challenges unlock when your partner joins the Raft.</QuietNote>
        : count > 0 ? <OpenChallengesList />
          : <QuietNote>No open challenges. Any game’s results screen can send one.</QuietNote>}
    </Section>
  );
}
