// One week of Good Tides, sealed or open (spec 3.7, 4.5).
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { rng } from '@/core/gamekit';
import { Button, Card, Row, Screen, Section, Stack, confirmDialog, toast } from '@/core/ui';
import { playOtterCall } from '@/kits/pet-otter-kit';
import { REVEAL_OPENERS, SET_KEPT, SET_TUCKED } from '../content/lines';
import { roundState } from '../logic/rounds';
import { answerKey, replyKey, tidesKey } from '../logic/show';
import { isRound } from '../logic/weeks';
import { useLaunch } from '../query';
import { pearlCameHere } from '../settle';
import { noticed, saveQuietly, takeSetBack, takeSetOut, useOpenRound, useReplies, useSeenRound } from '../store';
import type { Who } from '../store';
import type { Round, SetRow } from '../types';
import { Basket } from '../ui/Basket';
import { Nothing, Waiting } from '../ui/Nothing';
import { KeptReplies, ReplyList } from '../ui/ReplyList';
import { ReplyTray, SORRY } from '../ui/ReplyTray';
import { Reveal } from '../ui/Reveal';
import { SetCards, sideOf } from '../ui/SetCards';
import { pressedSeen, wasPressed } from '../ui/pressed';
import { opensAt, weekRange } from '../ui/words';

const sorry = (): void => void toast(SORRY, { tone: 'warn' });

/** A set of mine that nobody else has read: still mine to change or take out. */
function Unread({ row, saved, fresh }: { row: SetRow; saved: boolean; fresh: boolean }): ReactNode {
  const nav = useNav();
  const own = row.mode === 'own';
  const until = opensAt(row.at);
  const takeOut = async (): Promise<void> => {
    if (!(await confirmDialog({ title: 'Take these out?', body: 'The three cards are gone after that. You can write new ones.', confirmLabel: 'Take them out', danger: true }))) return;
    takeSetOut(row).then((ok) => { if (ok) nav.go('/tides', { replace: true }); }, sorry);
  };
  return (
    <>
      <div className="flex flex-col items-center gap-2 rounded-card bg-cove-soft px-4 pb-4 pt-5 text-center">
        <Basket size={128} curl={fresh} />
        {saved && <p className="font-display text-xl font-semibold text-ink" role="status">{rng(row.id).pick(own ? SET_KEPT : SET_TUCKED)}</p>}
        <p className="font-semibold text-ink-2">{own ? 'Only on your side' : until ? `Tucked in until ${until}, or sooner` : 'These open as soon as this phone is online'}</p>
      </div>
      <Row gap={2} className="justify-center">
        <Button variant="secondary" onClick={() => nav.go(`/tides/write?edit=${row.round}`)}>Edit</Button>
        <Button variant="ghost" onClick={() => void takeOut()}>Take them out</Button>
      </Row>
    </>
  );
}

