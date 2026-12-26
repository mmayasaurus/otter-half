// The Driftwood Table: frame, tabs, addresses, and what is said out loud. The four tabs only draw what `useHub` holds.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Settings2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { usePresence } from '@/core/sdk';
import { IconButton, Screen, TabPanel, Tabs } from '@/core/ui';
import { COPY, fill } from './content/copy';
import { forgetQuiet } from './data/picks';
import { HubContext, useHubData } from './data/useHub';
import type { Hub } from './data/useHub';
import { bucketMatches } from './logic/matches';
import { staleAnswers } from './logic/quiet';
import { TAB_PATH, aliasPath, placeOf } from './logic/route';
import type { Tab } from './logic/route';
import { GameRecordSheet } from './screens/GameRecordSheet';
import { Matches } from './screens/Matches';
import { Passport } from './screens/Passport';
import { Records } from './screens/Records';
import { SettingsSheet } from './screens/SettingsSheet';
import { Shelf } from './screens/Shelf';
import { StampSheet } from './screens/StampSheet';

/** Tells screen readers about a match that turns up in "Your move" while the hub is open. */
function useArrivals(hub: Hub, mine: readonly { matchId: string; game: string }[], say: (text: string) => void): void {
  const known = useRef<Set<string> | null>(null);
  const { reads, titleOf } = hub;
  useEffect(() => {
    if (reads !== 'ready') return;
    const before = known.current;
    known.current = new Set(mine.map((r) => r.matchId));
    const fresh = before && mine.find((r) => !before.has(r.matchId));
    if (fresh) say(`Your move in ${titleOf(fresh.game)}`);
  }, [mine, reads, titleOf, say]);
}

/** Forgets my answers about matches that are over: once per visit, a few at a time. */
function useTidy(hub: Hub): void {
  const done = useRef(false);
  const { reads, online, picksLoading, mine, rows, me } = hub;
  useEffect(() => {
    if (done.current || reads !== 'ready' || !online || picksLoading) return;
    done.current = true;
    const stale = staleAnswers(mine.quiet, rows);
    if (stale.length > 0) forgetQuiet(me.id, stale).catch((err: unknown) => console.error('[table-nook] could not tidy up', err));
  }, [reads, online, picksLoading, mine, rows, me]);
}

export default function App() {
  const [visit] = useState<Hub['visit']>(() => ({ settled: false, shelfOpen: false }));
  const hub = useHubData(visit);
  const nav = useNav();
  const presence = usePresence();
  const [settings, setSettings] = useState(false);
  const [said, setSaid] = useState('');
  const body = useRef<HTMLDivElement>(null);
  const say = useCallback((text: string) => setSaid(text), []);

  const buckets = useMemo(() => bucketMatches(hub.rows, hub.me.id), [hub.rows, hub.me.id]);
  useArrivals(hub, buckets.mine, say);
  useTidy(hub);

  const alias = aliasPath(nav.query.get('tab'));
  const place = placeOf(nav.path, (id) => hub.shelfLoading || hub.installed.has(id));
  const { go } = nav;
  const wrong = alias ?? (place ? null : '/');
  useEffect(() => {
    if (wrong !== null) go(wrong, { replace: true });
  }, [wrong, go]);

  const tab: Tab = place?.tab ?? 'shelf';
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [tab]);

  const together = hub.partner !== null && presence.online && presence.at !== null && presence.at.startsWith('/f/table-');
  const waiting = buckets.mine.length;

  return (
    <HubContext.Provider value={hub}>
      <Screen
        title="The Driftwood Table"
        subtitle={together && tab !== 'shelf' ? fill(COPY.together, { name: hub.partner!.name }) : undefined}
        actions={<IconButton label="Table settings" icon={Settings2} onClick={() => setSettings(true)} />}
        bodyRef={body}
        headerExtra={
          <Tabs<Tab>
            label="The Driftwood Table"
            idPrefix="table-nook"
            value={tab}
            onChange={(next) => nav.go(TAB_PATH[next], { replace: true })}
            tabs={[
              { value: 'shelf', label: 'Shelf' },
              { value: 'matches', label: 'Matches', badge: waiting },
              { value: 'records', label: 'Records' },
              { value: 'passport', label: 'Passport' },
            ]}
          />
        }
      >
        {!hub.online && <p className="mb-3 rounded-control bg-warn-soft px-3 py-2 text-center text-sm" data-testid="offline-line">{COPY.offlineLine}</p>}
        <TabPanel idPrefix="table-nook" value={tab}>
          {tab === 'shelf' && <Shelf mine={buckets.mine} together={together} say={say} />}
          {tab === 'matches' && <Matches buckets={buckets} />}
          {tab === 'records' && <Records />}
          {tab === 'passport' && <Passport />}
        </TabPanel>
        <p className="sr-only" aria-live="polite" data-testid="said">{said}</p>
      </Screen>
      {place?.game && hub.installed.has(place.game) && tab === 'records' && hub.pair && <GameRecordSheet game={place.game} onClose={nav.back} />}
      {place?.game && hub.installed.has(place.game) && tab === 'passport' && hub.pair && <StampSheet game={place.game} onClose={nav.back} />}
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </HubContext.Provider>
  );
}
