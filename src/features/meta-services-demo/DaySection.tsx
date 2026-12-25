import { useEffect } from 'react';
import { usePartner } from '@/core/sdk';
import { day, rewards, streaks, useStreak, useToday, useTogetherStreak } from '@/core/services';
import { Button, Card, Section, Stack } from '@/core/ui';
import { FEATURE } from './ids';

const RITUAL = `${FEATURE}:tide-check`;

function status(mine: boolean, theirs: boolean, name: string): string {
  if (mine && theirs) return 'You have both looked at the tide today';
  if (mine) return `You looked. ${name} can look any time today`;
  if (theirs) return `${name} has already looked today`;
  return 'Nobody has looked at the tide yet today';
}

export function DaySection() {
  const today = useToday();
  const partner = usePartner();
  const mine = useStreak(RITUAL);
  const both = useTogetherStreak(RITUAL);

  // Both phones notice "both done" at about the same moment and both ask; the key pays the Pearl once.
  useEffect(() => {
    if (both.doneToday && both.last) {
      void rewards.grant({ feature: FEATURE, reason: 'Watched the tide together', pearls: 1, key: `${RITUAL}:${both.last}` });
    }
  }, [both.doneToday, both.last]);

  return (
    <Section title="Days" description={`Today is ${today}, week ${day.weekKey(today).slice(6)}`}>
      <Card>
        <Stack gap={3}>
          <p data-testid="streak" className="font-display text-xl">
            {mine.count} {mine.count === 1 ? 'day' : 'days'} for you, {both.count} together
          </p>
          <p data-testid="ritual" className="text-ink-2">{status(both.mine, both.theirs, partner?.name ?? 'Your partner')}</p>
          <Button size="sm" disabled={mine.doneToday} onClick={() => void streaks.mark(RITUAL)}>
            {mine.doneToday ? 'Tide checked' : 'Check the tide'}
          </Button>
        </Stack>
      </Card>
    </Section>
  );
}
