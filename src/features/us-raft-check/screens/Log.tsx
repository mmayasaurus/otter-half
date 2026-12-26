// The Raft log (spec 3.8): a pure view over the checks, so taking words out really takes them out.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, ListRow, Screen, Skeleton, Stack, formatDate } from '@/core/ui';
import { CARE_CURRENTS } from '@/kits/us-common-kit';
import { LOG_LINE } from '../content';
import { logEntries } from '../logic/state';
import type { LogEntry, Voice } from '../logic/state';
import { cut } from '../logic/text';
import { checkPath } from '../model';
import { useRaft } from '../raft';
import { RangeLine } from '../ui/bits';

const PAGE = 20;

export function Log(): ReactElement {
  const nav = useNav();
  const { checks, pairs, me, partner, now, loaded } = useRaft();
  const [shown, setShown] = useState(PAGE);
  const entries = logEntries(checks, pairs, me.id, partner?.id, now);
  return (
    <Screen title="Raft log" subtitle={entries.length === 1 ? 'One Raft Check' : entries.length > 0 ? `${entries.length} Raft Checks` : undefined}>
      <Stack gap={4}>
        <RangeLine />
        {!loaded ? <Skeleton className="h-40 w-full" /> : entries.length === 0
          ? <EmptyState icon="🛶" title="Nothing in the log yet." body="It fills by itself after your first check." action={<Button onClick={() => nav.go('/')}>Back to the raft</Button>} />
          : <Card padded={false}><ul>{entries.slice(0, shown).map((e) => <li key={e.id}><Row entry={e} now={now} onOpen={() => nav.go(checkPath(e.id))} /></li>)}</ul></Card>}
        {entries.length > shown && <Button variant="secondary" block onClick={() => setShown(shown + PAGE)}>Show more</Button>}
        {entries.length > 0 && <p className="text-center text-sm text-balance text-ink-2">{LOG_LINE}</p>}
      </Stack>
    </Screen>
  );
}

function Row({ entry, now, onOpen }: { entry: LogEntry; now: number; onOpen(): void }): ReactElement {
  const { me, partnerName } = useRaft();
  if ('unreadable' in entry) return <ListRow leading="🛶" clamp={false} title="Update the app on this phone to read this one." />;
  const how = entry.half ? (entry.half === me.id ? 'Your half' : `${partnerName}'s half`) : entry.mode === 'room' ? 'Side by side' : 'In our own time';
  const line = say(entry.preview);
  return <ListRow leading={entry.mode === 'room' ? '🛶' : '🐚'} title={`${formatDate(entry.at, now)} · ${how}`} {...(line ? { subtitle: line } : {})} onClick={onOpen} />;
}
const say = (v: Voice | null): string => cut(v?.text ?? v?.ask?.line ?? v?.ask?.currents.map((c) => CARE_CURRENTS[c]?.label).filter(Boolean).join(' and ') ?? '', 90);
