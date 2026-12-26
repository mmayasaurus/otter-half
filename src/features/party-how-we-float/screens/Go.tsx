// /go/:blob — a launch from Moonpath or the Sandbar (spec 3.8). It always ends by replacing itself.
import { useEffect, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen } from '@/core/ui';
import { PartyError, ensureHandoffSession, leaveTo, usePartyEntry } from '@/kits/party-play-kit';
import { Broken, Loading, useHome } from '../components/Frames';
import { loadQuiz } from '../deck';
import type { Shelf } from '../hooks/useShelf';
import { newSessionFor } from '../hooks/useShelf';
import { pickLaunchQuiz, quizIdOf } from '../logic/open';
import { TITLE } from '../types';

class NothingToFloat extends Error {}

export function Go({ shelf }: { shelf: Shelf }) {
  const nav = useNav();
  const home = useHome();
  const entry = usePartyEntry();
  const launch = entry?.launch;
  const started = useRef(false);
  const [stuck, setStuck] = useState<'' | 'none' | 'offline' | 'failed'>('');

  useEffect(() => {
    if (started.current || shelf.status !== 'ready') return;
    started.current = true;
    if (!launch) { nav.go('/', { replace: true }); return; }
    const { lists } = shelf;
    const open = new Set([...lists.toReveal, ...lists.forMe, ...lists.resumable, ...lists.mineWaiting].map(quizIdOf));
    ensureHandoffSession(launch, async () => {
      const card = pickLaunchQuiz(shelf.cards, open, launch.filter);
      if (!card) throw new NothingToFloat();
      return newSessionFor(await loadQuiz(card.id), true);
    }).then((s) => nav.go(`/s/${s.id}`, { replace: true }), (err: unknown) => {
      if (err instanceof NothingToFloat) { setStuck('none'); return; }
      if (err instanceof PartyError && err.code === 'offline') { setStuck('offline'); return; }
      console.warn('[party-how-we-float] a launch did not start', err);
      setStuck('failed');
    });
  }, [shelf, launch, nav]);

  if (shelf.status === 'error') return <Broken retry={shelf.available.retry} />;
  if (!stuck) return <Loading />;
  const title = stuck === 'none' ? 'Nothing to float just now.' : stuck === 'offline' ? 'This one needs a signal.' : "That quiz didn't wash up. Try again?";
  return (
    <Screen title={TITLE} back={home}>
      <EmptyState icon="🛟" title={title} action={launch ? <Button onClick={() => leaveTo(launch.returnTo)}>Back to Moonpath</Button> : <Button onClick={home}>Back to the shelf</Button>} />
    </Screen>
  );
}
