// The Shared Wall: one wall, two otters, a launch each. Every launch is written down (compare-and-set) before it flies.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { celebrate, sfx } from '@/core/fx';
import { useMe, usePartner, usePresence } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMutualOptIn } from '@/core/services';
import { useNav } from '@/core/nav';
import { Avatar, Badge, Button, Card, EmptyState, PartnerGate, Screen, Switch, confirmDialog, cx, toast } from '@/core/ui';
import { otterColors } from '@/kits/arcade-board-kit';
import { ArcadeShell, useComfort, useCoopRecord, usePartnerComfort } from '@/kits/arcade-kit';
import { copy, line, myLine, theirLine, turnLine, type Find } from '../content';
import { clock } from '../data/clock';
import {
  COVER_KEY, GAME_ID, countWall, endWall, launchWall, saveChalk, settleWall, startWall, useAutoFast, useChalk, useFireMode, useSeen, useSill, useWall, useWallLog,
  type Seen, type WallView, type WriteResult,
} from '../data/store';
import { spotOf } from '../logic/aim';
import { RULES_VERSION } from '../logic/constants';
import { clamCount, toesIn } from '../logic/run';
import { FIND_EVERY, canCover, coreBefore, isJointWall, launchRight, liveChalk, mergeComfort, seatOf, type WallLaunch } from '../logic/turns';
import { otherSeat, type Seat, type WallDoc } from '../logic/types';
import { HOW_TO_STEPS, HeroStrip, ShorePicture } from '../view/art';
import { FieldSkeleton, PlaySettings, useClock, useDevHook, useLeave, useOffline } from '../view/bits';
import { Field, type FieldHandle } from '../view/Field';
import { Fact } from '../view/ShoreCard';
import type { LaunchPlan } from '../view/stage';

type SeenApi = ReturnType<typeof useSeen>;

/** Tells the player how a refused write went; true when it went through. */
function tell(result: WriteResult): boolean {
  if (result === 'ok') return true;
  toast(result === 'offline' ? copy.wall.startFailed : copy.wall.conflict, { tone: 'warn', key: 'cc-wall' });
  return false;
}

export function Wall() {
  const leave = useLeave();
  const me = useMe();
  const partner = usePartner();
  const view = useWall();
  const seen = useSeen();
  if (!partner) {
    return <Screen title={copy.wall.title} back={leave} tone="play"><div className="pt-6"><PartnerGate /></div></Screen>;
  }
  const { wall } = view;
  // What I have already watched decides whether a launch is played again, so it has to be known first.
  if ((view.loading && !wall) || (wall && !seen.known)) return <FieldSkeleton />;
  if (!wall) return <Beach view={view} me={me} partner={partner} onLeave={leave} />;
  const seat = seatOf(wall, me.id);
  if (wall.core.status === 'playing' && (wall.rulesVersion !== RULES_VERSION || seat === null)) {
    return <OtherRules view={view} wall={wall} me={me} partner={partner} strangers={seat === null} onLeave={leave} />;
  }
  return <Board key={`${wall.wallNo}.${wall.startedAt}`} view={view} wall={wall} seat={seat ?? 0} me={me} partner={partner} seen={seen} />;
}

/** Starting a wall: the one who taps goes first. If both tap, one wins and the other simply sees that wall. */
function useStart(view: WallView, me: Member, partner: Member): { busy: boolean; start: () => void } {
  const [comfort] = useComfort(GAME_ID);
  const theirs = usePartnerComfort(GAME_ID);
  const [busy, setBusy] = useState(false);
  const start = async (): Promise<void> => {
    setBusy(true);
    const result = await startWall({ view, me, partner, comfort: mergeComfort(comfort, theirs) }).finally(() => setBusy(false));
    if (result === 'offline') tell(result);
    else sfx.play('splash', { volume: 0.6 });
  };
  return { busy, start: () => void start() };
}

