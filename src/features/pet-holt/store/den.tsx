// The den's one store: every hook over the collections and the inventory, and every write (spec 4.5 to 4.8).
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { link } from '@/core/nav';
import { ConflictError, OfflineError, db, now, useCollection, useConnection, useMe, usePartner, useSpace, type Member } from '@/core/sdk';
import { activity, day, rewards, useMySetting, useNudge, useSpaceSetting } from '@/core/services';
import { toast } from '@/core/ui';
import { noteRippleEvent, useCoveSettings } from '@/kits/pet-cove-kit';
import { getItem, itemName, markInUse, useGoodsReady, useInventory, type OwnedItem } from '@/kits/pet-goods-kit';
import { useOtter } from '@/kits/pet-otter-kit';
import { S, hint } from '../content/strings';
import { flags as flagsOf, type FlagView } from '../logic/flags';
import { findBumped, liftReason, mayHop, planHop, planMove, type MoveContext, HOP_AFTER_MS, HOP_OTHER_AFTER_MS } from '../logic/moves';
import { buildState, laneCount, pieceDef, piecesIn, type PlacementRow } from '../logic/pieces';
import { ROOMS, nookKeyOf, nooksOf } from '../logic/rooms';
import type { Action, DenPiece, DenState, LiveRoom, MemberId, MoveReason, Placement, PlacementWrite, RoomKey } from '../types';
import { BUILDS, useCrates, type Crates } from './crates';
import { useLiveDen, type LiveDen } from './live';
import { hopFirst } from './gestures';
import { useAway } from './seen';
import { useSettled } from './settled';

export const PLACEMENTS = 'pet-holt.placements';
/** A claim without an answer goes back to where it was after this long (spec 4.5). */
const ANSWER_MS = 6000;
export type SoundSetting = 'off' | 'tap';

export interface Den {
  /** placements and inventory have been read at least once */
  ready: boolean;
  state: DenState;
  me: Member;
  partner: Member | null;
  spaceId: string;
  myNook: RoomKey;
  online: boolean;
  quiet: boolean;
  sound: SoundSetting;
  live: LiveDen;
  crates: Crates;
  flags: FlagView;
  tapFlag(id: string): void;
  otterName(id: MemberId): string;
  personName(id: MemberId): string;
  /** Try to do something with a piece. Returns why not, or null when it is on its way. */
  act(id: string, action: Action): MoveReason | null;
  /** Why a piece cannot be lifted in this room, or null. */
  canLift(id: string, room: RoomKey): MoveReason | null;
  hintFor(reason: MoveReason, piece: DenPiece | undefined, room: RoomKey): string;
  announce(text: string): void;
  /** Close an arranging session: feed line, first-time reward, the offer to show my partner. */
  wrapUp(): void;
  /** The newest state, for code that runs after an await. */
  peek(): DenState;
  /** A plan went up: count its arrivals and close the session. */
  noteLayout(writes: readonly PlacementWrite[]): void;
}

const DenContext = createContext<Den | null>(null);

export function useDen(): Den {
  const den = useContext(DenContext);
  if (!den) throw new Error('useDen needs a DenProvider above it');
  return den;
}

const report = (what: string) => (error: unknown) => console.warn(`[pet-holt] ${what}`, error);
const soft = (name: string) => name.toLowerCase();

