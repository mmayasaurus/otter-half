// Tide Question — routes. Everything shared by the screens is read once in TideProvider.
import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Caretaker } from './Caretaker';
import { DayScreen } from './DayScreen';
import { History } from './History';
import { Home } from './Home';
import { Settings } from './Settings';
import { Shore } from './Shore';
import { isDayKey } from './logic';
import { TideProvider } from './tide';

export default function App(): ReactElement {
  return (
    <TideProvider>
      <Caretaker />
      <Routes />
    </TideProvider>
  );
}

function Routes(): ReactElement {
  const nav = useNav();
  const day = nav.match('/day/:dayId');
  if (day && isDayKey(day.dayId)) return <DayScreen key={day.dayId} dayId={day.dayId} />;
  if (nav.match('/shore')) return <Shore />;
  if (nav.match('/history')) return <History />;
  if (nav.match('/settings')) return <Settings />;
  if (nav.match('/')) return <Home />;
  // Refs written by the common kit: an answer belongs to its day, a milestone to the history.
  const answer = nav.match('/answer/:id')?.id.slice(0, 10);
  if (answer && isDayKey(answer)) return <Redirect to={`/day/${answer}`} />;
  return <Redirect to={nav.match('/milestone/*') ? '/history' : '/'} />;
}

function Redirect({ to }: { to: string }): null {
  const { go } = useNav();
  useEffect(() => go(to, { replace: true }), [go, to]);
  return null;
}