function Beach({ view, me, partner, onLeave }: { view: WallView; me: Member; partner: Member; onLeave: () => void }) {
  const { busy, start } = useStart(view, me, partner);
  const offline = useOffline();
  return (
    <Screen title={copy.wall.title} back={onLeave} tone="play">
      <div className="flex flex-col gap-4 pt-4">
        <HeroStrip me={me} partner={partner} />
        <EmptyState
          icon="🐚" title={copy.wall.emptyTitle} body={offline ? copy.wall.offline : copy.wall.emptyBody}
          action={<Button size="lg" loading={busy} disabled={offline} onClick={start} data-testid="cc-start">{copy.wall.start}</Button>}
        />
      </div>
    </Screen>
  );
}

function OtherRules({ view, wall, me, partner, strangers, onLeave }: {
  view: WallView; wall: WallDoc; me: Member; partner: Member; strangers: boolean; onLeave: () => void;
}) {
  const best = useCoopRecord(GAME_ID, 'wall-rows');
  const [busy, setBusy] = useState(false);
  const newer = !strangers && wall.rulesVersion > RULES_VERSION;
  const end = async (): Promise<void> => {
    setBusy(true);
    tell(await endWall(view, me, partner, best).finally(() => setBusy(false)));
  };
  return (
    <Screen title={copy.wall.title} back={onLeave} tone="play">
      <div className="pt-6" data-testid="cc-other-rules">
        <EmptyState
          icon="🐚"
          title={newer ? copy.wall.newer(partner.name) : strangers ? copy.wall.otherSeatsTitle : copy.wall.olderTitle}
          body={newer ? undefined : strangers ? copy.wall.otherSeatsBody : copy.wall.olderBody(wall.core.rows)}
          action={newer
            ? <Button onClick={() => window.location.reload()}>{copy.wall.refresh}</Button>
            : <Button loading={busy} onClick={() => void end()} data-testid="cc-end-old">{copy.wall.older}</Button>}
        />
      </div>
    </Screen>
  );
}

// ---------------------------------------------------------------- the wall itself

interface BoardProps { view: WallView; wall: WallDoc; seat: Seat; me: Member; partner: Member; seen: SeenApi }

/** Has my partner launched something here that I have not watched? */
const isNews = (wall: WallDoc, seat: Seat, seen: Seen, watched: number): boolean =>
  wall.last !== null && wall.last.seat !== seat && wall.moveNo > watched && !(seen.wallNo === wall.wallNo && seen.moveNo >= wall.moveNo);

const TURN_LINE_MS = 1700;
/** How long a refusal for want of a connection is explained; a longer gap has its own caption. */
const NO_LINE_MS = 6000;

