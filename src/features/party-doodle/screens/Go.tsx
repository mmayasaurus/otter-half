// /go/:blob: quick starts and Moonpath launches (spec 4.12). Shows a skeleton and moves on.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { ConflictError, useConnection, useMe, usePartner } from '@/core/sdk';
import { Button, EmptyState, PartnerGate, Screen, Skeleton } from '@/core/ui';
import { handoffSessionId, leaveTo, usePartyEntry } from '@/kits/party-play-kit';
import type { PartyLaunch } from '@/kits/party-play-kit';
import { LAUNCH_WAIT_MS, TITLE } from '../config';
import { useResting } from '../hooks/useResting';
import { launchRounds } from '../logic/set';
import { roundView } from '../logic/views';
import { useRounds } from '../store/rounds';
import { createSet, useSet } from '../store/sets';
import { Lobby } from './Lobby';

const skeleton = <Screen title={TITLE}><Skeleton variant="card" height={220} /></Screen>;

export function Go() {
  const entry = usePartyEntry();
  if (entry?.launch) return <Launch launch={entry.launch} rounds={entry.rounds} />;
  if (entry?.mode === 'live') return <Lobby openLive />;
  if (entry?.mode === 'classic') return <Quick />;
  return <Home />;
}

function Home() {
  const nav = useNav();
  useEffect(() => nav.go('/', { replace: true }), []); // eslint-disable-line react-hooks/exhaustive-deps
  return skeleton;
}

/** My oldest waiting doodle, or a fresh page. */
function Quick() {
  const nav = useNav();
  const { rounds, loading } = useRounds();
  const { online, syncing } = useConnection();
  const { resting, loading: checking } = useResting(useMemo(() => rounds.map((r) => r.config.cardId), [rounds]));
  const ready = !loading && !checking && !(online && syncing && rounds.length === 0);
  const target = useMemo(() => {
    const first = rounds.filter((r) => roundView(r, resting) === 'guess').sort((a, b) => a.startedAt - b.startedAt)[0];
    return first ? `/m/${first.id}` : '/draw';
  }, [rounds, resting]);
  useEffect(() => {
    if (ready) nav.go(target, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  return skeleton;
}

function Launch({ launch, rounds }: { launch: PartyLaunch; rounds?: number }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const id = handoffSessionId(launch);
  const { set } = useSet(id);
  const [failed, setFailed] = useState(false);
  const tried = useRef(false);
  const there = Boolean(set);
  useEffect(() => {
    if (there) nav.go(`/set/${id}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [there]);
  useEffect(() => {
    if (!partner || !online || there || tried.current || failed) return;
    const first = me.id < partner.id ? me.id : partner.id;
    // one phone makes the room at once; the other gives it a moment to show up before trying as well
    const t = setTimeout(() => {
      tried.current = true;
      createSet({ me: me.id, partner: partner.id, first, rounds: launchRounds(rounds), id, launch }).catch((e: unknown) => {
        tried.current = false;
        if (!(e instanceof ConflictError)) setFailed(true);
      });
    }, first === me.id ? 0 : LAUNCH_WAIT_MS);
    return () => clearTimeout(t);
  }, [partner, online, there, failed, me.id, rounds, id, launch]);
  if (!partner) return <Screen title={TITLE}><PartnerGate title="Live takes two" /></Screen>;
  if (!there && (!online || failed)) {
    return (
      <Screen title={TITLE}>
        <EmptyState icon="🌊" title="Live doodles need a connection." body="Moonpath keeps your place."
          action={(
            <div className="flex flex-wrap justify-center gap-2">
              {failed && online && <Button onClick={() => setFailed(false)}>Try again</Button>}
              <Button variant="secondary" onClick={() => leaveTo(launch.returnTo)}>Back to Moonpath</Button>
            </div>
          )} />
      </Screen>
    );
  }
  return skeleton;
}
