import { link, useNav } from '@/core/nav';
import { setPresenceArea } from '@/core/sdk';
import { PartyProviders } from '@/kits/party-play-kit';
import { ID } from './config';
import { Chores } from './hooks/useChores';
import { BookScreen } from './screens/BookScreen';
import { Bottles } from './screens/Bottles';
import { Go, Home, TitleDoor } from './screens/Go';
import { Lobby } from './screens/Lobby';
import { NewYarnSheet } from './screens/NewYarnSheet';
import { YarnScreen } from './screens/YarnScreen';

// "On the Sandbar, in Sea Yarn" is all the other phone hears; which yarn or book stays here (spec 5.4).
setPresenceArea([link(ID)], link(ID));

export default function App() {
  return (
    <PartyProviders moduleId={ID}>
      <Chores />
      <Routes />
    </PartyProviders>
  );
}

function Routes() {
  const nav = useNav();
  const starting = nav.match('/new') !== null;
  if (nav.path === '/' || starting) return <><Lobby />{starting ? <NewYarnSheet onClose={nav.back} /> : null}</>;
  const yarn = nav.match('/m/:id')?.id;
  if (yarn) return <YarnScreen key={yarn} id={yarn} />;
  const title = nav.match('/s/:sid')?.sid;
  if (title) return <TitleDoor key={title} sid={title} />;
  const read = nav.match('/b/:id/read')?.id;
  const book = read ?? nav.match('/b/:id')?.id;
  if (book) return <BookScreen key={book} id={book} reading={read !== undefined} />;
  if (nav.match('/bottles')) return <Bottles />;
  if (nav.match('/go/:blob')) return <Go />;
  return <Home />;
}
