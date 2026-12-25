import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { PartyProviders, usePartyEntry } from '@/kits/party-play-kit';
import { Bottles } from './screens/Bottles';
import { Launched } from './screens/Launched';
import { Lobby } from './screens/Lobby';
import { Game, Loading, NewGame } from './screens/Turn';
import { MODULE } from './store';

function Redirect({ to }: { to: string }) {
  const nav = useNav();
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return <Loading />;
}

function Routes() {
  const nav = useNav();
  const entry = usePartyEntry();
  if (entry?.launch) return <Launched launch={entry.launch} />;
  if (entry) return <Redirect to="/new/quick" />;
  const id = nav.match('/m/:id')?.id;
  if (id) return <Game id={id} />;
  if (nav.match('/new')) return <NewGame quick={false} />;
  if (nav.match('/new/quick')) return <NewGame quick />;
  if (nav.match('/bottles')) return <Bottles />;
  if (nav.match('/') || nav.match('/start')) return <Lobby starting={nav.match('/start') !== null} />;
  return <Redirect to="/" />;
}

export default function App() {
  return <PartyProviders moduleId={MODULE}><Routes /></PartyProviders>;
}
