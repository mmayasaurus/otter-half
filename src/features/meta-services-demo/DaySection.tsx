import { useEffect } from 'react';
import { usePartner } from '@/core/sdk';
import { day, rewards, streaks, useStreak, useToday, useTogetherStreak } from '@/core/services';
import { Button, Card, Section, Stack } from '@/core/ui';
import { FEATURE } from './ids';
import { ritualLine } from './words';

const RITUAL = `${FEATURE}:tide-check`;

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
          <p data-testid="ritual" className="text-ink-2">{ritualLine(both.mine, both.theirs, partner?.name ?? 'Your partner')}</p>
          <Button size="sm" disabled={mine.doneToday} onClick={() => void streaks.mark(RITUAL)}>
            {mine.doneToday ? 'Tide checked' : 'Check the tide'}
          </Button>
        </Stack>
      </Card>
    </Section>
  );
}
