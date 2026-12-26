// /go/:blob: quick starts and Moonpath launches (spec 4.10). Shows a skeleton and moves on.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { useConnection, useMe, usePartner } from '@/core/sdk';
import { Button, EmptyState, PartnerGate } from '@/core/ui';
import { handoffSessionId, leaveTo, usePartyEntry } from '@/kits/party-play-kit';
import type { PartyEntry, PartyLaunch } from '@/kits/party-play-kit';
import { LAUNCH_WAIT_MS } from '../config';
import { CARD_CATEGORIES } from '../content/deck';
import { useResting } from '../hooks/useResting';
import { tradeEach } from '../logic/trade';
import { cardOf, isResting } from '../store/desk';
import { useRounds } from '../store/rounds';
import { startTrade, useTrade } from '../store/trades';
import { GlyphSkeleton, plainFrame } from '../ui/Page';

const skeleton = plainFrame({ children: <GlyphSkeleton /> });

export function Go() {
  const entry = usePartyEntry();
  if (entry?.launch) return <Launch launch={entry.launch} entry={entry} />;
  if (entry?.mode === 'classic') return <Quick />;
  return <Home />;
}

function Home() {
  const nav = useNav();
  useEffect(() => nav.go('/', { replace: true }), []); // eslint-disable-line react-hooks/exhaustive-deps
  return skeleton;
}

/** My oldest waiting glyph, or the desk. */
function Quick() {
  const nav = useNav();
  const { rounds, loading } = useRounds();
  const { online, syncing } = useConnection();
  const open = useMemo(() => rounds.filter((r) => r.status === 'active' && !r.iMade).sort((a, b) => a.startedAt - b.startedAt), [rounds]);
  const { resting, loading: checking } = useResting(useMemo(() => open.map(cardOf), [open]));
  const ready = !loading && !checking && !(online && syncing && rounds.length === 0);
  const first = open.find((r) => !isResting(r, resting));
  const target = first ? `/m/${first.id}` : '/make';
  useEffect(() => {
    if (ready) nav.go(target, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  return skeleton;
}

function Launch({ launch, entry }: { launch: PartyLaunch; entry: PartyEntry }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const id = handoffSessionId(launch);
  const there = Boolean(useTrade(id).set);
  const [failed, setFailed] = useState(false);
  const tried = useRef(false);
  const each = tradeEach(entry.rounds);
  const cats = (entry.filter?.categories ?? []).filter((c) => CARD_CATEGORIES.includes(c)).join(' ');
  const partnerId = partner?.id;
  useEffect(() => {
    if (there) nav.go(`/set/${id}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [there]);
  useEffect(() => {
    if (!partnerId || !online || there || tried.current || failed) return;
    // one phone opens the trade at once; the other gives it a moment to show up before trying as well
    const t = setTimeout(() => {
      tried.current = true;
      startTrade({ me: me.id, id, each, launch, cats: cats ? cats.split(' ') : undefined }).catch(() => {
        tried.current = false;
        setFailed(true);
      });
    }, me.id < partnerId ? 0 : LAUNCH_WAIT_MS);
    return () => clearTimeout(t);
  }, [partnerId, online, there, failed, me.id, id, each, launch, cats]);
  if (!partner) return plainFrame({ children: <PartnerGate title="A trade takes two" /> });
  if (!there && (!online || failed)) {
    return plainFrame({
      children: (
        <EmptyState icon="🌊" title="A trade needs a connection to start." body="Moonpath keeps your place."
          action={(
            <div className="flex flex-wrap justify-center gap-2">
              {failed && online && <Button onClick={() => setFailed(false)}>Try again</Button>}
              <Button variant="secondary" onClick={() => leaveTo(launch.returnTo)}>Back to Moonpath</Button>
            </div>
          )} />
      ),
    });
  }
  return skeleton;
}
