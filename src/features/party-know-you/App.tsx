import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { PartyProviders } from '@/kits/party-play-kit';
import { Bottles } from './screens/Bottles';
import { Entry } from './screens/Entry';
import { Lobby } from './screens/Lobby';
import { Reef } from './screens/Reef';
import { ReefArea } from './screens/ReefArea';
import { RoundScreen } from './screens/Round';
import { MODULE_ID } from './types';

function Routes(): JSX.Element {
  const { match } = useNav();
  const round = match('/s/:id');
  if (round) return <RoundScreen key={round.id} id={round.id!} />;
  if (match('/go/:blob')) return <Entry />;
  if (match('/reef')) return <Reef />;
  const coral = match('/reef/:area/:coral') ?? match('/reef/:area');
  if (coral) return <ReefArea key={coral.area} area={coral.area!} coral={coral.coral} />;
  if (match('/bottles')) return <Bottles />;
  return <Lobby />;
}

export default function App(): JSX.Element {
  return <PartyProviders moduleId={MODULE_ID}><Routes /></PartyProviders>;
}
