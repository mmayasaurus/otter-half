// Versus (spec 3.5): ready, crossing, waiting, reveal. Which one shows follows from the stored documents alone.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Gift } from 'lucide-react';
import { celebrate, haptics, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useMe } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Badge, Button, Card, Screen, confirmDialog } from '@/core/ui';
import { SealedRevealCard, SealedWaiting, useSealedRound } from '@/kits/word-duo-kit';
import type { VerdictTone } from '@/kits/word-duo-kit';
import type { Word } from '@/kits/word-kit';
import { BoardBody, Controls, Field, Strip, useBoard } from './Board';
import { banks, count, owns, t, verdictLine } from './copy';
import { Finish, OtterWay, Shortcut } from './Finish';
import { MODULE_ID } from './game';
import { useReceiving, useTossing } from './gifts';
import { GradeBadge, HelpBadges, OfflineChip, Route } from './parts';
import { PUT_AWAY_MS, formatMs, gradeOf } from './rules';
import type { Run, VersusOutcome, VersusResult } from './rules';
import { KEY, markSeen, putAway, reportRound, stepStored, useAsked, useClearNotices, versusRunId, COLL } from './store';
import type { RoundView, Stream } from './store';
import { Gone, Loading, NudgeButton, useMeanwhile } from './Waiting';

interface Props { round: RoundView; stream: Stream; partner: Member }

const TITLE = 'Versus';

function Ready({ round, partner, onStart }: { round: RoundView; partner: Member; onStart: () => void }) {
  const nav = useNav();
  const { x, clock } = round.data;
  return (
    <Screen title={TITLE} subtitle={`You and ${partner.name}`} back={() => nav.go('/')} actions={<OfflineChip />}>
      <Card className="mx-auto flex max-w-md flex-col items-center gap-3 text-center">
        <span className="text-5xl" aria-hidden="true">🪨</span>
        <p className="nums font-display text-2xl font-bold text-ink">{x.len} letters · par {x.par}</p>
        <Badge icon={clock ? '⏱️' : '🌿'}>{clock ? 'Clock counts' : 'No clock'}</Badge>
        <p className="text-balance text-ink-2">{t('secret')}{clock ? ' So does the clock.' : ''}</p>
        <Button size="lg" block onClick={onStart}>Start crossing</Button>
      </Card>
    </Screen>
  );
}

