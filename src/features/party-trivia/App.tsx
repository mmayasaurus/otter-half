import { useNav } from '@/core/nav';
import { PartyProviders } from '@/kits/party-play-kit';
import { MODULE_ID } from './config';
import { CarryDaily } from './screens/CarryDaily';
import { ClimbScreen } from './screens/ClimbScreen';
import { Entry } from './screens/Entry';
import { History } from './screens/History';
import { Lobby } from './screens/Lobby';
import { RoomScreen } from './screens/RoomScreen';
import { SessionScreen } from './screens/SessionScreen';
import { Solo } from './screens/Solo';
import './ui/trivia.css';

function Routes() {
  const { match } = useNav();
  const session = match('/s/:id');
  if (session) return <SessionScreen key={session.id} id={session.id!} />;
  const room = match('/r/:id');
  if (room) return <RoomScreen key={room.id} id={room.id!} />;
  const climb = match('/climb/m/:id');
  if (climb) return <ClimbScreen key={climb.id} id={climb.id!} />;
  if (match('/go/:blob')) return <Entry />;
  if (match('/solo')) return <Solo />;
  if (match('/history')) return <History />;
  return <Lobby />;
}

export default function App() {
  return <PartyProviders moduleId={MODULE_ID}><CarryDaily /><Routes /></PartyProviders>;
}
