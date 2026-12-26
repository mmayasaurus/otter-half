import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { deepLink } from './logic/deepLink';
import { isSplashId } from './logic/splashes';
import { BotSeries } from './screens/BotSeries';
import { Gauntlet } from './screens/Gauntlet';
import { LiveSeries } from './screens/LiveSeries';
import { Lobby } from './screens/Lobby';
import { PracticePicker, PracticeSplash } from './screens/Practice';

function Root() {
  const nav = useNav();
  const to = deepLink(nav.query);
  useEffect(() => {
    if (to) nav.go(to, { replace: true });
  }, [to, nav]);
  return to ? null : <Lobby />;
}

export default function App() {
  const nav = useNav();
  if (nav.path === '/live') return <LiveSeries />;
  if (nav.path === '/gauntlet') return <Gauntlet />;
  if (nav.path === '/practice') return <PracticePicker />;
  if (nav.path === '/practice/series') return <BotSeries />;
  const splash = nav.match('/practice/:splashId');
  if (splash && isSplashId(splash.splashId)) return <PracticeSplash key={splash.splashId} id={splash.splashId} />;
  return <Root />;
}
