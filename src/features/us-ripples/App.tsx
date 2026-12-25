// Ripples & Skies: route switch (spec section 3). Sheets are the Pond with something slid over it.
import { useEffect, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { useUs } from '@/kits/us-common-kit';
import { RaftProvider } from './hooks';
import { Pond, type PondSheet } from './Pond';
import { RippleDetail } from './RippleDetail';
import { Shelf } from './Shelf';
import { Squeeze } from './Squeeze';
import { WinDetail } from './WinDetail';
import { WinNew } from './WinNew';

/** Other ways in, and the "folders" a cold back button can land on, each with the screen they mean. */
const ALIASES: Record<string, string> = {
  '/sky/mine': '/sky', '/squeeze/now': '/squeeze', '/print': '/squeeze', '/squeeze-day': '/squeeze', '/squeeze-milestone': '/squeeze',
  '/win': '/wins', '/ripple': '/', '/custom': '/',
};

function sheetFor(nav: ReturnType<typeof useNav>): PondSheet | undefined {
  if (nav.path === '/') return null;
  if (nav.match('/look')) return { name: 'look' };
  if (nav.match('/sky')) return { name: 'sky' };
  if (nav.match('/settings')) return { name: 'settings' };
  const slot = nav.match('/custom/:slot')?.slot;
  if (slot === '1' || slot === '2') return { name: 'custom', slot: slot === '1' ? 1 : 2 };
  return undefined;
}

function Routes(): ReactElement | null {
  const nav = useNav();
  const path = nav.path.replace(/\/+$/, '') || '/';
  const sheet = sheetFor(nav);
  const ripple = nav.match('/ripple/:id');
  const print = nav.match('/print/:id');
  const win = nav.match('/win/:id');
  const squeeze = nav.match('/squeeze') || nav.match('/squeeze-day/:id') || nav.match('/squeeze-milestone/:id');
  const known = sheet !== undefined || ripple || print || win || squeeze || nav.match('/wins');
  const elsewhere = ALIASES[path] ?? (known ? null : '/');
  const { go } = nav;
  useEffect(() => {
    if (elsewhere) go(elsewhere, { replace: true });
  }, [elsewhere, go]);

  if (elsewhere) return null;
  if (nav.match('/win/new')) return <WinNew />;
  if (win) return <WinDetail id={win.id} />;
  if (nav.match('/wins')) return <Shelf />;
  if (ripple) return <RippleDetail id={ripple.id} />;
  if (print) return <Squeeze printId={print.id} />;
  if (squeeze) return <Squeeze />;
  return <Pond sheet={sheet ?? null} />;
}

export default function App(): ReactElement {
  const raft = useUs();
  return <RaftProvider value={raft}><Routes /></RaftProvider>;
}
