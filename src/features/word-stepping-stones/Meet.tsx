// Meet in the Middle (spec 3.8): two trails, no turns. Everybody sees their own from the top.
import { useEffect, useState } from 'react';
import { useNav, link } from '@/core/nav';
import { useConnection, useMe, usePresence } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Badge, Button, Screen, toast } from '@/core/ui';
import { BoardBody, Chain, Controls, EntryRow, FarBank, Field, Strip, useBoard } from './Board';
import { banks, owns, t } from './copy';
import { Finish } from './Finish';
import { MODULE_ID } from './game';
import { foldTrail, joinedPath, meetProblem } from './meet';
import type { MeetDone } from './meet';
import { OfflineChip, WaterBand } from './parts';
import { MEET_SIDE_MAX } from './rules';
import { COLL, KEY, clearNotice, endMeet, markSeen, mayNudge, reportMeet, useAsked, useClearNotices, walk } from './store';
import type { MeetView, Stream } from './store';
import { Gone, Loading, Meanwhile, NudgeButton } from './Waiting';

interface Props { meet: MeetView; stream: Stream; partner: Member }

function Walking({ meet, stream, partner }: Props) {
  const nav = useNav();
  const me = useMe();
  const { online } = useConnection();
  const { at } = usePresence();
  const { id, side, data } = meet;
  const { x } = data;
  const [mineDocs, theirDocs] = side === 'n' ? [meet.near, meet.far] : [meet.far, meet.near];
  const [myBank, theirBank] = side === 'n' ? [x.start, x.target] : [x.target, x.start];
  const mine = foldTrail(mineDocs);
  const theirs = foldTrail(theirDocs);
  const theirTip = side === 'n' ? meet.now.farTip : meet.now.nearTip;
  const spent = mineDocs.length >= MEET_SIDE_MAX;
  const { met } = meet.now;
  const board = useBoard({
    thing: id, x, from: myBank, path: mine.path, steps: mine.steps, goal: theirTip, open: !spent && !met,
    lay: (w, ears) => walk(id, side, ears ? { w, e: 1 } : { w }),
    back: (ears) => walk(id, side, ears ? { b: 1, e: 1 } : { b: 1 }),
    refuse: (w) => (meetProblem(w, { myBank, theirBank, myPath: mine.path }) === 'their-bank' ? t('theirBank', { ps: owns(partner.name) }) : null),
  });
  const swim = () => {
    void endMeet(id, true).then((how) => {
      if (how === 'offline') toast('Ending this for both of you needs a connection.');
    });
  };
  const here = at?.startsWith(link(MODULE_ID, `/x/${id}`)) === true;
  const mineOwners = mine.path.map(() => me.id);
  const nameOf = (who: string) => (who === me.id ? 'you' : partner.name);
  const entry = met ? (
    <p role="status" className="rounded-card bg-good-soft px-4 py-3 text-center font-bold text-balance text-ink">{online ? 'Paws touching…' : t('meetOffline')}</p>
  ) : spent ? (
    <p role="status" className="rounded-card bg-surface-2 px-4 py-3 text-center font-bold text-balance text-ink">{t('outOfStones', { p: partner.name })}</p>
  ) : (
    <EntryRow board={board} />
  );
  return (
    <Screen title={banks(x)} subtitle="Meet in the middle" back={() => nav.go('/')} scroll={false} padded={false} actions={<OfflineChip />}>
      <BoardBody
        strip={<Strip board={board} count={<span>You {mine.steps} · {partner.name} {theirs.steps} · par {x.par}</span>} extra={here && <Badge tone="good">{partner.name} is here</Badge>} />}
        field={
          <div className="flex w-full flex-col items-center gap-2">
            <Field board={board} owners={mineOwners} nameOf={nameOf} bankLabel="Your bank" label="Your stones" entry={entry} />
            <WaterBand ripple={mine.steps + theirs.steps} className="h-9 w-full rounded-control" />
            <Chain flip from={theirBank} path={theirs.path} bankLabel={`${owns(partner.name)} bank`} owners={theirs.path.map(() => partner.id)} nameOf={nameOf} label={`${owns(partner.name)} stones`} />
            {(spent || mayNudge(meet.movedAt, meet.flags)) && !met && (
              <div className="mt-3 flex w-full flex-col gap-2">
                {spent && <Meanwhile stream={stream} except={id} len={x.len} />}
                <NudgeButton thing={id} sub={`/x/${id}`} since={meet.movedAt} flags={meet.flags} partner={partner.name} />
              </div>
            )}
          </div>
        }
        controls={
          <Controls
            board={board} onSwim={swim} keys={!spent && !met}
            far={<FarBank word={theirTip} stone={theirs.path.length > 0} label={theirs.path.length > 0 ? `${partner.name} is at` : `${owns(partner.name)} bank`} right={`Par ${x.par}`} ripple={theirs.steps} />}
          />
        }
      />
    </Screen>
  );
}

function Ended({ meet, stream, partner, done }: Props & { done: MeetDone }) {
  const nav = useNav();
  const me = useMe();
  const { id, data, flags } = meet;
  const { x, near, far } = data;
  const [fresh] = useState(flags.seenAt === undefined);
  const met = done.kind === 'met';
  useClearNotices(KEY.met(id));
  useEffect(() => {
    clearNotice(KEY.nudge(id, me.id));
    if (flags.seenAt === undefined) markSeen(id);
    if (!flags.reported) reportMeet(meet, partner);
  }, [id, flags, meet, partner, me.id]);
  const tail = [...done.farPath].reverse();
  const path = met ? joinedPath(x, done) : done.nearPath;
  const owners = [...done.nearPath.map(() => near), ...(met ? path.slice(done.nearPath.length, -1) : tail).map(() => far)];
  const note = done.kind === 'spent' ? 'Both of you ran out of stones. So close to each other, too.' : done.kind === 'swam' ? `${done.by === me.id ? 'You' : partner.name} called it a swim.` : null;
  return (
    <Screen
      title={banks(x)} subtitle="Meet in the middle" back={() => nav.go('/')} actions={<OfflineChip />}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => nav.go('/')}>{t('back')}</Button>
          <Button className="flex-1" disabled={stream.full.meet} onClick={() => nav.go(`/new?mode=meet&len=${x.len}&dist=${x.tier}`)}>Another meet</Button>
        </div>
      }
    >
      <div className="mx-auto max-w-md">
        <Finish
          thing={id} x={x} crossed={met} steps={done.total} path={path} tail={met ? undefined : tail} owners={owners} ears={done.ears}
          heading="Our crossing" partner={partner} both fresh={fresh} linkAt={met ? done.nearPath.length : undefined} note={note}
        />
      </div>
    </Screen>
  );
}

export function MeetRoute({ id, stream }: { id: string; stream: Stream }) {
  const asked = useAsked(COLL.meets);
  const me = useMe();
  const meet = stream.meets.find((m) => m.id === id);
  useClearNotices(KEY.nudge(id, me.id));
  if (stream.loading || (!meet && !asked)) return <Loading title="Meet in the middle" />;
  if (!meet || !stream.partner) return <Gone />;
  const { done } = meet.data;
  return done ? <Ended key={id} meet={meet} stream={stream} partner={stream.partner} done={done} /> : <Walking key={id} meet={meet} stream={stream} partner={stream.partner} />;
}
