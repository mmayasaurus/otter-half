// Lantern Decks — routes. Who we are is read once here; each screen brings its own frame.
import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { WaveLanding, useUs } from '@/kits/us-common-kit';
import { CardView } from './CardView';
import { Hearts } from './Hearts';
import { RandomCard } from './RandomCard';
import { SessionScreen } from './SessionScreen';
import { Settings } from './Settings';
import { Setup } from './Setup';
import { Shelf } from './Shelf';
import './decks.css';

export default function App(): ReactElement {
  const { profile } = useUs();
  return (
    <>
      <Routes apart={profile.apartMode} />
      <WaveLanding />
    </>
  );
}

function Routes({ apart }: { apart: boolean }): ReactElement {
  const nav = useNav();
  const fresh = nav.match('/new/:deckKey');
  if (fresh) return <Setup key={fresh.deckKey} deckKey={fresh.deckKey!} apart={apart} />;
  const session = nav.match('/session/:sid');
  if (session) return <SessionScreen key={session.sid} sid={session.sid!} />;
  if (nav.match('/one')) return <RandomCard apart={apart} />;
  const one = nav.match('/one/:deckKey');
  if (one) return <RandomCard deckKey={one.deckKey!} apart={apart} />;
  const card = nav.match('/card/:promptId');
  if (card) return <CardView key={card.promptId} promptId={card.promptId!} />;
  if (nav.match('/hearts')) return <Hearts />;
  if (nav.match('/settings')) return <Settings />;
  if (nav.match('/')) return <Shelf />;
  return <ToShelf />;
}

/** '/session' and '/new' alone are nowhere: Back from a link that opened the app cold ends up here. */
function ToShelf(): null {
  const { go } = useNav();
  useEffect(() => go('/', { replace: true }), [go]);
  return null;
}
