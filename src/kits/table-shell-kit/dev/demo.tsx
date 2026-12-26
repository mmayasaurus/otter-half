// The shell's bench. Development only; the app never loads it.
//   ?game=pebbles | shells | duo   that bench game through <TableGameScreen>, on the real SDK (needs a signed-in session)
//   ?gallery=1                     every sheet, bar state and small part on one page
import { StrictMode, Suspense, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { useSession } from '@/core/sdk';
import { UiRoot } from '@/core/ui';
import { TableGameScreen, TableShellGallery } from '..';
import { BENCH } from '../bench';

const query = new URLSearchParams(location.search);
const def = BENCH[query.get('game') ?? 'pebbles'] ?? BENCH.pebbles!;

function App(): ReactElement {
  const { status } = useSession();
  if (query.get('gallery')) return <Suspense fallback={null}><TableShellGallery /></Suspense>;
  if (status !== 'ready') return <p className="p-6 text-ink-2">{status === 'loading' ? 'Opening the bench…' : 'Open this page signed in, or add ?gallery=1.'}</p>;
  return <TableGameScreen def={def} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <UiRoot />
  </StrictMode>,
);
