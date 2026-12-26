// /go/:blob and /s/:sid: quick starts, Moonpath launches and doors from the Sandbar (spec 4.13).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { connection, now, useConnection, useMe, usePartner } from '@/core/sdk';
import { Button, EmptyState, PartnerGate, Screen, toast } from '@/core/ui';
import { ensureHandoffSession, leaveTo, usePartyEntry, useSession } from '@/kits/party-play-kit';
import type { PartyLaunch } from '@/kits/party-play-kit';
import { Gone, OFFLINE_START, Unrolling } from '../components/Bits';
import { COLL, DEFAULT_LENGTH, ID, LAUNCH_LENGTH, MAX_ACTIVE, TITLE } from '../config';
import { useMetas } from '../data';
import { oldestMine, writingNow } from '../hooks/useAway';
import { useLoaded } from '../hooks/useLoaded';
import { useNewYarn } from '../hooks/useNewYarn';
import { titleSession } from '../hooks/useTitle';
import type { TitleConfig } from '../hooks/useTitle';
import { clampLength } from '../logic/rules';
import { isMyTurn, useYarns } from '../store';

export function Go() {
  const entry = usePartyEntry();
  const partner = usePartner();
  if (!entry) return <Home />;
  if (!partner) return <Screen title={TITLE}><PartnerGate title="A yarn takes two" /></Screen>;
  return entry.launch ? <Launch launch={entry.launch} rounds={entry.rounds} /> : <Quick rounds={entry.rounds ?? 1} />;
}

export function Home() {
  const nav = useNav();
  // On the way out of the feature the path is somebody else's already.
  const here = nav.featureId === ID;
  useEffect(() => { if (here) nav.go('/', { replace: true }); }, [here]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Unrolling />;
}

function Quick({ rounds }: { rounds: number }) {
  const nav = useNav();
  const me = useMe();
  const { yarns, loading } = useYarns();
  const metas = useMetas();
  const metaHere = useLoaded(COLL.meta);
  const loom = useNewYarn();
  const once = useRef(false);
  const ready = !loading && metaHere && loom.ready;
  useEffect(() => {
    if (!ready || once.current) return;
    once.current = true;
    const to = (path: string): void => nav.go(path, { replace: true });
    const writing = writingNow(yarns, metas, now());
    const next = rounds >= 2 ? undefined : oldestMine(writing.filter((y) => isMyTurn(y, me.id)), me.id);
    if (next) { to(`/m/${next.id}`); return; }
    if (writing.length >= MAX_ACTIVE) { to('/'); return; }
    if (!connection.get().online) { toast(OFFLINE_START, { key: 'yarn-start' }); to('/'); return; }
    void (async () => {
      const opener = await loom.dealOpener();
      const made = await loom.start({ length: rounds >= 2 ? clampLength(rounds) : DEFAULT_LENGTH, vis: 'line', opener });
      if ('id' in made) { to(`/m/${made.id}`); return; }
      if (opener) void loom.deck.skip(opener.id).catch(() => undefined);
      toast(made.problem === 'offline' ? OFFLINE_START : made.message, { key: 'yarn-start' });
      to('/');
    })().catch((err: unknown) => { console.warn('[party-yarn] the quick start failed', err); to('/'); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- decided once, on the first complete picture
  }, [ready]);
  return <Unrolling label="Finding the end of the rope" />;
}

function Launch({ launch, rounds }: { launch: PartyLaunch; rounds: number | undefined }) {
  const nav = useNav();
  const { online } = useConnection();
  const loom = useNewYarn();
  const [trouble, setTrouble] = useState(false);
  const [turn, setTurn] = useState(0);
  const tools = useRef({ loom, nav });
  tools.current = { loom, nav };
  const make = useCallback(async () => {
    const { start, dealOpener } = tools.current.loom;
    const { playlistId, stepIndex, returnTo } = launch;
    const made = await start({ length: clampLength(rounds ?? LAUNCH_LENGTH), vis: 'line', opener: await dealOpener(), launch: { playlistId, stepIndex, returnTo } });
    if ('problem' in made) throw new Error(`no yarn: ${made.problem}`);
    return titleSession(made.id, false);
  }, [launch, rounds]);
  const running = useRef<string | null>(null);
  useEffect(() => {
    const key = `${launch.playlistId}.${launch.stepIndex}.${turn}`;
    if (!online || !loom.ready || running.current === key) return;
    running.current = key;
    setTrouble(false);
    ensureHandoffSession<TitleConfig, { matchId: string }>(launch, make).then(
      (session) => tools.current.nav.go(`/m/${session.config.matchId}`, { replace: true }),
      (err: unknown) => { console.warn('[party-yarn] the stage did not open', err); setTrouble(true); running.current = null; },
    );
  }, [online, loom.ready, launch, make, turn]);
  if (online && !trouble) return <Unrolling label="Setting the stage" />;
  return (
    <Screen title={TITLE} back={() => leaveTo(launch.returnTo)}>
      <EmptyState icon="🧶" title={online ? "That didn't go through." : 'No signal out here.'} body={online ? 'Give it another go, or carry on with the evening.' : 'A new yarn needs a connection. It starts by itself when you are back online.'}
        action={(
          <div className="flex flex-wrap justify-center gap-2">
            {online ? <Button onClick={() => setTurn((n) => n + 1)}>Try again</Button> : null}
            <Button variant="secondary" onClick={() => leaveTo(launch.returnTo)}>Skip this stage</Button>
          </div>
        )} />
    </Screen>
  );
}

/** The Sandbar knows the title session; the session knows its yarn. */
export function TitleDoor({ sid }: { sid: string }) {
  const nav = useNav();
  const { status, session } = useSession<TitleConfig>(sid);
  const matchId = session?.moduleId === ID ? session.config.matchId : undefined;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (matchId) nav.go(`/m/${matchId}`, { replace: true }); }, [matchId]);
  return !matchId && status !== 'loading' ? <Gone title="This yarn is not on the line." body="It may have drifted off, or it never was." /> : <Unrolling />;
}
