// Quick Catch: routes, and the background work of every open cast, whichever screen is up.
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { WordToastHost } from '@/kits/word-play-kit';
import { ROUND_NOS, useCast, useCastKeeping, useCasts } from './store';
import { Cast } from './screens/Cast';
import { Categories } from './screens/Categories';
import { Finale } from './screens/Finale';
import { Keepers } from './screens/Keepers';
import { Lobby } from './screens/Lobby';
import { Practice } from './screens/Practice';
import { Round } from './screens/Round';

function Keeping({ id }: { id: string }) {
  useCastKeeping(useCast(id));
  return null;
}

function Routes() {
  const nav = useNav();
  const round = nav.match('/g/:id/r/:n');
  const n = ROUND_NOS.find((x) => String(x) === round?.n);
  if (round && n) return <Round key={`${round.id}.${n}`} id={round.id!} n={n} />;
  const final = nav.match('/g/:id/final');
  if (final) return <Finale key={final.id} id={final.id!} />;
  const cast = nav.match('/g/:id') ?? round;
  if (cast) return <Cast key={cast.id} id={cast.id!} />;
  if (nav.match('/cats')) return <Categories />;
  if (nav.match('/keepers')) return <Keepers />;
  if (nav.match('/practice')) return <Practice />;
  return <Lobby setup={nav.match('/new') !== null} />;
}

export default function App() {
  const partner = usePartner();
  const { open } = useCasts();
  return (
    <>
      <Routes />
      <WordToastHost placement="top" />
      {partner && open.map((d) => <Keeping key={d.id} id={d.id} />)}
    </>
  );
}
