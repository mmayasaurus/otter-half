// What we can read of each other right now, and the way back for each of mine (spec 3.9).
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, EmptyState, ListRow, Screen, Stack, TabPanel, Tabs, formatDay, toast } from '@/core/ui';
import { headlineOf } from '../logic/pages';
import { shelfOfPrompt } from '../logic/pick';
import { monthOf } from '../logic/weeks';
import { saveQuietly, takeSetBack, takeShownBack, useSeenLeftAt, useSets, useShown } from '../store';
import type { Who } from '../store';
import type { ShownRow } from '../types';
import { SORRY } from '../ui/ReplyTray';
import { PageMark } from '../ui/ShelfGlyph';
import { weekRange } from '../ui/words';

const sorry = (): void => void toast(SORRY, { tone: 'warn' });
const Mark = ({ page }: { page: ShownRow }): ReactNode => <PageMark kind={page.kind} shelf={shelfOfPrompt(page.promptId)} size={40} />;

function Mine({ children, title, subtitle, onOpen, onBack }: { children: ReactNode; title: string; subtitle: string; onOpen(): void; onBack(): void }): ReactNode {
  return (
    <Card padded={false}>
      <ListRow leading={children} title={title} subtitle={subtitle} chevron onClick={onOpen} />
      <div className="px-2 pb-1.5"><Button variant="ghost" size="sm" aria-label={`Take it back: ${title}`} onClick={onBack}>Take it back</Button></div>
    </Card>
  );
}

export default function Left({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const { shown, loading } = useShown();
  const { mine } = useSets();
  const [seenAt, setSeenAt] = useSeenLeftAt();
  const tab = nav.query.get('tab') === 'mine' ? 'mine' : 'theirs';
  const name = who.partner?.name ?? 'your partner';
  const theirs = shown.filter((s) => s.by !== who.me.id);
  const pages = shown.filter((s) => s.by === who.me.id);
  const sets = mine.filter((m) => m.open);
  const newest = theirs[0]?.shownAt ?? 0;
  useEffect(() => {
    if (tab === 'theirs' && newest > seenAt) saveQuietly(setSeenAt(newest));
  }, [tab, newest, seenAt, setSeenAt]);
  const rowTitle = (s: ShownRow): string => headlineOf(s) || 'A page';
  return (
    <Screen title="Shown pages" headerExtra={<Tabs fit label="Shown pages" idPrefix="left" value={tab} onChange={(t) => nav.go(t === 'mine' ? '/left?tab=mine' : '/left', { replace: true })} tabs={[{ value: 'theirs', label: `From ${name}` }, { value: 'mine', label: 'From me' }]} />}>
      <TabPanel idPrefix="left" value={tab}>
        {tab === 'theirs' ? (theirs.length
          ? <Card padded={false}>{theirs.map((s) => <ListRow key={s.id} leading={<Mark page={s} />} title={rowTitle(s)} subtitle={formatDay(s.day, now())} chevron onClick={() => nav.go(`/page/${s.id}`)} />)}</Card>
          : !loading && <EmptyState icon="🌾" title="Nothing here right now." />)
          : pages.length + sets.length ? (
            <Stack gap={3}>
              <p className="text-ink-2">This is everything {name} can read here.</p>
              {pages.map((s) => <Mine key={s.id} title={rowTitle(s)} subtitle={formatDay(s.day, now())} onOpen={() => nav.go(`/page/${s.id}?m=${monthOf(s.day)}`)} onBack={() => takeShownBack(s).catch(sorry)}><Mark page={s} /></Mine>)}
              {sets.map((s) => <Mine key={s.id} title="Three Good Tides" subtitle={weekRange(s.round)} onOpen={() => nav.go(`/tides/${s.round}`)} onBack={() => takeSetBack(who, s).catch(sorry)}><PageMark kind="one" size={40} /></Mine>)}
            </Stack>
          ) : <EmptyState icon="🌾" title="Nothing shown right now." />}
      </TabPanel>
    </Screen>
  );
}
