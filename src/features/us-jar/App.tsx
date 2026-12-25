// Sea-Glass Jar: one read of the shared documents, then one screen per path (spec 3).
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useSearch } from 'wouter';
import { useNav } from '@/core/nav';
import { useCollection, useConnection } from '@/core/sdk';
import { useThanks, useUs, WaveLanding } from '@/kits/us-common-kit';
import './jar.css';
import { Composer } from './Composer';
import { JarContext, KEPT, OPENINGS, useAfter, usePartnerPour, type JarState, type KeptDoc } from './context';
import { Home } from './Home';
import { currentPourDay, isPourDay } from './jarDays';
import { Mosaic } from './Mosaic';
import type { OpeningDoc } from './pour';
import { Pour } from './Pour';

export default function App(): ReactElement {
  const us = useUs();
  const all = useThanks();
  const openingDocs = useCollection<OpeningDoc>(OPENINGS);
  const keptDocs = useCollection<KeptDoc>(KEPT);
  const partnerPour = usePartnerPour(us.today);
  const [dropped, setDropped] = useState<string | null>(null);

  const openings = useMemo(() => new Map(openingDocs.docs.filter((d) => d.data).map((d) => [d.id, d.data])), [openingDocs.docs]);
  const kept = useMemo(() => new Set(keptDocs.docs.filter((d) => d.data).map((d) => d.id)), [keptDocs.docs]);
  const ready = !openingDocs.loading && !keptDocs.loading;
  const { online, syncing } = useConnection();
  const waited = useAfter(1200);
  // The kit's hook has no "still loading" of its own: glass in hand is enough, otherwise give the network a moment.
  const longWait = useAfter(6000);
  const settled = ready && (all.length > 0 || longWait || (waited && online && !syncing));
  const jar = useMemo<JarState>(
    () => ({ ...us, all, openings, kept, ready, settled, partnerPour, dropped, setDropped }),
    [us, all, openings, kept, ready, settled, partnerPour, dropped],
  );
  return (
    <JarContext value={jar}>
      <Route jar={jar} />
      <WaveLanding />
    </JarContext>
  );
}

function Route({ jar }: { jar: JarState }): ReactElement {
  const nav = useNav();
  const search = useSearch();
  const pour = nav.match('/pour/:day');
  const note = nav.match('/note/:id');
  if (nav.path === '/') return <Home />;
  if (nav.match('/new')) return <Composer hold={new URLSearchParams(search).get('hold') === '1'} />;
  if (nav.match('/mosaic') || note) return <Mosaic noteId={note?.id} />;
  if (pour) {
    if (pour.day === 'today') return jar.settled ? <Redirect to={`/pour/${currentPourDay(jar.today, jar.profile.jarDay, jar.all) ?? jar.today}`} /> : <Home />;
    if (isPourDay(pour.day, jar.today)) return <Pour key={pour.day} pourDay={pour.day} />;
  }
  return <Redirect to={nav.match('/pane/:k') ? '/mosaic' : '/'} />;
}

function Redirect({ to }: { to: string }): ReactElement {
  const nav = useNav();
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return <></>;
}
