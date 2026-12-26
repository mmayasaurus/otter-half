// One pick (spec 3.3): the body follows its stage, and the answer is revealed once to each of you.
import { useEffect, useState, type ReactElement } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { newId, now, useConnection } from '@/core/sdk';
import { Button, EmptyState, Menu, Screen, Skeleton, Stack, toast } from '@/core/ui';
import { RefChip, SyncWave, ThreadButton } from '@/kits/us-common-kit';
import { ERRORS, NOTHING_CROSSED, lineFor } from '../copy';
import { freshPick, pickRef, saveSlip } from '../data';
import { useDealer, useNames, usePick, useSets, useSlip, useSpaceId, useWorld } from '../hooks';
import { freshHandful } from '../logic/form';
import { howLabel } from '../logic/lines';
import { hasHalf } from '../logic/moves';
import { Decided, type RevealPhase } from '../parts/Decided';
import { RunoffStage } from '../parts/Runoff';
import { EmptyNet, SeeSaw } from '../parts/SeeSaw';
import { ChooseStage, ListStage, StrikeStage } from '../parts/Strike';
import { Counting, SwipeStage } from '../parts/SwipeHalf';
import { TideStage } from '../parts/Tide';
import type { Pick } from '../types';
import { useAct, usePeople, useSaveUsual, useShelve } from '../useAct';
import { useNoticesSeen } from '../watchers';

/** wait: nothing to reveal yet · away: the tide rolled without me · show: the instrument is playing */
type Phase = 'wait' | 'away' | 'show' | RevealPhase;

