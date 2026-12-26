// One route, three faces: still out, just back, and told. Which one shows follows from the clock and the documents.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { loadWorldPack } from '@/kits/pet-world-kit';
import { COPY } from '../content/copy';
import { quietly } from '../data/actions';
import { noticeKey, useClearNotice } from '../data/notices';
import { useTendVoyage } from '../data/upkeep';
import { useNow, useReplies, useUnpacked, useVoyage } from '../data/store';
import { isVoyageId } from '../logic/boarding';
import { phaseOf } from '../logic/phase';
import type { VoyageId } from '../types';
import { Finished } from './Finished';
import { Unpack } from './Unpack';
import { VoyageAway } from './VoyageAway';

export function VoyageScreen({ id }: { id: VoyageId }): ReactNode {
  const nav = useNav();
  if (!isVoyageId(id)) return <NotInLog onLeave={() => nav.go('/', { replace: true })} />;
  return <Known key={id} id={id} />;
}

function NotInLog({ onLeave }: { onLeave: () => void }): ReactNode {
  return (
    <Screen tone="cove" title="Voyage">
      <EmptyState icon="🌫️" title={COPY.notInLog} action={<Button onClick={onLeave}>{COPY.toLookout}</Button>} />
    </Screen>
  );
}

function Known({ id }: { id: VoyageId }): ReactNode {
  const nav = useNav();
  const me = useMe()?.id;
  const { voyage, loading } = useVoyage(id);
  const { replies, loading: repliesLoading } = useReplies(id);
  const { marks, ready: marksReady } = useUnpacked();
  const at = useNow(1000, voyage?.returnsAt);
  useTendVoyage(id, voyage, replies, at);
  const answering = nav.query.get('answer') === '1';
  // Opening the last card marks the voyage as unpacked, and that alone must not close the satchel under my hands.
  const [inFlow, setInFlow] = useState(false);
  const [justSent, setJustSent] = useState(false);
  useEffect(() => { quietly(loadWorldPack()); }, []);

  const phase = voyage ? phaseOf(voyage, at) : null;
  const crew = Boolean(me && voyage?.crew[me]);
  const replied = replies.some((r) => r.memberId === me);
  // Only the mark tells a told trip from a new one, so an unknown mark decides nothing yet.
  const undecided = crew && !replied && !marks[id] && !marksReady;
  const flow = !undecided && crew && phase !== null && phase !== 'away' && !replied && !justSent && (inFlow || answering || !marks[id] || !voyage?.story);
  useEffect(() => { if (flow) setInFlow(true); }, [flow]);

  useClearNotice(noticeKey.back(id, me ?? ''), crew && marks[id] !== undefined);
  useClearNotice(noticeKey.open(id), voyage?.reveal !== undefined);
  useClearNotice(noticeKey.reply(id), replied);

  if (!voyage) {
    return loading
      ? <Screen tone="cove" title="Voyage"><Skeleton variant="card" height={240} /><Skeleton variant="text" lines={4} className="mt-5" /></Screen>
      : <NotInLog onLeave={() => nav.go('/', { replace: true })} />;
  }
  if (phase === 'away') return <VoyageAway voyage={{ id, data: voyage }} at={at} />;
  if (undecided || (repliesLoading && crew)) return <Screen tone="cove" title="Voyage"><Skeleton variant="card" height={240} /></Screen>;
  if (flow) {
    return (
      <Unpack voyage={{ id, data: voyage }} startAtQuestion={answering || marks[id] !== undefined}
        onSent={() => { setJustSent(true); setInFlow(false); nav.go(`/v/${id}`, { replace: true }); }}
        onLater={() => { setInFlow(false); nav.go('/', { replace: true }); }} />
    );
  }
  return <Finished voyage={{ id, data: voyage }} replies={replies} justSent={justSent} onAnswer={() => nav.go(`/v/${id}?answer=1`, { replace: true })} />;
}
