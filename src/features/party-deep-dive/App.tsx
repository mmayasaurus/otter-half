import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { ensureHandoffSession, leaveTo, PartyProviders, usePartyEntry } from '@/kits/party-play-kit';
import { ensureLaunchedPlan, launchedSession, MODULE, sweep } from './data';
import { useOnline } from './hooks';
import { lengthForRounds, nearestLength } from './logic/arc';
import type { Cfg, Step } from './logic/plan';
import { Bottles } from './screens/Bottles';
import { Home } from './screens/Home';
import { Ours } from './screens/Ours';
import { Packs } from './screens/Packs';
import { Ponder } from './screens/Ponder';
import { Session } from './screens/Session';
import { Setup } from './screens/Setup';
import { Soundings } from './screens/Soundings';
import { endVisit } from './visit';
import './dive.css';

export default function App() {
  return <><LastWord /><PartyProviders moduleId={MODULE}><Tidy /><Routes /></PartyProviders></>;
}

/** Leaving the feature takes the play kit's provider down first; the notice of the visit has to go out before that. */
function LastWord() {
  useLayoutEffect(() => endVisit, []);
  return null;
}

function Routes() {
  const nav = useNav();
  const sid = nav.match('/s/:sid')?.sid;
  if (sid) return <Session key={sid} sid={sid} />;
  if (nav.match('/go/:blob')) return <Go />;
  if (nav.match('/ponder')) return <Ponder />;
  if (nav.match('/ours')) return <Ours />;
  if (nav.match('/soundings')) return <Soundings />;
  if (nav.match('/bottles')) return <Bottles />;
  if (nav.match('/packs')) return <Packs />;
  const setup = nav.match('/new') ?? nav.match('/new/:preset');
  return <><Home behind={setup !== null} />{setup ? <SetupIfTwo preset={setup.preset} /> : null}</>;
}

/** Home already says what to do about a missing partner. */
function SetupIfTwo({ preset }: { preset: string | undefined }) {
  return usePartner() ? <Setup key={preset ?? ''} preset={preset} /> : null;
}

/** Quick starts and Moonpath stages. Always replaced by where they lead. */
function Go() {
  const nav = useNav();
  const partner = usePartner();
  const entry = usePartyEntry();
  const started = useRef(-1);
  const [tries, setTries] = useState(0);
  const [stuck, setStuck] = useState(false);
  const { go } = nav;
  useEffect(() => {
    if (started.current === tries) return;
    started.current = tries;
    setStuck(false);
    const launch = entry?.launch;
    if (!entry || (launch && !partner)) { go('/', { replace: true }); return; }
    if (!launch) { go(`/new/${nearestLength(entry.rounds)}`, { replace: true }); return; }
    const length = lengthForRounds(launch.rounds);
    ensureHandoffSession<Cfg, Step>(launch, async () => launchedSession(length, launch.mode))
      .then(async (session) => {
        await ensureLaunchedPlan(session);
        go(`/s/${session.id}`, { replace: true });
      })
      .catch((err: unknown) => {
        console.warn('[party-deep-dive] could not join the evening', err);
        setStuck(true);
      });
  }, [entry, partner, go, tries]);
  const returnTo = entry?.launch?.returnTo;
  if (stuck && returnTo) {
    return (
      <Screen title="Deep Dive" back={() => leaveTo(returnTo)}>
        <EmptyState icon="🌊" title="This stage needs a signal." body="Your evening is safe. Try again in a moment, or carry on with the next thing."
          action={(
            <div className="flex flex-col gap-2">
              <Button onClick={() => setTries((n) => n + 1)}>Try again</Button>
              <Button variant="ghost" onClick={() => leaveTo(returnTo)}>Back to your evening</Button>
            </div>
          )} />
      </Screen>
    );
  }
  return <Screen title="Deep Dive"><div role="status" aria-label="Opening the dive"><Skeleton variant="card" height={220} /></div></Screen>;
}

/** Clears what "Keep this" and old drafts leave behind, a moment after the feature opens. */
function Tidy() {
  const me = useMe();
  const partner = usePartner();
  const online = useOnline();
  const partnerId = partner?.id;
  useEffect(() => {
    if (!online || !partnerId) return undefined;
    const t = setTimeout(() => {
      sweep(me, [me.id, partnerId]).catch((err: unknown) => console.warn('[party-deep-dive] could not tidy up', err));
    }, 2500);
    return () => clearTimeout(t);
  }, [me, partnerId, online]);
  return null;
}