export function DenProvider({ room, children }: { room: LiveRoom; children: ReactNode }) {
  const me = useMe();
  const partner = usePartner();
  const space = useSpace();
  const { online } = useConnection();
  const [cove] = useCoveSettings();
  const [sound] = useMySetting<SoundSetting>('pet-holt.sound', 'tap');
  const [showFlags] = useMySetting('pet-holt.flags', true);
  const [feedOn] = useSpaceSetting('pet-holt.feed', true);
  const myOtter = useOtter(me.id);
  const theirOtter = useOtter(partner?.id ?? '');
  const goods = useGoodsReady();
  const owned = useInventory({ owner: 'any' });
  const { docs, loading } = useCollection<Placement>(PLACEMENTS);
  const [claims, setClaims] = useState<ReadonlySet<string>>(new Set());
  /** claims the Raft was too slow to answer: the place they had before, shown until it does (null: none) */
  const [late, setLate] = useState<ReadonlyMap<string, PlacementRow | null>>(new Map());
  const settled = useSettled(PLACEMENTS);
  const ready = goods && !loading && (docs.length > 0 || settled);

  const nookIds = nooksOf(space.members).join('|');
  const nooks = useMemo(() => nooksOf(space.members), [nookIds]);
  const rows = useMemo(() => new Map<string, PlacementRow>(docs.filter((d) => d.data?.moved && d.data.room)
    .map((d) => [d.id, { id: d.id, data: d.data, rev: d.rev, pending: d.pending === true }])), [docs]);
  const shownRows = useMemo(() => withLate(rows, late), [rows, late]);
  const state = useMemo(() => buildState({ nooks, owned, rows: shownRows, claims, defOf }), [nooks, owned, shownRows, claims]);
  const live = useLiveDen(room, partner?.id ?? null);
  const crates = useCrates(me.id, space.id, owned, ready);
  const away = useAway(me.id);
  const [tapped, setTapped] = useState<ReadonlySet<string>>(new Set());
  const flags = useMemo(() => (showFlags && partner ? flagsOf(state, me.id, away, tapped) : { shown: [], more: 0 }), [showFlags, partner, state, me.id, away, tapped]);
  const [spoken, setSpoken] = useState('');
  const nudge = useNudge('pet-holt:show');

  const myNook = nookKeyOf(nooks, me.id) ?? 'west';
  const otterName = useCallback((id: MemberId) => (id === me.id ? myOtter?.name ?? me.name : theirOtter?.name ?? partner?.name ?? ''), [me, partner, myOtter?.name, theirOtter?.name]);
  const personName = useCallback((id: MemberId) => (id === me.id ? me.name : partner?.name ?? ''), [me, partner]);
  const partnerName = partner?.name ?? '';

  // the write functions read whatever is current when they run, so they keep their identity
  const latest = { state, online, held: live.held, feedOn, nudge, partner, partnerRoom: live.partnerRoom, room, myNook };
  const ref = useRef(latest);
  useLayoutEffect(() => { ref.current = latest; });
  const context = useCallback((): MoveContext => ({ me: me.id, now: now(), online: ref.current.online, held: ref.current.held }), [me.id]);

  const rowsRef = useRef(rows);
  useLayoutEffect(() => { rowsRef.current = rows; });

  /** pieces I brought into a room since the last wrap-up */
  const session = useRef(new Map<string, { to: RoomKey; at: number }>());
  const inFlight = useRef(new Set<Promise<void>>());
  const noteArrival = useCallback(({ id, next }: PlacementWrite) => {
    if ((next.room === 'nook' || next.room === 'commons') && next.arrived?.by === me.id && next.arrived.at === next.moved.at) {
      session.current.set(id, { to: next.room === 'commons' ? 'commons' : ref.current.myNook, at: next.moved.at });
    }
  }, [me.id]);
  const tag = useCallback(({ id, next }: PlacementWrite) => {
    void markInUse(id, next.room === 'nook' || next.room === 'commons' ? 'holt' : null).catch(report('could not tag the piece as in use'));
  }, []);

  const write = useCallback((change: PlacementWrite, wasShown: boolean): void => {
    noteArrival(change);
    if (change.ifRev === undefined) {
      void db.set(PLACEMENTS, change.id, change.next).catch(report('a move in my nook was refused'));
      tag(change);
      return;
    }
    setClaims((s) => new Set(s).add(change.id));
    const before = rowsRef.current.get(change.id) ?? null;
    let gaveUp = false;
    const timer = setTimeout(() => {
      gaveUp = true;
      session.current.delete(change.id);
      setLate((m) => new Map(m).set(change.id, before));
      toast(S.slow, { key: 'pet-holt', tone: 'warn' });
      setSpoken(S.slow);
    }, ANSWER_MS);
    const claim = db.set(PLACEMENTS, change.id, change.next, { ifRev: change.ifRev })
      .then(() => tag(change))
      .catch((error: unknown) => {
        session.current.delete(change.id);
        if (gaveUp && !(error instanceof ConflictError)) return; // already said
        const message = error instanceof ConflictError ? (wasShown ? S.conflictMoved(partnerName) : S.conflictFirst(partnerName)) : S.slow;
        if (!(error instanceof ConflictError) && !(error instanceof OfflineError)) report('a move was refused')(error);
        toast(message, { key: 'pet-holt', tone: 'warn' });
        setSpoken(message);
      })
      .finally(() => {
        clearTimeout(timer);
        if (gaveUp) setLate((m) => { const rest = new Map(m); rest.delete(change.id); return rest; });
        inFlight.current.delete(claim);
        setClaims((s) => { const rest = new Set(s); rest.delete(change.id); return rest; });
      });
    inFlight.current.add(claim);
  }, [noteArrival, tag, partnerName]);

  const act = useCallback((id: string, action: Action): MoveReason | null => {
    const { state: current } = ref.current;
    const planned = planMove(current, id, action, context());
    if (!planned.ok) return planned.reason;
    write(planned.write, current.pieces.get(id)?.spot !== undefined);
    return null;
  }, [context, write]);

  const canLift = useCallback((id: string, where: RoomKey) => liftReason(ref.current.state, id, where, context()), [context]);

  const hintFor = useCallback((reason: MoveReason, piece: DenPiece | undefined, where: RoomKey) => hint(reason, {
    otter: partner ? otterName(partner.id) : '', partner: partnerName,
    room: where === 'commons' ? 'commons' : 'nook', cap: ROOMS[where].cap,
  }, piece?.def.zone), [partner, otterName, partnerName]);

  /* -------------------------------------------- partner moves I watch happen -------------------------------- */
  const known = useRef<ReadonlyMap<string, PlacementRow> | null>(null);
  useEffect(() => {
    if (!ready) return;
    const before = known.current;
    known.current = rows;
    if (!before || document.visibilityState !== 'visible') return;
    for (const [id, row] of rows) {
      const was = before.get(id);
      const piece = state.pieces.get(id);
      if (!piece || was?.data.moved.at === row.data.moved.at || row.data.moved.by !== partner?.id) continue;
      if (now() - row.data.moved.at > 60_000) continue; // caught up after being at sea, not watched
      sfx.play('pop', { volume: 0.3 });
      setSpoken(`${partnerName} moved the ${piece.def.name}`);
      break;
    }
  }, [ready, rows, state, partner?.id, partnerName]);

  /* -------------------------------------------- tags that never arrived -------------------------------------- */
  const mended = useRef(false);
  useEffect(() => {
    if (!ready || !settled || !online || mended.current) return;
    mended.current = true;
    for (const item of owned) {
      const row = rows.get(item.id);
      if (!row || row.pending) continue;
      const shown = row.data.room === 'nook' || row.data.room === 'commons';
      if (shown ? item.inUse !== 'holt' : item.inUse === 'holt') void markInUse(item.id, shown ? 'holt' : null).catch(report('could not mend an in-use tag'));
    }
  }, [ready, settled, online, owned, rows]);

  /* -------------------------------------------- two things on one spot -------------------------------------- */
  const [hopTick, setHopTick] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const bumped = [...findBumped(state, 'commons'), ...findBumped(state, myNook)].filter((p) => !p.inFlight);
    if (!bumped.length) return;
    const t = now();
    const due = bumped.find((p) => mayHop(p, me.id, t));
    if (due) {
      const planned = planHop(state, due, context());
      if (!planned.ok) return;
      const mineToTell = due.doc?.moved.by === me.id;
      hopFirst(due.id);
      write(planned.write, true);
      if (mineToTell) {
        const message = S.hopped(due.def.name);
        toast(message, { key: 'pet-holt-hop' });
        setSpoken(message);
      }
      return;
    }
    const waits = bumped.map((p) => (p.doc?.moved.at ?? t) + (p.doc?.moved.by === me.id ? HOP_AFTER_MS : HOP_OTHER_AFTER_MS) - t);
    const timer = setTimeout(() => setHopTick((n) => n + 1), Math.max(60, Math.min(...waits) + 20));
    return () => clearTimeout(timer);
  }, [ready, state, myNook, me.id, context, write, hopTick, online]);

  /* -------------------------------------------- closing a session ------------------------------------------- */
  const close = useCallback(() => {
    const { state: current, feedOn: tell, partner: other, partnerRoom, nudge: wave } = ref.current;
    const arrivals = [...session.current].filter(([id, a]) => current.pieces.get(id)?.where === a.to);
    session.current = new Map();
    if (!arrivals.length) return;
    const carried = arrivals.filter(([, a]) => a.to === 'commons');
    if (carried.length && tell) {
      const first = current.pieces.get(carried[0]![0]);
      void activity.post({
        feature: 'pet-holt', icon: '🪵', link: link('pet-holt', '/room/commons'), key: `pet-holt:commons:${me.id}:${day.today()}`,
        text: carried.length === 1 && first ? S.feed.one(soft(first.def.name)) : S.feed.many(carried.length),
      }).catch(report('the feed line did not go out'));
    }
    void noteRippleEvent('decor-placed').catch(report('the ripple waits'));
    void rewards.grant({ feature: 'pet-holt', reason: S.reward, shells: 20, xp: 5, uncapped: true, key: `pet-holt:first:${me.id}` }).catch(report('the first arrangement reward waits'));
    if (piecesIn(current, 'west').length && piecesIn(current, 'east').length && piecesIn(current, 'commons').length) {
      void announceMovedIn().catch(report('the moved-in line waits'));
    }
    if (other && !partnerRoom && wave.can && document.visibilityState === 'visible') {
      const newest = arrivals.reduce((a, b) => (b[1].at > a[1].at ? b : a));
      const target = newest[1].to === 'commons' ? '/room/commons' : '/room/theirs';
      toast(S.show.ask, {
        key: 'pet-holt-show', duration: 8000,
        action: {
          label: S.show.button(other.name),
          onClick: () => void wave.send({ feature: 'pet-holt', title: S.nudge.title(otterName(me.id)), body: S.nudge.body, link: link('pet-holt', target) })
            .then((sent) => { if (sent) toast(S.show.sent(other.name), { tone: 'good' }); })
            .catch(report('the nudge did not go out')),
        },
      });
    }
  }, [me.id, otterName]);

  /** moves still waiting for their answer get it first, so nothing is announced that did not happen */
  const wrapUp = useCallback(() => {
    if (inFlight.current.size) void Promise.all([...inFlight.current]).then(close); else close();
  }, [close]);

  const wrap = useRef(wrapUp);
  useLayoutEffect(() => { wrap.current = wrapUp; });
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') wrap.current(); };
    document.addEventListener('visibilitychange', onHide);
    return () => { document.removeEventListener('visibilitychange', onHide); wrap.current(); };
  }, []);

  const tapFlag = useCallback((id: string) => setTapped((s) => (s.has(id) ? s : new Set(s).add(id))), []);
  const noteLayout = useCallback((writes: readonly PlacementWrite[]) => {
    for (const change of writes) { noteArrival(change); tag(change); }
    close();
  }, [noteArrival, tag, close]);
  const peek = useCallback(() => ref.current.state, []);

  const value = useMemo<Den>(() => ({
    ready, state, me, partner, spaceId: space.id, myNook, online, quiet: cove.quietCalls, sound, live, crates, flags,
    tapFlag, otterName, personName, act, canLift, hintFor, announce: setSpoken, wrapUp, noteLayout, peek,
  }), [ready, state, me, partner, space.id, myNook, online, cove.quietCalls, sound, live, crates, flags, tapFlag, otterName, personName, act, canLift, hintFor, wrapUp, noteLayout, peek]);

  return (
    <DenContext.Provider value={value}>
      {children}
      <div className="sr-only" role="status" aria-live="polite" data-testid="holt-says">{spoken}</div>
    </DenContext.Provider>
  );
}

/** Rows as they should be drawn while a slow answer is outstanding. */
function withLate(rows: ReadonlyMap<string, PlacementRow>, late: ReadonlyMap<string, PlacementRow | null>): ReadonlyMap<string, PlacementRow> {
  if (!late.size) return rows;
  const shown = new Map(rows);
  for (const [id, before] of late) {
    if (!rows.get(id)?.pending) continue;
    if (before) shown.set(id, before); else shown.delete(id);
  }
  return shown;
}

const defOf = (item: OwnedItem) => pieceDef(getItem(item.itemId), itemName(item.itemId, item.variant, item.meta));

/** Feed keys are only remembered for two months, so the once-per-Raft line leaves its own mark. */
async function announceMovedIn(): Promise<void> {
  await db.load(BUILDS);
  if (db.get(BUILDS, 'moved-in')) return;
  await activity.post({ feature: 'pet-holt', icon: '🪵', text: S.feed.movedIn, together: true, key: 'pet-holt:moved-in', link: link('pet-holt') });
  await db.set(BUILDS, 'moved-in', { kind: 'moved-in', at: now() });
}

export function roomIsFull(state: DenState, room: RoomKey): boolean {
  return laneCount(state, room) >= ROOMS[room].cap;
}