function Week({ who, round }: { who: Who; round: Round }): ReactNode {
  const nav = useNav();
  const reduced = useReducedMotion();
  const { done, carryOn } = useLaunch();
  const saved = nav.query.get('saved') === '1';
  const { pick, sets } = useOpenRound(who);
  const [seenRound, setSeenRound] = useSeenRound();
  const [again, setAgain] = useState(false);
  const mine = sets.mine.find((m) => m.round === round);
  const theirs = sets.theirs.find((t) => t.round === round);
  const state = roundState(mine, theirs);
  const { me, partner } = who;
  const name = partner?.name ?? 'Your partner';
  const canJoin = pick?.round === round;
  const [fresh] = useState(() => wasPressed(round));
  const replies = useReplies();
  const about = replies.filter((r) => r.target === mine?.id || r.target === theirs?.id).length;

  useEffect(() => {
    if (!fresh) return;
    pressedSeen(round);
    playOtterCall('hum', { memberId: me.id });
    sfx.play('place', { volume: 0.5 });
  }, [fresh, round, me.id]);
  // Looking at it is all an inbox item about it asks for.
  useEffect(() => {
    noticed(tidesKey(round), ...(mine ? [replyKey(mine.id)] : []), ...(theirs ? [answerKey(theirs.id)] : []));
  }, [round, mine, theirs, about, state]);

  const both = state === 'both-open' && mine?.set && theirs?.set ? [sideOf(who, theirs.by, theirs.set), sideOf(who, me.id, mine.set)] as const : null;
  const unseen = both !== null && round > seenRound;
  const [staging, setStaging] = useState(false);
  if (unseen && !reduced && !staging) setStaging(true); // stays up after the reveal has marked itself as seen
  useEffect(() => {
    if (unseen && reduced) saveQuietly(setSeenRound(round));
  }, [unseen, reduced, round, setSeenRound]);

  if (state === 'none') return <Nothing title="Nothing in the reeds for that week." body="" />;
  const stage = both && !reduced && (staging || again);
  const [opened, setOpened] = useState(false);
  const wait = stage && !opened; // nothing below the bundles gives away what is in them
  const takeBack = (): void => { if (mine) takeSetBack(who, mine).catch(sorry); };
  const footer = saved ? <Button block size="lg" onClick={done}>Done</Button> : canJoin && theirs && !mine ? <Button block size="lg" onClick={() => nav.go(carryOn('/tides/write'))}>{theirs.open ? 'Add mine' : 'Write mine'}</Button> : undefined;

  return (
    <Screen title="Three Good Tides" subtitle={weekRange(round)} back={saved ? done : true} footer={footer}>
      <Stack gap={6}>
        {stage ? (
          <Reveal key={again ? 'again' : 'first'} sides={both} opener={rng(round).pick(REVEAL_OPENERS)} pearl={!again && pearlCameHere(round)}
            onDone={() => { setOpened(true); if (round > seenRound) saveQuietly(setSeenRound(round)); }} />
        ) : both ? <SetCards sides={[both[1], both[0]]} /> : null}
        {both && staging && opened && !again && <p className="text-center font-semibold text-ink-2" role="status">One Pearl for the two of you.</p>}
        {both && !reduced && !stage && <Button variant="ghost" className="self-center" onClick={() => { setOpened(false); setAgain(true); }}>See it open again</Button>}

        {mine && !mine.open && <Unread row={mine} saved={saved} fresh={fresh} />}
        {!both && mine?.set && <Section className="mt-0" title="Yours"><SetCards sides={[sideOf(who, me.id, mine.set)]} unfurl={fresh} /></Section>}

        {!both && theirs?.set && <Section className="mt-0" title={`From ${name}`}><SetCards sides={[sideOf(who, theirs.by, theirs.set)]} unfurl /></Section>}
        {theirs?.locked && !mine?.open && (!mine || mine.mode === 'own') && (
          <div className="flex flex-col items-center gap-3 rounded-card bg-cove-soft px-5 py-6 text-center">
            <Basket size={148} />
            <p className="font-display text-xl font-semibold text-ink">{name} has set out three good tides.</p>
            {canJoin && <p className="text-ink-2">Yours open both.</p>}
          </div>
        )}

        {!wait && theirs?.open && partner && <ReplyTray who={who} target={theirs.id} about="tides" name={partner.name} />}
        {!wait && mine?.open && partner && <ReplyList who={who} target={mine.id} name={partner.name} />}
        <KeptReplies kept={mine?.set?.kept} name={name} />
        {!wait && mine?.open && (
          <Card variant="flat">
            <p className="text-ink-2">{name} can read your set here.</p>
            <Button className="-ml-2 mt-1" variant="ghost" size="sm" onClick={takeBack}>Take mine back</Button>
          </Card>
        )}
      </Stack>
    </Screen>
  );
}

export default function RoundView({ who, round }: { who: Who; round: string }): ReactNode {
  const { loading } = useOpenRound(who);
  if (!isRound(round)) return <Nothing title="Nothing in the reeds for that week." body="" />;
  return loading ? <Waiting title="Three Good Tides" /> : <Week key={round} who={who} round={round} />;
}
