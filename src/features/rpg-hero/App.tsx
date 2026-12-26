import { lazy, Suspense, useEffect, useState, type JSX } from 'react';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { useContent } from '@/kits/rpg-content';
import { RpgGate } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { say, SHEET } from './content/copy';
import { resolve } from './routes';
import { ContentContext, hubPath, useWorld } from './saveReads';
import { SheetFrame } from './screens/SheetFrame';
import { Welcome } from './screens/Welcome';
import { Wizard } from './screens/Wizard';

const Dev = import.meta.env.DEV ? lazy(() => import('./screens/Dev').then((m) => ({ default: m.Dev }))) : null;

function Routes(): JSX.Element | null {
  const nav = useNav();
  const me = useMe();
  const { partner, myHero, theirHero } = useWorld();
  // the Tender exists halfway through the signing; the wizard stays until its last page is turned
  const [signing, setSigning] = useState(false);
  const at = resolve(nav.path, { me: me.id, partner: partner?.id ?? null, mine: myHero !== undefined, theirs: theirHero !== undefined, dev: Dev !== null, signing });
  const to = at.at === 'redirect' ? at.to : null;
  useEffect(() => { if (to) nav.go(to, { replace: true }); }, [nav, to]);
  switch (at.at) {
    case 'wizard': return <Wizard asked={at.step} onSigning={setSigning} />;
    case 'welcome': return <Welcome />;
    case 'sheet': return <SheetFrame memberId={at.memberId} tab={at.tab} />;
    case 'empty': return <SheetFrame memberId={at.memberId} tab="sheet" />;
    case 'dev': return Dev && <Suspense fallback={null}><Dev /></Suspense>;
    default: return null;
  }
}

function Adventure(): JSX.Element {
  const nav = useNav();
  const { index, status, retry } = useContent();
  if (index) return <ContentContext value={index}><Routes /></ContentContext>;
  return (
    <RpgScreen title={say(SHEET.title)} back={hubPath()} onBack={hubPath() ? undefined : nav.home}>
      {status === 'missing' ? <RpgNotice kind="offline" onRetry={retry} /> : <RpgNotice kind="loading" />}
    </RpgScreen>
  );
}

export default function App(): JSX.Element {
  return <RpgGate><Adventure /></RpgGate>;
}