function Board({ view, wall, seat, me, partner, seen }: BoardProps) {
  const nav = useNav();
  const presence = usePresence();
  const offline = useOffline();
  const at = useClock();
  const best = useCoopRecord(GAME_ID, 'wall-rows');
  const [comfort] = useComfort(GAME_ID);
  const [fire] = useFireMode();
  const [autoFast] = useAutoFast();
  const cover = useMutualOptIn(COVER_KEY);
  const myChalk = useChalk(me.id);
  const theirChalk = useChalk(partner.id);
  const sill = useSill();
  const { finds } = sill;
  const { walls } = useWallLog();
  const field = useRef<FieldHandle>(null);
  const [paused, setPaused] = useState(false);
  const leave = useLeave(useCallback(() => setPaused(false), []));
  const [flying, setFlying] = useState<'mine' | 'theirs' | null>(null);
  const [watched, setWatched] = useState(0);
  const [chalking, setChalking] = useState(false);
  const [showIdea, setShowIdea] = useState(true);
  const [covering, setCovering] = useState(false);
  const other = otherSeat(seat);

  // ---- the wall on screen: held back at "before" until my partner's launch has been played
  const news = isNews(wall, seat, seen.seen, watched);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a launch never changes once it is written
  const before = useMemo(() => (news ? coreBefore(wall) : null), [news, wall.moveNo, wall.wallNo]);
  /** The wall as this screen knew it before a launch of mine began, so the numbers wait for the pearls. */
  const [held, setHeld] = useState<WallDoc | null>(null);
  const shown = held ?? wall;
  const core = before ?? shown.core;
  const replaying = before !== null;
  const over = shown.core.status === 'ashore' && !replaying && flying === null;

  // ---- captions
  const [said, setSaid] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = useCallback((text: string | null, then?: () => void, afterMs = TURN_LINE_MS): void => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = then ? setTimeout(then, afterMs) : null;
    setSaid(text);
  }, []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // ---- a launch by my partner, once, whether it was waiting here or arrives while I watch
  const { remember } = seen;
  const playing = useRef(0);
  useEffect(() => {
    if (!before || flying !== null || playing.current === wall.moveNo) return;
    playing.current = wall.moveNo;
    setChalking(false);
    setCovering(false);
    say(copy.wall.replay(partner.name));
    setFlying('theirs');
    field.current?.play(before, {
      aim: wall.last!.aim, next: wall.core, points: false, flag: (wall.turn === seat ? me : partner).color, replay: true,
      ...(wall.turn === seat && wall.core.status === 'playing' ? { handTo: otterColors(me) } : {}),
      ...(washedUp(wall) ? { find: finds.at(-1)?.emoji } : {}),
    });
  }, [before, flying, wall, seat, me, partner, finds, say]);

  const mineNow = useRef<(WallLaunch & { find?: Find; last?: boolean }) | null>(null);
  const onLanded = (): void => {
    const launch = mineNow.current;
    if (launch) {
      const { outcome: o, wall: next } = launch;
      setHeld(next);
      say(myLine(next.core.seed, next.moveNo, { opened: o.opened.length, bubbles: o.bubbles, sweep: o.sweep, capped: o.capped }));
      return;
    }
    const last = wall.last!;
    const covered = last.cover ? ` ${line('theirCovered', wall.core.seed, wall.moveNo, 0, partner.name)}` : '';
    say(`${theirLine(wall.core.seed, wall.moveNo, partner.name, last)}${covered}`);
    setWatched(wall.moveNo);
    remember({ wallNo: wall.wallNo, moveNo: wall.moveNo });
  };
  const onSettled = (): void => {
    const launch = mineNow.current;
    mineNow.current = null;
    setHeld(null);
    setFlying(null);
    if (!launch || launch.ashore) return;
    const { wall: next } = launch;
    // One thought at a time: what it did, what washed up, whose turn it is.
    const whose = (): void => say(next.last?.cover ? line('cover', next.core.seed, next.moveNo, 0, partner.name) : turnLine(next.core.seed, next.moveNo, partner.name, spotOf(next.core.launchX)));
    const { find } = launch;
    if (find) timer.current = setTimeout(() => say(`${copy.wall.found(find.name)}${launch.last ? ` ${copy.wall.foundAll}` : ''}`, whose), TURN_LINE_MS);
    else timer.current = setTimeout(whose, TURN_LINE_MS);
  };

  // ---- my launch
  const right = launchRight(wall, seat, at, cover.active);
  const mayCover = !replaying && flying === null && canCover(wall, seat, at, cover.active);
  const live = !replaying && !over && (chalking || right === 'turn' || (covering && right === 'cover'));
  const noLine = (): null => {
    say(copy.wall.offline, () => say(null), NO_LINE_MS);
    return null;
  };
  const onLaunch = async (aim: number): Promise<LaunchPlan | null> => {
    if (offline) return noLine();
    setHeld(wall);
    setFlying('mine');
    const washing = sill.order[sill.raw];
    const back = (words?: string): null => {
      setHeld(null);
      setFlying(null);
      if (words) say(words);
      return null;
    };
    try {
      const { result, launch } = await launchWall({ view, me, partner, seat, aim, coverActive: cover.active, jointBest: best });
      if (result === 'offline') {
        back();
        return noLine();
      }
      if (result !== 'ok' || !launch) return back(copy.wall.conflict);
      const find = launch.found ? washing : undefined;
      mineNow.current = { ...launch, ...(find ? { find, last: sill.raw === sill.order.length - 1 } : {}) };
      setCovering(false);
      return {
        aim, next: launch.wall.core, points: false, flag: partner.color,
        ...(launch.ashore ? {} : { handTo: otterColors(partner) }),
        ...(find ? { find: find.emoji } : {}),
      };
    } catch (error) {
      back();
      throw error;
    }
  };
  const bring = async (): Promise<void> => {
    const ok = await confirmDialog({ title: copy.settings.bringTitle, body: copy.settings.bringBody(wall.core.rows), confirmLabel: copy.settings.bringYes, cancelLabel: copy.settings.bringNo });
    if (!ok) return;
    if (tell(await endWall(view, me, partner, best))) setPaused(false);
  };

  useDevHook(() => ({ core: wall.core, moveNo: wall.moveNo, wallNo: wall.wallNo, turn: wall.turn, seat, live, flying, replaying }), (aim) => field.current?.launch(aim));

  // The next wall was begun before I had seen the last one come ashore: it still counts for me.
  const earlier = walls.find((w) => w.wallNo === wall.wallNo - 1);
  const missed = earlier && seen.seen.wallNo === earlier.wallNo && !seen.seen.ended ? earlier : undefined;
  const missedNo = missed?.wallNo;
  useEffect(() => {
    if (missedNo !== undefined) countWall(missedNo);
  }, [missedNo]);

  if (over) return <EndCard view={view} wall={wall} seat={seat} me={me} partner={partner} seen={seen} onLeave={leave} />;

  // ---- what the screen says
  const myTurn = replaying ? false : shown.turn === seat;
  const idea = live && !chalking ? liveChalk(theirChalk, wall) : null;
  const ownLine = !myTurn && !chalking && flying === null ? liveChalk(myChalk, wall) : null;
  const toes = flying === null && !replaying ? toesIn(core) : 0;
  const quiet = (): string => {
    if (flying === 'mine') return '';
    if (chalking) return copy.wall.chalkHow;
    if (wall.moveNo === 0) {
      if (missed) return copy.wall.earlier(missed.rows);
      return myTurn ? copy.wall.begin : copy.wall.beginTheirs(partner.name);
    }
    if (myTurn) return copy.wall.calmTurn;
    return ownLine !== null ? copy.wall.chalkLeft(partner.name) : turnLine(wall.core.seed, wall.moveNo, partner.name, spotOf(wall.core.launchX));
  };
  const words = [offline && flying === null ? copy.wall.offline : said ?? quiet(), toes > 0 && !chalking && !offline ? line('toes', core.seed, wall.moveNo) : ''].filter(Boolean).join(' ');
  const stands = core !== before && (shown.turn === seat || covering) ? me : partner;
  const tail = myTurn ? copy.field.yours : copy.field.theirs(partner.name);

  return (
    <ArcadeShell
      saved gameId={GAME_ID} paused={paused} onPausedChange={setPaused} onQuit={leave} howTo={HOW_TO_STEPS}
      settings={(
        <PlaySettings danger={{ label: copy.settings.bring, onClick: () => void bring(), testId: 'cc-bring' }}>
          <Switch
            label={copy.settings.cover} description={cover.active ? copy.settings.coverOn : copy.settings.coverHint} value={cover.mine}
            onChange={(on) => void cover.set(on)}
          />
        </PlaySettings>
      )}
      hud={(
        <div className="flex h-12 min-w-0 items-center gap-2">
          <span className="flex flex-none items-center gap-1">
            <Avatar member={me} size={32} presence />
            <Avatar member={partner} size={32} presence mood={!myTurn && !presence.online ? 'sleepy' : undefined} />
          </span>
          <span
            role="status" data-testid="cc-turn"
            className={cx('min-w-0 truncate rounded-pill px-2.5 py-1 text-xs font-bold leading-4', myTurn && shown.core.status === 'playing' ? 'bg-tone text-tone-ink' : 'bg-surface-2 text-ink')}
          >
            {shown.core.status === 'ashore' && !replaying ? copy.field.over : myTurn ? copy.badge.mine : copy.badge.theirs(partner.name)}
          </span>
          <span className="ml-auto flex-none text-right leading-none">
            <span className="block font-display text-lg leading-tight nums" data-testid="cc-row">{copy.wall.row(core.rows)}</span>
            {best !== undefined && <span className="block text-[0.6875rem] font-bold text-ink-2 nums">{copy.wall.best(best)}</span>}
          </span>
        </div>
      )}
    >
      <div className="absolute inset-0 flex flex-col">
        <div className="flex h-11 flex-none items-center gap-2 px-3">
          <p aria-live="polite" data-testid="cc-caption" className="min-w-0 flex-1 text-balance text-center text-sm font-bold leading-tight">{words}</p>
          {chalking && <Button size="sm" variant="ghost" className="flex-none" onClick={() => setChalking(false)} data-testid="cc-chalk-stop">{copy.wall.chalkStop}</Button>}
          {idea !== null && (
            <Button size="sm" variant="secondary" className="flex-none" icon={showIdea ? Eye : EyeOff} aria-pressed={showIdea} aria-label={showIdea ? copy.wall.ideaHide : copy.wall.ideaShow} onClick={() => setShowIdea(!showIdea)} data-testid="cc-idea">
              {copy.wall.idea(partner.name)}
            </Button>
          )}
        </div>
        <Field
          ref={field} core={core} launcher={otterColors(stands)} guest={otterColors(stands === me ? partner : me)}
          comfort={comfort} live={live} paused={paused} fire={chalking ? 'button' : fire} confirmLabel={chalking ? copy.wall.chalkLeave : undefined} autoFast={autoFast}
          chalk={idea !== null && showIdea ? { aim: idea, color: partner.color, initial: initialOf(partner) } : ownLine !== null ? { aim: ownLine, color: me.color, initial: initialOf(me) } : null}
          label={copy.field.label({ row: core.rows, clams: clamCount(core), edge: toes, pearls: core.pearls, tail })}
          onLaunch={onLaunch} onLanded={onLanded} onSettled={onSettled}
          onMark={chalking ? (aim) => {
            saveChalk(me.id, wall, aim);
            sfx.play('place');
            setChalking(false);
            say(null);
          } : undefined}
        >
          {!(live && (fire === 'button' || chalking)) && (
            <div className="flex h-14 flex-none items-center justify-center gap-1.5 px-2" data-testid="cc-bar">
              {flying === 'theirs' ? (
                <Button size="sm" variant="secondary" onClick={() => field.current?.skip()} data-testid="cc-skip">{`${copy.wall.replay(partner.name)} · ${copy.wall.skip}`}</Button>
              ) : flying === 'mine' || replaying ? null : live ? (
                <p className="text-center text-sm text-ink-2">{copy.field.hint}</p>
              ) : myTurn ? null : mayCover ? (
                <div className="flex w-full items-center gap-2 rounded-card bg-tone-soft px-3 py-1" data-testid="cc-cover">
                  <p className="min-w-0 flex-1 text-sm font-bold leading-tight">{copy.wall.cover(partner.name)}</p>
                  <Button size="sm" onClick={() => setCovering(true)} disabled={offline}>{copy.wall.coverYes}</Button>
                </div>
              ) : (
                <WaitingBar onChalk={() => { say(null); setChalking(true); }} onGo={(path) => nav.go(path)} />
              )}
            </div>
          )}
        </Field>
      </div>
    </ArcadeShell>
  );
}