/** Whoever chose it knows it already: only the board goes up for them. */
/** Will the header cut this question short on a small phone, beside two buttons? Narrow letters count half. */
const tooWide = (question: string): boolean => [...question].reduce((sum, c) => sum + (/[\sfijlrt'’.,!|]/i.test(c) ? 0.5 : 1), 0) > 14.5;

function firstPhase(p: Pick, me: string, seen: boolean, watched: boolean): Phase {
  if (seen) return 'done';
  const r = p.result!;
  if (r.via === 'tide') return watched ? 'show' : 'away';
  return r.by === me && (r.via === 'chosen' || r.via === 'match' || r.via === 'near' || r.via === 'solo') ? 'heave' : 'drum';
}

export function PickScreen({ id }: { id: string }): ReactElement {
  const nav = useNav();
  const { pick, pending, loading } = usePick(id);
  if (loading) return <Screen title="Fair Pick"><Skeleton variant="card" height={360} /></Screen>;
  if (!pick || pick.deletedAt) {
    return <Screen title="Fair Pick"><EmptyState icon="🪵" title="This one drifted off." body="It isn't in the log any more." action={<Button onClick={() => nav.go('/', { replace: true })}>Back to Fair Pick</Button>} /></Screen>;
  }
  return <Body pick={pick} pending={pending} />;
}

const MODE_NAME = { swipe: 'Swipe', strike: 'Strike-out', tide: 'Tide', rank: 'Rank', turn: 'Your call' } as const;

function Body({ pick, pending }: { pick: Pick; pending: boolean }): ReactElement {
  const nav = useNav();
  const { me, partner } = useWorld();
  const { online } = useConnection();
  const { slip, loading: slipLoading } = useSlip(pick.id);
  const shelve = useShelve(pick);
  const saveUsual = useSaveUsual();
  useNoticesSeen(pick.id);

  // A contested move shows on this phone before the server has agreed to it, and may still be taken back. Coin and wheel
  // are never contested, and what I have seen before is settled.
  const unsure = pending && slip?.seenAt === undefined && !(pick.result?.via === 'tide' && pick.tide?.tool !== 'clams');
  const decided = pick.status === 'decided' && pick.result !== undefined && (!unsure || slipLoading);
  const shelved = pick.status === 'shelved' && !pending;
  const [watched, setWatched] = useState(pick.status === 'open');
  const [phase, setPhase] = useState<Phase>('wait');
  if (pick.status === 'open' && !watched) setWatched(true);
  if (decided && phase === 'wait' && !slipLoading) setPhase(firstPhase(pick, me.id, slip?.seenAt !== undefined, watched));
  if (!decided && phase !== 'wait') setPhase('wait');
  const showing = decided && phase !== 'wait' && phase !== 'away';
  const unseen = !slipLoading && slip?.seenAt === undefined;
  useEffect(() => {
    if (showing && unseen) saveSlip(pick.id, me.id, { seenAt: now() });
  }, [showing, unseen, pick.id, me.id]);

  // Replaced while I was looking at it: follow it to the new one.
  const nextId = shelved ? pick.nextId : undefined;
  const { go } = nav;
  useEffect(() => {
    if (nextId && watched) go(`/pick/${nextId}`, { replace: true });
  }, [nextId, watched, go]);

  // The partner's half lands while I am here.
  const theirHalf = hasHalf(pick, pick.stage, partner?.id);
  const [landed, setLanded] = useState(theirHalf);
  useEffect(() => {
    if (theirHalf && !landed) sfx.play('notify', { volume: 0.5 });
    setLanded(theirHalf);
  }, [theirHalf, landed]);

  const options = pick.order.flatMap((id) => (pick.options[id] ? [pick.options[id]] : []));
  const ref = pickRef(pick);
  const open = pick.status === 'open';
  const waitsForNet = open && !online && pick.stage !== 'tide';
  return (
    <Screen title={pick.question}
      subtitle={decided && phase === 'done' ? howLabel(pick) : pick.order.length ? `${MODE_NAME[pick.mode]} · ${pick.order.length} options` : MODE_NAME[pick.mode]}
      actions={<>
        <SyncWave pending={pending} />
        {partner && !decided && <ThreadButton target={ref} compact />}
        <Menu label="More" items={[
          open && { label: 'Call it off', onSelect: () => void shelve() },
          options.length >= 2 && !pick.setId && { label: 'Save options as a usual', onSelect: () => void saveUsual({ question: pick.question, emoji: pick.emoji, mode: pick.mode, options }) },
          { label: 'Back to Fair Pick', onSelect: () => go('/') },
        ]} />
      </>}>
      <Stack gap={4}>
        {pick.from && <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2"><span>From</span><RefChip target={pick.from} size="sm" /></div>}
        {tooWide(pick.question) && <p className="text-center font-display text-lg font-semibold leading-snug text-balance [overflow-wrap:anywhere]">{pick.question}</p>}
        {waitsForNet && <p className="rounded-control bg-cove-soft px-3 py-2 text-center text-sm font-semibold" role="status">Out of range. Your half still counts and will sync.</p>}
        {decided && phase !== 'show' ? (
          phase === 'wait' ? <Skeleton variant="card" height={320} />
            : phase === 'away' ? <WhileYouWereOut pick={pick} onWatch={() => setPhase('show')} onTell={() => setPhase('heave')} />
              : <Decided pick={pick} phase={phase} setPhase={setPhase} />
        ) : shelved ? <PutAway pick={pick} />
          : pick.stage === 'tide' ? <TideStage key="tide" pick={pick} onShown={() => setPhase('heave')} />
            : pick.stage === 'swipe' ? <SwipeStage pick={pick} />
              : pick.stage === 'runoff' ? <RunoffStage pick={pick} />
                : pick.stage === 'list' ? <ListStage pick={pick} />
                  : pick.stage === 'strike' ? <StrikeStage pick={pick} />
                    : pick.stage === 'choose' ? <ChooseStage pick={pick} />
                      : pick.stage === 'none' ? <NothingCrossed pick={pick} onAway={() => void shelve()} /> : <Counting />}
      </Stack>
    </Screen>
  );
}

function WhileYouWereOut({ pick, onWatch, onTell }: { pick: Pick; onWatch(): void; onTell(): void }): ReactElement {
  const { partnerName } = useNames();
  const { me } = useWorld();
  return (
    <Stack gap={5}>
      <div className="grid justify-items-center gap-3 pt-6 text-center">
        <SeeSaw />
        <h2 className="font-display text-3xl font-semibold text-balance">The tide rolled while you were out</h2>
        <p className="text-ink-2">{pick.tide?.spunBy === me.id ? 'You' : partnerName} asked. The answer's the same however you look at it.</p>
      </div>
      <Stack gap={2}><Button block size="lg" onClick={onWatch}>Watch it</Button><Button block variant="secondary" onClick={onTell}>Just tell me</Button></Stack>
    </Stack>
  );
}

function PutAway({ pick }: { pick: Pick }): ReactElement {
  const nav = useNav();
  const { busy, run } = useAct(pick.id);
  if (pick.nextId) {
    return <EmptyState icon="🎣" title="There's a fresh handful" body="You two have moved on from this one." action={<Button onClick={() => nav.go(`/pick/${pick.nextId}`, { replace: true })}>Show me</Button>} />;
  }
  return <EmptyState icon="🫙" title="This one was put away." body="It keeps for thirty days." action={<Button loading={busy} onClick={() => void run({ type: 'restore' })}>Bring it back</Button>} />;
}

function NothingCrossed({ pick, onAway }: { pick: Pick; onAway(): void }): ReactElement {
  const nav = useNav();
  const people = usePeople();
  const dealer = useDealer();
  const space = useSpaceId();
  const { sets } = useSets();
  const { busy, run } = useAct(pick.id);
  const [dealing, setDealing] = useState(false);
  const [seed] = useState(newId);
  const hand = dealer && freshHandful(pick, sets, `${space}:${pick.deckId ?? pick.setId}:${seed}`, dealer);
  const fresh = async (): Promise<void> => {
    if (!hand || dealing) return;
    setDealing(true);
    try {
      const r = await freshPick(people, pick, hand);
      if (typeof r === 'object') nav.go(`/pick/${r.id}`, { replace: true });
      else if (r === 'offline') toast(ERRORS.needsNet, { icon: '🌊' });
    } catch (e) {
      console.warn('us-picks:', e);
      toast(ERRORS.conflict, { icon: '🌊' });
    } finally {
      setDealing(false);
    }
  };
  return (
    <Stack gap={5}>
      <div className="grid justify-items-center gap-4 pt-6 text-center">
        <EmptyNet />
        <p className="font-display text-2xl font-semibold text-balance" role="status">{lineFor(NOTHING_CROSSED, pick.id)}</p>
      </div>
      <Stack gap={2}>
        {hand ? <Button block size="lg" loading={dealing} disabled={busy} onClick={() => void fresh()}>Fresh handful</Button>
          : <Button block size="lg" disabled={busy} onClick={() => nav.go(`/new/again/${pick.id}`)}>Try other options</Button>}
        <Button block variant="secondary" disabled={busy || dealing} onClick={() => void run({ type: 'tide-pick' })}>Let the tide pick</Button>
        <Button block variant="ghost" disabled={busy || dealing} onClick={onAway}>Put it away</Button>
      </Stack>
    </Stack>
  );
}
