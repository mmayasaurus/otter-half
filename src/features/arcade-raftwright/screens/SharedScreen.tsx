// The Shared Deck: one board, two bundles each, a placement at a time. Every write is compare-and-set.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { now, useMe, usePartner, usePresence } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { useNav } from '@/core/nav';
import { Avatar, Badge, Button, Card, OtterAvatar, PartnerGate, Screen, confirmDialog, toast } from '@/core/ui';
import { ArcadeShell, useComfort, useCoopRecord, usePartnerComfort } from '@/kits/arcade-kit';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { COMFORT_HEADER, catchUpLine, copy, line } from '../content';
import {
  GAME_ID, checkMilestones, launchSharedDeck, placeOnShared, saveMarks, settleLaunches, startSharedDeck, undoOnShared,
  useMarks, useRemembered, useSharedDeck, type SharedView, type WriteResult,
} from '../data/store';
import { bundle, turnCode } from '../logic/bundles';
import { cellsAt, unpackBoard } from '../logic/deck';
import { liveMarks, tapMark } from '../logic/marks';
import { RULES_VERSION } from '../logic/rules';
import {
  canUndoShared, isUnseenMove, launchedDeck, mergeComfort, missedLaunch, seatOf, traySplit, unsettledLaunches, whyNot,
} from '../logic/shared';
import { otherSeat, type EmoteId, type LaunchedDeck, type Seat, type SharedDeckDoc } from '../logic/types';
import { HOW_TO_STEPS, HeroStrip, LaunchedDeckPicture } from '../view/art';
import { EmoteBar } from '../view/EmoteBar';
import { EndBanner } from '../view/EndBanner';
import { Playfield, type LandedMove, type PlayfieldHandle } from '../view/Playfield';
import { Pill, PlaySettings, useArrived, useLeave, useOffline } from '../view/bits';
import { DeckSkeleton } from './PlayScreen';

/**
 * Gives me my share of every launched deck, once, whichever phone launched it: also of one I never saw because my
 * partner has already begun the next.
 */
export function useLaunchShare(deck: SharedDeckDoc | undefined): void {
  const [settled, setSettled] = useMySetting<number>('arcade-raftwright.statsDeck', 0);
  const asked = useRef(0);
  useEffect(() => {
    const owed = unsettledLaunches(deck, Math.max(settled, asked.current));
    if (owed.length === 0) return;
    asked.current = owed.at(-1)!.deckNo;
    settleLaunches(owed, setSettled);
  }, [deck, settled, setSettled]);
}

/** Tells the player how a refused write went; true when it went through. */
function tell(result: WriteResult): boolean {
  if (result === 'ok') return true;
  toast(result === 'offline' ? copy.shared.unsent : copy.shared.changed, { tone: 'warn', key: 'rw-shared' });
  return false;
}

export function SharedScreen() {
  const leave = useLeave();
  const me = useMe();
  const partner = usePartner();
  const view = useSharedDeck();
  const launchSeen = useRemembered('launchSeen', 0);
  useLaunchShare(view.deck);
  if (!me || (view.loading && !view.deck)) return <DeckSkeleton />;
  if (!partner) {
    return <Screen title={copy.shared.title} back={leave} tone="play"><div className="pt-6"><PartnerGate /></div></Screen>;
  }
  const { deck } = view;
  if (!deck || deck.core.status === 'finished') return <Harbour view={view} me={me} partner={partner} launchSeen={launchSeen} onLeave={leave} />;
  const seat = seatOf(deck, me.id);
  if (missedLaunch(deck, launchSeen.value)) {
    // The next deck was begun before I had seen this one launched: its summary comes first, once.
    if (!launchSeen.known) return <DeckSkeleton />;
    return <Missed launch={deck.prev!} me={me} partner={partner} onLeave={leave} onSeen={() => void launchSeen.remember(deck.prev!.deckNo)} />;
  }
  if (deck.rulesVersion !== RULES_VERSION || seat === null) return <OtherRules view={view} deck={deck} onLeave={leave} />;
  return <Building key={deck.deckNo} view={view} deck={deck} seat={seat} me={me} partner={partner} />;
}

