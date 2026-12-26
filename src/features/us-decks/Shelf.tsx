// / — something to talk about in two taps (spec section 3.1).
import { useState } from 'react';
import type { ReactElement } from 'react';
import { BookmarkCheck, ChevronRight, Heart, Settings2, Shuffle } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now, usePresence } from '@/core/sdk';
import { Button, Card, IconButton, ListRow, Screen, Section, formatDay } from '@/core/ui';
import { DealNotice, TOPICS, listPacks, packAvailability, useDepthDial } from '@/kits/us-prompt-kit';
import { TalkLaterSheet } from '@/kits/us-seal-kit';
import { COPY, MIXES, fill } from './copy';
import { ClosedTile, DeckTile } from './parts/DeckTile';
import { HouseRules } from './parts/HouseRules';
import { Lantern, LanternScene } from './parts/Lantern';
import { ConsentSheets } from './parts/sheets';
import type { Opened } from './parts/sheets';
import { clampCursor, deepEndOpen, logOf, newestLive, summaryLine, totals, totalsLine } from './session';
import type { SessionDoc } from './session';
import { sections } from './shelf';
import type { Tile } from './shelf';
import { plannedCount, useHearts, useProgress, useSessions } from './store';
import { useCards } from './useCards';
import { useCouple } from './useCouple';

const LOG_ROWS = 5;

export function Shelf(): ReactElement {
  const nav = useNav();
  const { me, partner } = useCouple();
  const { sessions, loading } = useSessions();
  const presence = usePresence();
  const progress = useProgress();
  const { effective } = useDepthDial();
  const [opened, setOpened] = useState<Opened>(null);
  const [later, setLater] = useState(false);
  const { ready, missing } = useCards('deck');

  const { open, closed } = sections(listPacks('deck'), packAvailability, ready);
  const live = newestLive(sessions, now());

  const closedReason = ({ pack, state }: Tile): string => (state === 'topic'
    ? fill(COPY.closedTopic, { topic: pack.needs ? TOPICS[pack.needs].label : pack.title })
    : state === 'depth' ? COPY.closedDepth : COPY.closedLow);
  const openClosed = ({ pack, state, playable }: Tile): (() => void) | undefined => {
    if (state === 'topic') return () => setOpened('topics');
    if (state === 'depth') return () => setOpened('depth');
    return playable > 0 ? () => nav.go(`/one/${pack.id}`) : undefined;
  };

  return (
    <Screen title="Lantern Decks" actions={(
      <>
        <IconButton label="Saved to talk about" icon={BookmarkCheck} onClick={() => setLater(true)} />
        <IconButton label="Hearted cards" icon={Heart} onClick={() => nav.go('/hearts')} />
        <IconButton label="Lantern settings" icon={Settings2} onClick={() => nav.go('/settings')} />
      </>
    )}>
      <div className="flex flex-col gap-5">
        {live && <StillGlowing s={live} />}
        <div className="flex flex-col items-center gap-3 text-center">
          <LanternScene me={me} partner={partner} />
          <h2 className="font-display text-3xl leading-tight text-ink text-balance">{COPY.hero}</h2>
          <Button size="lg" block icon={Shuffle} className="max-w-sm" onClick={() => nav.go('/new/surprise')}>{MIXES.surprise.title}</Button>
          <Button variant="ghost" onClick={() => nav.go('/one')}>Just one card</Button>
        </div>
        {missing && <DealNotice deal={{ status: 'loading', offline: true }} />}
      </div>

      {open.length > 0 && (
        <Section title="Open tonight">
          <div className="grid grid-cols-2 gap-3">
            {open.map(({ pack }) => <DeckTile key={pack.id} pack={pack} talked={ready || progress[pack.id] ? progress[pack.id] ?? 0 : null} onOpen={() => nav.go(`/new/${pack.id}`)} />)}
          </div>
        </Section>
      )}
      <div className="mt-3"><DeepEnd open={deepEndOpen(effective, false)} onOpen={() => nav.go('/new/deep-end')} /></div>

      {closed.length > 0 && (
        <Section title="Closed for now">
          <div className="flex flex-col gap-2">
            {closed.map((tile) => {
              const action = openClosed(tile);
              return <ClosedTile key={tile.pack.id} pack={tile.pack} reason={closedReason(tile)} {...(action ? { onOpen: action } : {})} />;
            })}
          </div>
        </Section>
      )}

      {(!partner || !presence.online) && (
        <Section title={COPY.soloTitle}>
          <Card variant="flat" padded="md">
            <p className="text-base text-ink-2">{COPY.soloBody}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => nav.go('/one')}>Flip cards</Button>
              <Button variant="ghost" onClick={() => nav.go('/settings?to=write')}>Write a card</Button>
            </div>
          </Card>
        </Section>
      )}

      {!loading && <Log sessions={sessions} />}
      <TalkLaterSheet open={later} onClose={() => setLater(false)} />
      <ConsentSheets open={opened} onClose={() => setOpened(null)} />
    </Screen>
  );
}

function StillGlowing({ s }: { s: SessionDoc }): ReactElement {
  const nav = useNav();
  const count = plannedCount(s);
  return (
    <Card padded="md" tone="shell">
      <div className="flex items-center gap-4">
        <Lantern size={40} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink-2">Still glowing</p>
          <p className="font-display text-xl leading-tight text-ink"><span aria-hidden="true">{s.deckEmoji} </span>{s.deckTitle}</p>
          <p className="text-sm text-ink-2">Card {clampCursor(s.at, count) + 1} of {count}</p>
        </div>
      </div>
      <Button block className="mt-3" onClick={() => nav.go(`/session/${s.sid}`)}>Pick it back up</Button>
    </Card>
  );
}

function DeepEnd({ open, onOpen }: { open: boolean; onOpen(): void }): ReactElement {
  const mix = MIXES['deep-end'];
  return (
    <Card onClick={onOpen} padded="md" className="oh-night">
      <span className="flex items-center gap-4 text-left text-ink">
        <span className="text-3xl" aria-hidden="true">{mix.emoji}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-display text-xl leading-tight">{mix.title}</span>
          <span className="text-sm leading-snug text-ink-2">{open ? mix.blurb : COPY.deepClosed}</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" className="flex-none text-ink-2" />
      </span>
    </Card>
  );
}

function Log({ sessions }: { sessions: readonly SessionDoc[] }): ReactElement {
  const nav = useNav();
  const hearts = useHearts();
  const log = logOf(sessions, now());
  if (log.length === 0) return <div className="mt-7"><HouseRules /></div>;
  return (
    <Section title="Lantern log" description={totalsLine(totals(sessions, hearts))}>
      <div className="flex flex-col gap-2">
        {log.slice(0, LOG_ROWS).map((s) => (
          <ListRow key={s.sid} onClick={() => nav.go(`/session/${s.sid}`)} leading={<span className="text-2xl" aria-hidden="true">{s.deckEmoji}</span>}
            title={s.deckTitle} subtitle={`${formatDay(s.startedAt)} · ${summaryLine(s)}`} chevron />
        ))}
      </div>
    </Section>
  );
}
