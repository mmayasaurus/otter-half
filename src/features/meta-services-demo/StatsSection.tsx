import { usePartner } from '@/core/sdk';
import { stats, useRecentlyPlayed, useStats } from '@/core/services';
import type { PlayResult } from '@/core/services';
import { Button, Card, Row, Section, Stack } from '@/core/ui';
import { FEATURE } from './ids';

const SCORE: Record<PlayResult, number> = { win: 21, draw: 15, loss: 9, done: 12 };

export function StatsSection() {
  const partner = usePartner();
  const { me, partner: theirs, h2h } = useStats(FEATURE);
  const recent = useRecentlyPlayed(3);
  const record = (result: PlayResult): void => {
    void stats.record(FEATURE, { result, score: SCORE[result], vs: 'partner', mode: 'pebble toss' });
  };
  return (
    <Section title="Stats" description="Each phone writes down its own side of a game">
      <Card>
        <Stack gap={3}>
          <p className="font-display text-xl" data-testid="h2h">
            You {h2h.me} – {h2h.partner} {partner?.name ?? 'your partner'}{h2h.draws > 0 ? `, ${h2h.draws} drawn` : ''}
          </p>
          <p className="text-ink-2" data-testid="plays">
            {me.plays} played by you, {theirs.plays} by {partner?.name ?? 'your partner'}. Best score {me.bestScore ?? 'still to come'}.
          </p>
          <Row gap={2} wrap>
            <Button size="sm" onClick={() => record('win')}>I won</Button>
            <Button size="sm" variant="secondary" onClick={() => record('loss')}>They won</Button>
            <Button size="sm" variant="secondary" onClick={() => record('draw')}>We drew</Button>
          </Row>
          {recent.length > 0 && <p className="text-ink-3 text-sm" data-testid="recent">Played lately: {recent.map((r) => r.feature).join(', ')}</p>}
        </Stack>
      </Card>
    </Section>
  );
}