// ---------------------------------------------------------------- no deck, or the last one launched

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-control bg-surface-2 px-3 py-2 text-center">
      <dt className="text-xs font-bold text-ink-2">{label}</dt>
      <dd className="font-display text-lg nums">{children}</dd>
    </div>
  );
}

/** A launch is a party on both phones: each one celebrates it the first time it shows the summary. */
function useLaunchParty(first: boolean): void {
  const calm = useCalmEffects();
  const done = useRef(false);
  useEffect(() => {
    if (!first || done.current) return;
    done.current = true;
    sfx.play('success');
    haptics.success();
    if (!calm) celebrate('stars');
  }, [first, calm]);
}

function Summary({ launch, title, me, partner }: { launch: LaunchedDeck; title: string; me: Member; partner: Member }) {
  const { facts, score } = launch;
  if (!facts) return null;
  const seat: Seat = facts.seats[1] === me.id ? 1 : 0;
  return (
    <Card tone="play" className="text-center" data-testid="rw-summary">
      <LaunchedDeckPicture board={facts.board} me={me} partner={partner} />
      <p className="mt-3 font-display text-xl">{title}</p>
      <p className="font-display text-5xl leading-tight nums" data-testid="rw-joint-score">{score.toLocaleString('en-US')}</p>
      <p className="mb-3 text-sm text-ink-2">{copy.shared.jointScore}</p>
      {facts.record && <p className="mb-3"><Badge tone="shell">{copy.shared.launchedRecord}</Badge></p>}
      <dl className="grid grid-cols-2 gap-2">
        <Fact label={copy.shared.laidBy(me.name)}>{facts.placedBy[seat]}</Fact>
        <Fact label={copy.shared.laidBy(partner.name)}>{facts.placedBy[otherSeat(seat)]}</Fact>
        <Fact label={copy.shared.sections}>⛵ {facts.lashes}</Fact>
        <Fact label={copy.shared.bestChain}>{facts.bestChain}</Fact>
      </dl>
    </Card>
  );
}

/** The launch I missed, shown before the deck that has taken its place. */
function Missed({ launch, me, partner, onLeave, onSeen }: { launch: LaunchedDeck; me: Member; partner: Member; onLeave: () => void; onSeen: () => void }) {
  useLaunchParty(true);
  return (
    <Screen title={copy.shared.title} back={onLeave} tone="play" footer={<Button block size="lg" onClick={onSeen} data-testid="rw-on">{copy.shared.toNewDeck}</Button>}>
      <div className="pt-4"><Summary launch={launch} title={copy.shared.missedTitle} me={me} partner={partner} /></div>
    </Screen>
  );
}

/** "Build another" comes up exactly where "Launch our deck" was: a double tap there must not skip the summary. */
const SUMMARY_FIRST_MS = 800;

function Harbour({ view, me, partner, launchSeen, onLeave }: {
  view: SharedView; me: Member; partner: Member; launchSeen: ReturnType<typeof useRemembered<number>>; onLeave: () => void;
}) {
  const [comfort] = useComfort(GAME_ID);
  const theirs = usePartnerComfort(GAME_ID);
  const offline = useOffline();
  const [busy, setBusy] = useState(false);
  const last = view.deck;
  const arrived = useArrived(last ? SUMMARY_FIRST_MS : 0);
  const [shownAt] = useState(() => performance.now());
  const { value: seen, known, remember } = launchSeen;
  const lastNo = last?.deckNo ?? 0;
  useLaunchParty(known && lastNo > seen);
  useEffect(() => {
    if (known && lastNo > seen) void remember(lastNo);
  }, [known, lastNo, seen, remember]);
  const start = async (): Promise<void> => {
    setBusy(true);
    if (lastNo > seen) void remember(lastNo);
    // Both tapped at once: the other deck simply appears, so only a missing connection needs a word.
    const result = await startSharedDeck({ current: view, me, partner, comfort: mergeComfort(comfort, theirs) }).finally(() => setBusy(false));
    if (result === 'offline') toast(copy.shared.startFailed, { tone: 'warn', key: 'rw-shared' });
    else sfx.play('splash');
  };
  // By the time of the tap itself: a busy phone may handle the second half of a double tap late.
  const press = (event: MouseEvent): void => {
    if (last && event.timeStamp - shownAt < SUMMARY_FIRST_MS) return;
    void start();
  };
  return (
    <Screen
      title={copy.shared.title} back={onLeave} tone="play"
      footer={<Button block size="lg" loading={busy} disabled={offline || !arrived} onClick={press} data-testid="rw-start">{last ? copy.shared.another : copy.shared.start}</Button>}
    >
      <div className="flex flex-col gap-4 pt-4" data-testid="rw-harbour">
        {last ? <Summary launch={launchedDeck(last)} title={copy.shared.launchedTitle} me={me} partner={partner} /> : <HeroStrip me={me} partner={partner} />}
        {!last && <p className="text-balance text-center text-lg">{copy.shared.intro}</p>}
        <p className="text-center text-sm text-ink-2">{copy.shared.comfortRule(COMFORT_HEADER[mergeComfort(comfort, theirs)])}</p>
        {offline && <p className="text-center text-sm font-bold" role="status">{copy.shared.offline}</p>}
      </div>
    </Screen>
  );
}

