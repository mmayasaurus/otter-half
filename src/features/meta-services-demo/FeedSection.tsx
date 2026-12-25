import { activity, useActivity } from '@/core/services';
import { Button, Card, EmptyState, ListRow, Row, Section, Stack, TimeAgo } from '@/core/ui';
import { FEATURE } from './ids';

export function FeedSection() {
  const feed = useActivity(4);
  return (
    <Section title="Feed">
      <Stack gap={3}>
        <Row gap={2} wrap>
          <Button size="sm" onClick={() => void activity.post({ feature: FEATURE, text: 'built a sandcastle', icon: '🏰' })}>Post my moment</Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void activity.post({ feature: FEATURE, text: 'watched the sunset', icon: '🌅', together: true, key: `${FEATURE}:sunset` })}
          >
            Post our moment
          </Button>
        </Row>
        <Card padded={feed.length === 0} data-testid="feed">
          {feed.length === 0 ? (
            <EmptyState compact icon="🌊" title="Your story starts here" />
          ) : (
            feed.map((entry) => <ListRow key={entry.id} leading={entry.icon ?? '🧰'} title={entry.line.text} trailing={<TimeAgo ts={entry.at} />} />)
          )}
        </Card>
        {feed.hasMore && <Button size="sm" variant="ghost" onClick={feed.loadMore}>Earlier</Button>}
      </Stack>
    </Section>
  );
}
