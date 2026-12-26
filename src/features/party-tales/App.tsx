// Driftwood Tales: routes. Every screen can be restored from its address.
import { Suspense, lazy, useEffect } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { PartyProviders } from '@/kits/party-play-kit';
import { StageLabelsProvider } from '@/kits/party-stage-kit';
import { MODULE_ID } from './config';
import { Book } from './screens/Book';
import { EndingPage, Endings } from './screens/Endings';
import { Go } from './screens/Go';
import { Lobby } from './screens/Lobby';
import { ReadSolo } from './screens/ReadSolo';
import { ReadTogether } from './screens/ReadTogether';
import { TalePage } from './screens/TalePage';
import { LABELS } from './strings';

const Dev = import.meta.env.DEV ? lazy(() => import('./dev')) : null;

function Routes(): JSX.Element {
  const nav = useNav();
  const tale = nav.match('/tale/:id')?.id;
  const session = nav.match('/s/:id')?.id;
  const solo = nav.match('/solo/:id')?.id;
  const ending = nav.match('/ending/:key')?.key;
  const book = nav.match('/book/:id')?.id;
  const endings = nav.match('/endings') !== null;
  const go = nav.match('/go/:blob') !== null;
  const dev = Dev !== null && nav.match('/dev/:what') !== null;
  const lost = !dev && !tale && !session && !solo && !ending && !book && !endings && !go && !nav.match('/');
  useEffect(() => { if (lost) nav.go('/', { replace: true }); }, [lost, nav]);

  if (tale) return <TalePage key={tale} id={tale} />;
  if (session) return <ReadTogether key={session} id={session} />;
  if (solo) return <ReadSolo key={solo} id={solo} />;
  if (ending) return <EndingPage key={ending} endingKey={ending} />;
  if (book) return <Book key={book} id={book} />;
  if (endings) return <Endings />;
  if (go) return <Go />;
  if (Dev && dev) return <Suspense fallback={null}><Dev /></Suspense>;
  return <Lobby />;
}

export default function App(): JSX.Element {
  return (
    <PartyProviders moduleId={MODULE_ID}>
      <StageLabelsProvider value={LABELS}><Routes /></StageLabelsProvider>
    </PartyProviders>
  );
}