// ---------------------------------------------------------------- a deck from other rules

function OtherRules({ view, deck, onLeave }: { view: SharedView; deck: SharedDeckDoc; onLeave: () => void }) {
  const best = useCoopRecord(GAME_ID, 'shared-deck');
  const [busy, setBusy] = useState(false);
  const newer = deck.rulesVersion > RULES_VERSION;
  const launch = async (): Promise<void> => {
    setBusy(true);
    tell(await launchSharedDeck(view, best).finally(() => setBusy(false)));
  };
  return (
    <Screen title={copy.shared.title} back={onLeave} tone="play">
      <Card className="mt-6 flex flex-col items-center gap-4 text-center">
        <p className="font-display text-xl">{newer ? copy.shared.newer : copy.shared.older}</p>
        <p className="font-bold nums">{copy.play.points(deck.core.score)}</p>
        {newer
          ? <Button onClick={() => window.location.reload()}>{copy.shared.reload}</Button>
          : <Button loading={busy} onClick={() => void launch()} data-testid="rw-launch-old">{copy.shared.olderLaunch}</Button>}
      </Card>
    </Screen>
  );
}

// ---------------------------------------------------------------- the deck itself

interface Seen {
  deckNo: number;
  moveNo: number;
}
const NOTHING_SEEN: Seen = { deckNo: 0, moveNo: 0 };

/** What the playfield needs to show the deck's latest placement again. */
function replayOf(deck: SharedDeckDoc, name?: string): LandedMove | null {
  const { last, undo, core } = deck;
  if (last?.kind !== 'place' || !undo) return null;
  return {
    before: unpackBoard(undo.core.board), code: last.code, col: last.col, row: last.row, cells: cellsAt(last.code, last.col, last.row),
    rows: last.rows, cols: last.cols, points: last.points, lash: last.lash, chain: core.chain, swapped: core.swaps > undo.core.swaps,
    clearSailing: last.rows.length + last.cols.length > 0 && unpackBoard(core.board).every((c) => c === 0),
    drop: name !== undefined,
    caption: name === undefined ? undefined
      : catchUpLine(name, bundle(last.code).name, { rows: last.rows.length, cols: last.cols.length, chain: core.chain }),
  };
}

