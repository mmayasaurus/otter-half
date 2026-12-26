import { useState } from 'react';
import { go, link } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { notify, useFeatureBadge, useInbox, useNudge } from '@/core/services';
import { Badge, Button, Card, EmptyState, ListRow, PartnerGate, Row, Section, Stack, TimeAgo } from '@/core/ui';
import { FEATURE } from './ids';

const NOTE_KEY = `${FEATURE}:note`;

export function InboxSection() {
  const me = useMe();
  const inbox = useInbox();
  const badge = useFeatureBadge(FEATURE);
  const nudge = useNudge(`${FEATURE}:wave`);
  const [count, setCount] = useState(0);
  const mine = inbox.items.filter((item) => item.feature === FEATURE);

  const leaveNote = async (): Promise<void> => {
    const next = count + 1;
    setCount(next);
    await notify.partner({
      feature: FEATURE,
      title: `Note ${next} from ${me.name}`,
      body: 'A new note takes the place of the last one',
      link: link(FEATURE, '/note'),
      kind: 'gift',
      key: NOTE_KEY,
    });
  };

  return (
    <Section title="Inbox" action={<span data-testid="badge"><Badge count={badge} variant="solid" label={`${badge} unread`} /></span>}>
      <Stack gap={3}>
        <PartnerGate>
          <Row gap={2} wrap>
            <Button size="sm" onClick={() => void leaveNote()}>Leave a note</Button>
            <Button size="sm" variant="secondary" onClick={() => void notify.clear(NOTE_KEY)}>Take the note back</Button>
            <Button size="sm" variant="secondary" disabled={!nudge.can} onClick={() => void nudge.send({ feature: FEATURE, title: `${me.name} waves hello`, link: link(FEATURE, '/wave') })}>
              {nudge.can ? 'Send a wave' : 'Wave sent'}
            </Button>
          </Row>
        </PartnerGate>
        <Card padded={mine.length === 0} data-testid="inbox">
          {mine.length === 0 ? (
            <EmptyState compact icon="🐚" title="All quiet on the raft" />
          ) : (
            mine.map((item) => (
              <ListRow
                key={item.id}
                leading={item.kind === 'nudge' ? '👋' : '💌'}
                title={item.title}
                subtitle={item.body ?? undefined}
                trailing={item.readAt === null ? <Badge tone="accent">New</Badge> : <TimeAgo ts={item.at} />}
                onClick={() => {
                  void inbox.markRead(item.id);
                  if (item.link) go(item.link);
                }}
              />
            ))
          )}
        </Card>
      </Stack>
    </Section>
  );
}
