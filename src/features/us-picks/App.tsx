import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { WaveLanding, useUs } from '@/kits/us-common-kit';
import { deckMeta } from './content/meta';
import { PicksContext, type PicksWorld } from './hooks';
import { isOpenMode } from './logic/options';
import { Decks } from './screens/Decks';
import { Hub } from './screens/Hub';
import { Log } from './screens/Log';
import { New } from './screens/New';
import { PickScreen } from './screens/Pick';
import { SetEdit } from './screens/SetEdit';
import type { Deck, DeckCard } from './types';
import { Watchers } from './watchers';
import './picks.css';

export default function App(): ReactElement {
  const us = useUs();
  const [decks, setDecks] = useState<readonly Deck[] | null>(null);
  const [decksFailed, setFailed] = useState(false);
  const reloadDecks = useCallback(() => {
    setFailed(false);
    import('./content').then((m) => setDecks(m.decks), () => setFailed(true));
  }, []);
  useEffect(reloadDecks, [reloadDecks]);
  const cards = useMemo(() => new Map((decks ?? []).flatMap((d) => d.cards.map((c): [string, DeckCard] => [c.id, c]))), [decks]);
  const world = useMemo<PicksWorld>(() => ({ ...us, decks, cards, decksFailed, reloadDecks }), [us, decks, cards, decksFailed, reloadDecks]);
  return (
    <PicksContext value={world}>
      <Watchers />
      <Routes />
      <WaveLanding />
    </PicksContext>
  );
}

function Routes(): ReactElement {
  const nav = useNav();
  const { path } = nav;
  const pick = nav.match('/pick/:id');
  if (pick?.id) return <PickScreen key={pick.id} id={pick.id} />;

  const deck = nav.match('/new/deck/:deckId');
  if (deck?.deckId && deckMeta(deck.deckId)) return <New key={path} way={{ to: 'deck', id: deck.deckId }} />;
  const set = nav.match('/new/set/:setId');
  if (set?.setId) return <New key={path} way={{ to: 'set', id: set.setId }} />;
  const mode = nav.match('/new/mode/:mode');
  if (isOpenMode(mode?.mode)) return <New key={path} way={{ to: 'mode', mode: mode.mode }} />;
  const again = nav.match('/new/again/:pickId');
  if (again?.pickId) return <New key={path} way={{ to: 'again', id: again.pickId }} />;
  if (path === '/new') return <New key={path} way={{ to: 'blank' }} />;

  const edit = nav.match('/sets/:id');
  if (edit?.id) return <SetEdit key={edit.id} id={edit.id} />;
  if (path === '/log') return <Log />;
  const browse = nav.match('/decks/:deckId');
  if (browse?.deckId && deckMeta(browse.deckId)) return <Decks key={browse.deckId} deckId={browse.deckId} />;
  if (path === '/decks') return <Decks />;
  return path === '/' || path === '' ? <Hub /> : <Home />;
}

/** Nothing lives here: back to the front page, without leaving the odd address in the history. */
function Home(): ReactElement {
  const { go } = useNav();
  useEffect(() => go('/', { replace: true }), [go]);
  return <Hub />;
}