function Building({ view, deck, seat, me, partner }: { view: SharedView; deck: SharedDeckDoc; seat: Seat; me: Member; partner: Member }) {
  const nav = useNav();
  const calm = useCalmEffects();
  const offline = useOffline();
  const presence = usePresence();
  const best = useCoopRecord(GAME_ID, 'shared-deck');
  const [armed, setArmed] = useMySetting<EmoteId>('arcade-raftwright.armed', 'paw');
  const { value: seen, known: seenKnown, remember: setSeen } = useRemembered<Seen>('sharedSeen', NOTHING_SEEN);
  const [paused, setPaused] = useState(false);
  const leave = useLeave(useCallback(() => setPaused(false), []));
  const [busy, setBusy] = useState(false);
  const field = useRef<PlayfieldHandle>(null);
  const { core } = deck;
  const other = otherSeat(seat);
  const myTurn = deck.turn === seat;
  const stuck = core.status === 'stuck';

  // Calm: a bundle is turned only on this phone until it is laid.
  const [turned, setTurned] = useState<{ moveNo: number; codes: Record<number, number> }>({ moveNo: deck.moveNo, codes: {} });
  const mine = turned.moveNo === deck.moveNo ? turned.codes : {};
  const codes = core.tray.map((s, i) => (s ? mine[i] ?? s.code : null));

  // ---- both partners' placements are shown by the same path: a new move number
  const opened = useRef(deck.moveNo);
  const shown = useRef<number | null>(null);
  useEffect(() => {
    const before = shown.current ?? (deck.moveNo > opened.current ? opened.current : null);
    // Nothing has moved since I came: whether to replay the latest move has to wait for what I have already seen.
    if (before === null && !seenKnown) return undefined;
    shown.current = deck.moveNo;
    const { last } = deck;
    if (!last || last.moveNo !== deck.moveNo) return undefined;
    if (before === null) {
      if (!isUnseenMove(deck, seat, seen)) return undefined;
      const timer = setTimeout(() => {
        const move = replayOf(deck, partner.name);
        if (move) field.current?.land(move);
        void setSeen({ deckNo: deck.deckNo, moveNo: deck.moveNo });
      }, 450);
      return () => {
        clearTimeout(timer);
        // Something newer arrived first: leave the rest to that change.
        if (shown.current === deck.moveNo) shown.current = null;
      };
    }
    if (deck.moveNo <= before) return undefined; // my write was refused and rolled back
    if (last.kind === 'undo') {
      if (last.seat !== seat) toast(copy.shared.tookBack(partner.name), { key: 'rw-undo' });
    } else {
      const move = replayOf(deck, last.seat === seat ? undefined : partner.name);
      if (move) field.current?.land(move);
    }
    if (last.seat !== seat) void setSeen({ deckNo: deck.deckNo, moveNo: deck.moveNo });
    return undefined;
    // `seen` only matters on the first look; a new move number is what drives this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.moveNo, seenKnown]);

  useEffect(() => checkMilestones((n) => toast(copy.fleet.milestoneToast(n), { icon: '🛶', tone: 'good', key: 'rw-fleet' })), [deck.moveNo]);

  // ---- emotes
  const owners = useMarks(deck);
  const board = useMemo(() => unpackBoard(core.board), [core.board]);
  const marks = useMemo(() => owners.flatMap((owner) => liveMarks(owner, deck, board))
    .map((m) => ({ cell: m.cell, e: m.e, author: m.seat === seat ? me : partner })), [owners, deck, board, seat, me, partner]);
  const emote = (cell: number): void => {
    const change = tapMark(owners[seat]!, deck, board, cell, armed, now());
    if (!change) return;
    saveMarks(me.id, change.doc);
    sfx.play(change.change === 'removed' ? 'tick' : 'pop');
    haptics.light();
  };

  // ---- moves
  const place = async (slot: number, col: number, row: number, code: number): Promise<void> => {
    if (busy || whyNot(deck, seat, slot)) return;
    if (offline) {
      tell('offline');
      return;
    }
    setBusy(true);
    const held = core.tray[slot]!;
    const { result, next } = await placeOnShared({
      view, me, partner, seat, slot, col, row, marks: owners, ...(code === held.code ? {} : { asCode: code }),
    }).finally(() => setBusy(false));
    if (tell(result) && next?.turn === seat && next.core.tray.some((s) => s?.owner === other)) {
      // Said on the deck, under the line about the bundle itself: a toast would cover whose turn it is.
      setTimeout(() => field.current?.say(copy.shared.keepTurn(partner.name)), 1200);
    }
  };
  const undo = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    tell(await undoOnShared(view, me, partner, seat).finally(() => setBusy(false)));
  };
  const launch = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    tell(await launchSharedDeck(view, best).finally(() => setBusy(false)));
  };
  const launchNow = async (): Promise<void> => {
    const ok = await confirmDialog({
      title: copy.settings.launchTitle, body: copy.settings.launchBody(core.score), confirmLabel: copy.settings.launchYes, cancelLabel: copy.settings.launchNo,
    });
    if (ok) await launch();
  };
  const blocked = (slot: number): void => {
    if (core.tray[slot]?.owner !== seat) field.current?.say(line('theirs', core.seed, slot, partner.name));
    else if (!myTurn && !stuck) field.current?.say(line('notMine', core.seed, deck.moveNo, partner.name));
  };

  const waiting = !myTurn && !stuck;
  // Used bundles leave a gap where they were, so nothing jumps: each seat always keeps its two places.
  const places = traySplit(core, seat);

  return (
    <ArcadeShell
      saved gameId={GAME_ID} paused={paused} onPausedChange={setPaused} onQuit={leave} howTo={HOW_TO_STEPS}
      settings={<PlaySettings note={copy.settings.sharedComfortNote} danger={{ label: copy.settings.launchNow, onClick: () => void launchNow() }} />}
      hud={(
        <div className="flex h-12 min-w-0 items-center gap-2">
          <span className="flex flex-none items-center gap-1">
            <Avatar member={me} size={32} presence />
            <Avatar member={partner} size={32} presence mood={waiting && !presence.online ? 'sleepy' : undefined} />
          </span>
          <span role="status" data-testid="rw-turn" className="min-w-0 truncate">
            <Pill tone={myTurn ? 'live' : 'plain'}>{stuck ? copy.shared.fullPill : myTurn ? copy.shared.mineTurn : copy.shared.theirTurn(partner.name)}</Pill>
          </span>
          <span className="ml-auto flex-none text-right leading-none">
            <span className="block text-[0.625rem] font-extrabold tracking-wide text-ink-2">{copy.shared.jointScore}</span>
            <span className="font-display text-lg leading-tight nums" data-testid="rw-score">{core.score.toLocaleString('en-US')}</span>
          </span>
        </div>
      )}
    >
      <div className="absolute inset-0 flex flex-col">
        <div className="flex h-7 flex-none items-center gap-1.5 overflow-hidden whitespace-nowrap px-3 text-xs font-bold text-ink-2" data-testid="rw-info">
          {core.chain > 0 && <Pill tone="live">{copy.play.chain(core.chain)}</Pill>}
          <Pill><span aria-label={copy.play.sections(core.lashes)}>⛵ {core.lashes}</span></Pill>
          <span className="nums">{best === undefined ? '' : copy.shared.jointBest(best)}</span>
          <span className="ml-auto truncate">{COMFORT_HEADER[deck.comfort]}</span>
        </div>
        {offline && <p className="flex-none bg-warn-soft px-3 py-1.5 text-center text-xs font-bold" role="status" data-testid="rw-offline">{copy.shared.offline}</p>}
        <div className="relative min-h-0 flex-1">
          <Playfield
            ref={field} core={core} codes={codes} mine={places.mine} theirs={places.theirs} partner={partner}
            live={myTurn && core.status === 'playing' && !paused && !busy}
            onPlace={(slot, col, row, code) => void place(slot, col, row, code)}
            onTurn={(slot) => setTurned({ moveNo: deck.moveNo, codes: { ...mine, [slot]: turnCode(codes[slot]!) } })}
            onBlocked={blocked} marks={marks} onCell={emote}
            onUndo={canUndoShared(deck, seat) && !busy && !stuck ? () => void undo() : undefined} undoLabel={copy.play.takeBack}
            middle={<EmoteBar armed={armed} onArm={setArmed} />}
            strip={waiting ? (
              <span className="flex min-w-0 flex-1 items-center gap-1.5" role="group" aria-label={copy.shared.wait(partner.name)} data-testid="rw-waiting">
                <OtterAvatar look={partner.otter} size={30} mood={presence.online ? 'calm' : 'sleepy'} animated={!calm} />
                <Button size="sm" variant="secondary" onClick={() => nav.go('/play/deck20')} aria-label={copy.shared.playDeck20}>{copy.modes.deck20.title}</Button>
                <Button size="sm" variant="ghost" onClick={() => nav.go('/play/endless')} aria-label={copy.shared.playEndless}>{copy.modes.endless.title}</Button>
              </span>
            ) : undefined}
            banner={stuck ? (
              <EndBanner
                title={line('sharedFull', core.seed, core.placed)} score={core.score} action={copy.shared.launch} busy={busy}
                onAction={() => void launch()} onUndo={canUndoShared(deck, seat) ? () => void undo() : undefined}
              />
            ) : undefined}
          />
        </div>
      </div>
    </ArcadeShell>
  );
}