const initialOf = (member: Member): string => [...member.name.trim()][0]?.toUpperCase() ?? '?';

/** Did the latest launch bring this wall to another ten rows? */
const washedUp = (wall: WallDoc): boolean => wall.core.status === 'playing' && wall.core.rows > 0 && wall.core.rows % FIND_EVERY === 0;

function WaitingBar({ onChalk, onGo }: { onChalk: () => void; onGo: (path: string) => void }) {
  return (
    <div className="flex w-full items-center justify-center gap-1.5" data-testid="cc-waiting">
      <Button size="sm" variant="secondary" onClick={onChalk} data-testid="cc-chalk">{copy.wall.chalk}</Button>
      <Button size="sm" variant="ghost" onClick={() => onGo('/play/launch15')} aria-label={copy.wall.play15}>{copy.modes.launch15.short}</Button>
      <Button size="sm" variant="ghost" onClick={() => onGo('/play/endless')} aria-label={copy.wall.playEndless}>{copy.modes.endless.title}</Button>
    </div>
  );
}

// ---------------------------------------------------------------- ashore

function EndCard({ view, wall, seat, me, partner, seen, onLeave }: BoardProps & { onLeave: () => void }) {
  const nav = useNav();
  const { busy, start } = useStart(view, me, partner);
  const offline = useOffline();
  const { walls, loading } = useWallLog();
  const { finds } = useSill();
  const { core, by, clatterBy } = wall;
  const other = otherSeat(seat);
  const record = !loading && isJointWall(wall) && core.rows > 0 && walls.every((w) => w.wallNo === wall.wallNo || w.rows < core.rows);
  const count = Math.floor(core.rows / FIND_EVERY);
  const washed = count > 0 ? finds.slice(-count) : [];
  const { seen: known, remember } = seen;
  const first = !(known.wallNo > wall.wallNo || (known.wallNo === wall.wallNo && known.ended));
  const greeted = useRef(false);
  useEffect(() => {
    settleWall(wall, me);
    if (!first || greeted.current || loading) return;
    greeted.current = true;
    remember({ wallNo: wall.wallNo, moveNo: wall.moveNo, ended: true });
    if (record) celebrate('shells');
  }, [wall, me, first, record, loading, remember]);
  return (
    <Screen
      title={copy.wall.title} back={onLeave} tone="play"
      footer={(
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => nav.go('/sill')} data-testid="cc-to-sill">{copy.wall.sill}</Button>
          <Button className="flex-1" size="lg" loading={busy} disabled={offline} onClick={start} data-testid="cc-another">{copy.wall.another}</Button>
        </div>
      )}
    >
      <Card tone="play" className="mt-3 text-center" data-testid="cc-ashore">
        <ShorePicture me={me} partner={partner} />
        <p className="mt-3 font-display text-2xl text-balance">{copy.shore.title(core.rows)}</p>
        {record && <p className="mt-2"><Badge tone="shell">{copy.wall.record}</Badge></p>}
        <p className="mt-3 font-bold text-balance nums" data-testid="cc-opened">
          {copy.wall.opened(partner.name, by.opened[other])} · {copy.wall.opened(copy.wall.you, by.opened[seat])}
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-2">
          <Fact label={copy.wall.bestClatter}>
            {core.bestClatter}
            {clatterBy !== null && <span className="block font-sans text-xs font-bold text-ink-2">{clatterBy === seat ? copy.wall.byYou : copy.wall.by(partner.name)}</span>}
          </Fact>
          <Fact label={copy.wall.launches}>{core.launches}</Fact>
        </dl>
        {washed.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-bold text-ink-2">{copy.wall.finds}</p>
            <ul className="mt-1 flex flex-wrap justify-center gap-2">
              {washed.map((find) => <li key={find.id} className="rounded-control bg-surface px-3 py-1.5 text-sm font-bold"><span aria-hidden="true">{find.emoji}</span> {find.name}</li>)}
            </ul>
          </div>
        )}
      </Card>
      {offline && <p className="mt-3 text-center text-sm font-bold" role="status">{copy.wall.offline}</p>}
    </Screen>
  );
}