function Stopwatch({ since }: { since: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="text-sm font-bold text-ink-2" role="timer" aria-label="Time so far">{formatMs(now() - since)}</span>;
}

/** The stones my partner has tossed, and asking for one. Shared with written crossings. */
export function GiftButton({ onUse, waiting, partner }: { onUse: () => void; waiting: number; partner: string }) {
  if (waiting === 0) return null;
  return <Button size="sm" icon={Gift} onClick={onUse}>{t('useStone', { ps: owns(partner) })}</Button>;
}

function Crossing({ round, run, partner }: { round: RoundView; run: Run; partner: Member }) {
  const nav = useNav();
  const letter = round.runLetter;
  const { x, clock } = round.data;
  const act = (action: Parameters<typeof stepStored>[1]) => void stepStored(versusRunId(round.id, letter), action, x);
  // Whether they have finished is known here; how it went is not, and is never shown.
  const gifts = useReceiving('v', round.id, round.sealed.theirDone, round.flags);
  const board = useBoard({
    thing: round.id, x, from: x.start, path: run.path, steps: run.steps, goal: x.target, open: run.end === null,
    lay: (w, ears) => act({ t: 'lay', w, at: now(), ears }),
    back: (ears) => act({ t: 'back', at: now(), ears }),
  });
  return (
    <Screen title={banks(x)} subtitle={`Versus ${partner.name}`} back={() => nav.go('/')} scroll={false} padded={false} actions={<OfflineChip />}>
      <BoardBody
        strip={<Strip board={board} extra={clock && run.startedAt !== null && <Stopwatch since={run.startedAt} />} help={gifts.canAsk && <Button variant="secondary" block onClick={gifts.ask}>Ask {partner.name} for a stone</Button>} />}
        field={<Field board={board} />}
        controls={
          <Controls
            board={board} onSwim={() => act({ t: 'swim', at: now() })}
            extras={<GiftButton waiting={gifts.waiting} partner={partner.name} onUse={() => gifts.use(board, (w) => act({ t: 'lay', w, at: now(), ears: board.ears, gift: true }))} />}
          />
        }
      />
    </Screen>
  );
}

function MyFinish({ round, mine, partner, fresh, note }: { round: RoundView; mine: VersusResult; partner: Member; fresh: boolean; note?: string }) {
  return (
    <Finish
      thing={round.id} x={round.data.x} crossed={mine.crossed} steps={mine.steps} path={mine.path} ears={mine.ears} gifts={mine.gifts}
      heading="Your crossing" partner={partner} fresh={fresh} note={note}
    />
  );
}

function Waiting({ round, stream, partner, mine, fresh }: Props & { mine: VersusResult; fresh: boolean }) {
  const nav = useNav();
  const { x } = round.data;
  const { left, toss } = useTossing('v', round.id);
  const actions = useMeanwhile(stream, round.id, x.len);
  const since = mine.endedAt || round.at;
  const away = async () => {
    const ok = await confirmDialog({ title: 'Put this one away?', body: `${partner.name} will not be able to finish it, and there will be no reveal.`, confirmLabel: 'Put away', cancelLabel: 'Keep waiting' });
    if (ok) putAway(round);
  };
  return (
    <Screen title={banks(x)} subtitle={t('sealed', { p: partner.name })} back={() => nav.go('/')} actions={<OfflineChip />}>
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <SealedWaiting round={{ ...round.sealed, phase: 'waiting', myDone: true }} moduleId={MODULE_ID} actions={actions} mine={<MyFinish round={round} mine={mine} partner={partner} fresh={fresh} />} />
        <div className="flex flex-col gap-2">
          {left > 0 && <Button variant="secondary" block icon="🪨" onClick={toss}>Toss {partner.name} a stone</Button>}
          <NudgeButton thing={round.id} sub={`/v/${round.id}`} since={since} flags={round.flags} partner={partner.name} />
          {now() - since >= PUT_AWAY_MS && <Button variant="ghost" onClick={() => void away()}>{t('putAway')}</Button>}
        </div>
      </div>
    </Screen>
  );
}

const TONES: Record<VersusOutcome['kind'], VerdictTone> = { win: 'win', 'in-step': 'draw', 'both-swam': 'neutral' };

/** Mounted by the reveal card at the moment of the verdict: the right time to say that it has been watched. */
function Verdict({ children, outcome, quiet, onShown }: { children: ReactNode; outcome: VersusOutcome; quiet: boolean; onShown: () => void }) {
  useEffect(() => {
    onShown();
    if (quiet) return;
    if (outcome.kind === 'win' && outcome.winner === 'me') celebrate('stars');
    if (outcome.kind !== 'both-swam') haptics.success();
    // Once per appearance: the card mounts this exactly when the verdict drops in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return children;
}

function Column({ round, result, twins, partner, play }: { round: RoundView; result: VersusResult; twins: ReadonlySet<Word>; partner: string; play: boolean }) {
  const { x } = round.data;
  return (
    <div className="flex w-full flex-1 flex-col items-center gap-2">
      <Route start={x.start} path={result.path} target={x.target} twins={twins} play={play} />
      <div className="mt-auto flex flex-col items-center gap-1.5 pt-1">
        <GradeBadge grade={gradeOf(result.steps, x.par, result.crossed)} />
        <p className="nums text-sm font-bold text-balance text-ink">
          {[count(result.steps, 'step'), result.backs > 0 && count(result.backs, 'back'), formatMs(result.ms)].filter(Boolean).join(' · ')}
        </p>
        <HelpBadges ears={result.ears} gifts={result.gifts} partner={partner} />
      </div>
    </div>
  );
}

function Reveal({ round, stream, partner, mine, theirs, outcome }: Props & { mine: VersusResult; theirs: VersusResult; outcome: VersusOutcome }) {
  const nav = useNav();
  const me = useMe();
  const still = useReducedMotion();
  const { markSeen: markKit } = useSealedRound<VersusResult>(MODULE_ID, round.id);
  const [instant] = useState(round.flags.seenAt !== undefined);
  const { x } = round.data;
  const [twins] = useState(() => new Set(mine.path.filter((w) => theirs.path.includes(w))));
  const tone = outcome.kind === 'win' && outcome.winner === 'them' ? 'loss' : TONES[outcome.kind];
  const shown = () => {
    markKit();
    if (round.flags.seenAt === undefined) markSeen(round.id);
    if (!round.flags.reported) reportRound(round);
  };
  const play = !instant && !still;
  return (
    <Screen title="The reveal" subtitle={`${x.len} letters · par ${x.par}`} back={() => nav.go('/')} actions={<OfflineChip />}>
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <SealedRevealCard
          title={banks(x)} instant={instant} verdictTone={tone} onDone={() => nav.go('/')}
          left={<Column round={round} result={mine} twins={twins} partner={partner.name} play={play} />}
          right={<Column round={round} result={theirs} twins={twins} partner={me.name} play={play} />}
          verdict={<Verdict outcome={outcome} quiet={instant} onShown={shown}>{verdictLine(round.id, outcome, partner.name)}</Verdict>}
          footer={
            <Button variant="secondary" size="lg" block disabled={stream.full.versus} onClick={() => nav.go(`/new?mode=versus&len=${x.len}&dist=${x.tier}`)}>Another Versus</Button>
          }
        />
        <Card className="flex flex-col items-center gap-2">
          <h3 className="font-bold text-ink-2">{t('otterRoute')}</h3>
          <div className="w-44"><OtterWay x={x} /></div>
          <Shortcut x={x} />
        </Card>
      </div>
    </Screen>
  );
}

/** Put away by them while I was still on the stones. */
function Lost({ round, partner }: { round: RoundView; partner: Member }) {
  const nav = useNav();
  const { x } = round.data;
  return (
    <Screen title={banks(x)} back={() => nav.go('/')} actions={<OfflineChip />}>
      <Card className="mx-auto flex max-w-md flex-col items-center gap-3 text-center">
        <span className="text-4xl" aria-hidden="true">🍃</span>
        <p className="font-bold text-balance text-ink">{t('putAwayOnYou', { p: partner.name })}</p>
        <h3 className="text-sm font-bold text-ink-2">{t('otterRoute')}</h3>
        <div className="w-44"><OtterWay x={x} /></div>
        <Shortcut x={x} />
        <Button block onClick={() => nav.go(`/new?mode=versus&len=${x.len}&dist=${x.tier}`)}>Start a fresh one</Button>
      </Card>
    </Screen>
  );
}

function Round({ round, stream, partner }: Props) {
  const nav = useNav();
  const me = useMe();
  const { state, mine, run, sealed, outcome, data } = round;
  // My own ending is played when I watched it happen; found on arrival, it is simply there.
  const [arrived] = useState(mine === null);
  useClearNotices(KEY.nudge(round.id, me.id), KEY.ask(`v.${round.id}`, me.id));
  if (state === 'reveal' && sealed.mine && sealed.theirs && outcome) return <Reveal round={round} stream={stream} partner={partner} mine={sealed.mine} theirs={sealed.theirs} outcome={outcome} />;
  if (state === 'lost') return <Lost round={round} partner={partner} />;
  if (state === 'away' && mine) {
    return (
      <Screen title={banks(data.x)} back={() => nav.go('/')} actions={<OfflineChip />}>
        <div className="mx-auto flex max-w-md flex-col gap-4">
          <MyFinish round={round} mine={mine} partner={partner} fresh={false} note={t('putAwayNote', { p: partner.name })} />
          <Button variant="secondary" block onClick={() => nav.go('/')}>{t('back')}</Button>
        </div>
      </Screen>
    );
  }
  if (mine) return <Waiting round={round} stream={stream} partner={partner} mine={mine} fresh={arrived} />;
  if (run) return <Crossing round={round} run={run} partner={partner} />;
  return <Ready round={round} partner={partner} onStart={() => void stepStored(versusRunId(round.id, round.runLetter), { t: 'start', at: now() }, data.x)} />;
}

export function Versus({ id, stream }: { id: string; stream: Stream }) {
  const asked = useAsked(COLL.rounds);
  const round = stream.rounds.find((r) => r.id === id);
  if (stream.loading || (!round && (!asked || stream.roundDocs.some((d) => d.id === id)))) return <Loading title={TITLE} />;
  if (!round || !stream.partner) return <Gone />;
  return <Round key={id} round={round} stream={stream} partner={stream.partner} />;
}
