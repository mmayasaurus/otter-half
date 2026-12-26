// Today: what is on the tide, ticked with one thumb.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Archive, ChevronDown, ExternalLink, Lightbulb, PenLine, Plus, Search, Undo2, Waves } from 'lucide-react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, Chip, Fab, IconButton, ListRow, Menu, Screen, Section, Sheet, Skeleton, Stack, cx, toast } from '@/core/ui';
import type { MenuProps } from '@/core/ui';
import { archiveCareItem, saveCareItem, useLowTide, useShareDefault } from '@/kits/pet-cove-kit';
import type { CareItem, CareResult } from '@/kits/pet-cove-kit';
import { Otter, usePartnerOtter } from '@/kits/pet-otter-kit';
import { NOT_SAVED, saveProblem, useGoalActions } from '../actions';
import type { GoalActions } from '../actions';
import { CatchStrip } from '../components/CatchStrip';
import type { Dive } from '../components/CatchStrip';
import { FinishLineCheer, RibbonGlyph } from '../components/FinishLineCheer';
import { GoalRow } from '../components/GoalRow';
import { LowTidePanel } from '../components/LowTidePanel';
import { DEFAULT_ICON } from '../content/areas';
import { BELLY_LINES, INVITATIONS, TICK_LINES, TINY_LINES, pick } from '../content/copy';
import type { GoalIdea } from '../content/ideas';
import { findGoal, useForageDay, useForageUi, useIdeas, useNowUntil, useReady } from '../hooks';
import type { ForageDay } from '../hooks';
import { formatLong } from '../logic/dates';
import { draftFromIdea } from '../logic/ideas';
import { launchLabel, parseLink, returnPath, withReturn } from '../logic/launch';
import { itemInputFromDraft } from '../logic/schedule';
import { MOVED_MS, STEADY_MS, rowsMoved, sameOrder, steadyOrder } from '../logic/steady';
import { GROUP_LABELS, GROUP_ORDER, canSetAside, entriesFor, finishedOnce, focusGroup, partOfDay, rowStateText } from '../logic/today';
import type { GroupId, TodayRowView, TodayView, WheneverRowView } from '../logic/today';
import { sweepPauses } from '../pauses';
import { ribbonFor, useRibbons } from '../ribbons';
import type { Ribbon } from '../ribbons';

/** Above this many open rows, one line reminds you that tiny versions exist. */
const BIG_HAUL = 9;

export default function Today(): ReactNode {
  const nav = useNav();
  const day = useForageDay();
  const { view, today, active } = day;
  const ready = useReady();
  const lowTide = useLowTide().on;
  const [ui, patchUi] = useForageUi();
  const reduced = useReducedMotion();
  const [peeking, setPeeking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [dive, setDive] = useState<Dive | null>(null);
  const [belly, setBelly] = useState<string | null>(null);
  const lastTick = useRef(-Infinity);

  const onTick = useCallback((result: CareResult) => {
    lastTick.current = performance.now();
    const tiny = result.entry.tiny === true;
    setDive({ id: result.entry.id, tiny, line: pick(tiny ? TINY_LINES : TICK_LINES, result.entry.id) });
  }, []);
  const actions = useGoalActions(onTick);

  // Belly full: the last open row was ticked here, just now. Once a day, never in Low Tide. The list can fill a moment
  // before or after the tick reports back, so the two only have to be close together.
  const filledAt = useRef<number | null>(view.allDueDone ? -Infinity : null);
  const bellyTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => bellyTimers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (!view.allDueDone) {
      filledAt.current = null;
      bellyTimers.current.forEach(clearTimeout);
      setBelly(null);
      return;
    }
    filledAt.current ??= performance.now();
    const byThisTick = Math.abs(filledAt.current - lastTick.current) <= 4000;
    if (lowTide || !byThisTick) return;
    if (ui.fullHaulDay === today || ui.celebrateFullHaul === false) return;
    patchUi({ fullHaulDay: today });
    bellyTimers.current = [
      setTimeout(() => {
        setBelly(pick(BELLY_LINES, today));
        if (!reduced) celebrate('shells');
        sfx.play('success');
        haptics.success();
      }, 900),
      setTimeout(() => setBelly(null), 9000),
    ];
  }, [view.allDueDone, dive, lowTide, today, ui.fullHaulDay, ui.celebrateFullHaul, patchUi, reduced]);

  // One-off goals finished on an earlier day are tucked away without a word.
  const swept = useRef(new Set<string>());
  useEffect(() => {
    if (!ready) return;
    for (const item of finishedOnce(day.all, day.recent, today)) {
      if (swept.current.has(item.id)) continue;
      swept.current.add(item.id);
      archiveCareItem(item.id).catch((error: unknown) => console.warn('[pet-goals] a finished goal was not tucked away', error));
    }
  }, [ready, day.all, day.recent, today]);

  useEffect(() => {
    if (ready) sweepPauses(today).catch((error: unknown) => console.warn('[pet-goals] old pauses were not swept', error));
  }, [ready, today]);

  // Decided when it first applies and kept for this visit, so it neither flickers nor comes twice a day.
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!ready || lowTide || hint || view.openCount <= BIG_HAUL || ui.hintDay === today) return;
    setHint(true);
    patchUi({ hintDay: today });
  }, [ready, lowTide, hint, view.openCount, ui.hintDay, today, patchUi]);

  const empty = active.length === 0 && view.openCount === 0 && view.gathered === 0 && !hasRows(view);
  const part = partOfDay(new Date(now()).getHours());
  const asleep = lowTide && !peeking;

  return (
    <Screen title="Forage" subtitle={formatLong(today)}
      actions={<>
        <IconButton label="Goal ideas" icon={Lightbulb} onClick={() => nav.go('/ideas')} />
        <Menu label="More" items={[{ label: 'Tucked away', icon: Archive, onSelect: () => nav.go('/tucked') }]} />
      </>}>
      {empty && !ready ? <LoadingRows /> : asleep ? (
        <LowTidePanel memberId={day.meId} today={today} entriesToday={day.entriesToday} onPeek={() => setPeeking(true)} />
      ) : empty ? <FirstRun day={day} /> : (
        <div className={cx(lowTide && 'opacity-85')}>
          <CatchStrip memberId={day.meId} finds={view.finds} invitation={lowTide ? 'Just looking. Nothing is waiting.' : pick(INVITATIONS[part], today)} dive={dive} belly={belly} />
          {hint && <p className="mt-3 rounded-control bg-cove-soft px-3 py-2 text-sm text-ink">A big haul today. Long-press any of them for the tiny version.</p>}
          {lowTide && <Button variant="secondary" size="sm" className="mt-3" onClick={() => setPeeking(false)}>Tuck the list back in</Button>}
          <Tide day={day} ready={ready} actions={actions} part={part} wheneverOpen={ui.wheneverOpen} onWhenever={(open) => patchUi({ wheneverOpen: open })} />
        </div>
      )}
      {!asleep && !(empty && !ready) && <Fab label="Add a goal" icon={Plus} onClick={() => setAdding(true)} />}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a goal">
        <Card padded={false}>
          <ListRow leading={<PenLine className="text-tone" />} title="Write my own" subtitle="In your words, at your size" chevron onClick={() => { setAdding(false); nav.go('/new'); }} />
          <ListRow leading={<Search className="text-tone" />} title="Browse ideas" subtitle="A hundred and twenty small ones" chevron onClick={() => { setAdding(false); nav.go('/ideas'); }} />
        </Card>
      </Sheet>
      <ReturnFromLaunch day={day} ready={ready} actions={actions} onDone={(id) => setDive({ id, tiny: false, line: pick(TICK_LINES, id) })} />
      {actions.toastNode}
    </Screen>
  );
}

const hasRows = (view: ForageDay['view']): boolean => view.whenever.length > 0 || GROUP_ORDER.some((g) => view.groups[g].length > 0);

function LoadingRows(): ReactNode {
  return <Stack gap={3}>{[0, 1, 2].map((n) => <Skeleton key={n} variant="block" height={64} />)}</Stack>;
}

// ---- the list -----------------------------------------------------------------------------------------------------

const keyOf = (group: GroupId | 'shelf', id: string): string => `${group}|${id}`;

/** The groups in the order they are shown: a finished row keeps its place for a breath before it sinks. */
function useSteadyGroups({ groups, whenever }: TodayView): { groups: TodayView['groups']; justMoved(at: number): boolean } {
  const shelf = useMemo(() => whenever.map((r) => keyOf('shelf', r.item.id)), [whenever]);
  const natural = useMemo(() => GROUP_ORDER.flatMap((g) => groups[g].map((r) => keyOf(g, r.item.id))), [groups]);
  const [order, setOrder] = useState<readonly string[]>(natural);
  const shown = useMemo(() => steadyOrder(order, natural), [order, natural]);
  useEffect(() => {
    if (sameOrder(shown, natural)) {
      if (!sameOrder(order, natural)) setOrder(natural);
      return;
    }
    const timer = setTimeout(() => setOrder(natural), STEADY_MS);
    return () => clearTimeout(timer);
  }, [shown, order, natural]);

  const all = useMemo(() => [...shown, ...shelf], [shown, shelf]);
  const seen = useRef<readonly string[]>(all);
  const movedAt = useRef(-Infinity);
  useLayoutEffect(() => {
    if (rowsMoved(seen.current, all)) movedAt.current = performance.now();
    seen.current = all;
  }, [all]);
  const justMoved = useCallback((at: number) => at - movedAt.current < MOVED_MS, []);

  const steady = useMemo(() => {
    const place = new Map(shown.map((key, i) => [key, i]));
    const at = (g: GroupId, r: TodayRowView): number => place.get(keyOf(g, r.item.id)) ?? 0;
    return Object.fromEntries(GROUP_ORDER.map((g) => [g, [...groups[g]].sort((a, b) => at(g, a) - at(g, b))])) as TodayView['groups'];
  }, [groups, shown]);
  return { groups: steady, justMoved };
}

interface TideProps { day: ForageDay; ready: boolean; actions: GoalActions; part: ReturnType<typeof partOfDay>; wheneverOpen?: boolean; onWhenever(open: boolean): void }

function Tide({ day, ready, actions, part, wheneverOpen, onWhenever }: TideProps): ReactNode {
  const nav = useNav();
  const { view } = day;
  const steady = useSteadyGroups(view);
  const ribbons = useRibbons();
  const spotlightId = nav.query.get('item');
  const spotlit = findGoal(day.all, spotlightId)?.id ?? spotlightId;
  const onShelf = view.whenever.some((r) => r.item.id === spotlit);
  const isAside = view.setAside.some((i) => i.id === spotlit);
  const nothingDue = GROUP_ORDER.every((g) => view.groups[g].length === 0);
  // An empty tide or a spotlit row opens the shelf by itself; a tap on its heading always wins.
  const [shelfTap, setShelfTap] = useState<boolean | null>(null);
  const shelfOpen = shelfTap ?? (nothingDue || onShelf || wheneverOpen === true);

  // Groups that were already complete when the screen opened start folded; one finished here stays put under your thumb.
  const complete = (): ReadonlySet<GroupId> => new Set(GROUP_ORDER.filter((g) => isDone(view.groups[g]) && !view.groups[g].some((r) => r.item.id === spotlit)));
  const [folded, setFolded] = useState(complete);
  // On a cold start the goals can be on screen a moment before today's ticks are: fold once more when all of it is in,
  // unless someone has already put a finger on the list.
  const settled = useRef(ready);
  const touched = (): void => { settled.current = true; };
  useEffect(() => {
    if (settled.current || !ready) return;
    settled.current = true;
    setFolded(complete());
  });
  const toggle = (g: GroupId): void => setFolded((was) => { const next = new Set(was); if (!next.delete(g)) next.add(g); return next; });

  const first = useRef<HTMLDivElement>(null);
  const [focus] = useState(() => (spotlit ? null : focusGroup(view.groups, part)));
  useEffect(() => { first.current?.scrollIntoView({ block: 'nearest' }); }, []);

  const shared = { day, actions, ribbons, spotlit, justMoved: steady.justMoved };
  return (
    <div onPointerDownCapture={touched} onClickCapture={touched}>
      {nothingDue && <p className="mt-4 text-ink-2">Nothing on today's tide. {view.whenever.length > 0 ? 'The Whenever shelf is open if you fancy a dive.' : 'Floating is a fine plan.'}</p>}
      {GROUP_ORDER.map((g) => {
        const rows = steady.groups[g];
        if (rows.length === 0) return null;
        const done = isDone(rows);
        const closed = done && folded.has(g);
        const count = rows.reduce((n, r) => n + r.done, 0);
        return (
          <Section key={g} className="mt-5" ref={g === focus ? first : undefined}>
            {done
              ? <FoldButton open={!closed} onClick={() => toggle(g)}>{GROUP_LABELS[g]} <span className="font-body text-sm font-bold text-ink-2">· {count} gathered</span></FoldButton>
              : <h2 className="mb-2 font-display text-lg">{GROUP_LABELS[g]}</h2>}
            {!closed && (
              <Card padded={false}>
                <ul>
                  <AnimatePresence initial={false}>{rows.map((r) => <TideRow key={r.item.id} row={r} {...shared} />)}</AnimatePresence>
                </ul>
              </Card>
            )}
          </Section>
        );
      })}
      {view.setAside.length > 0 && <AsideLine items={view.setAside} actions={actions} initiallyOpen={isAside} />}
      {view.whenever.length > 0 && (
        <Section className="mt-5">
          <FoldButton open={shelfOpen} onClick={() => { setShelfTap(!shelfOpen); onWhenever(!shelfOpen); }}>Whenever you like <span className="font-body text-sm font-bold text-ink-2">({view.whenever.length})</span></FoldButton>
          {shelfOpen && (
            <Card padded={false}>
              <ul>
                <AnimatePresence initial={false}>{view.whenever.map((r) => <ShelfRow key={r.item.id} row={r} {...shared} />)}</AnimatePresence>
              </ul>
            </Card>
          )}
        </Section>
      )}
    </div>
  );
}

const isDone = (rows: readonly TodayRowView[]): boolean => rows.length > 0 && rows.every((r) => r.complete);

function FoldButton({ open, onClick, children }: { open: boolean; onClick(): void; children: ReactNode }): ReactNode {
  return (
    <h2>
      <button type="button" aria-expanded={open} onClick={onClick} className="mb-1 flex min-h-11 w-full items-center justify-between gap-2 text-left font-display text-lg text-ink">
        <span>{children}</span>
        <ChevronDown size={20} aria-hidden="true" className={cx('shrink-0 text-ink-2 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
    </h2>
  );
}

interface RowContext { day: ForageDay; actions: GoalActions; ribbons: readonly Ribbon[]; spotlit: string | null; /** the rows changed places a moment ago, so a tap made `at` that time was meant for something else */ justMoved(at: number): boolean }

/** Opens the exercise behind a goal, with the way back. */
function useLaunch(): (item: CareItem) => void {
  const nav = useNav();
  return (item) => {
    const target = parseLink(item.launch);
    if (!target) return;
    const go = withReturn(target, item.id, link('pet-goals', returnPath(item.id)));
    nav.open(go.feature, go.path);
  };
}

function useRowParts(item: CareItem, lane: 'me' | 'us', { day, actions, ribbons, justMoved }: RowContext) {
  const nav = useNav();
  const launch = useLaunch();
  const ours = lane === 'us';
  const canGarden = ours && day.installed('pet-holdfasts');
  const tiny = item.per?.[day.meId]?.tiny ?? item.tiny;
  const ribbon = ribbonFor(item, day.entriesToday, ribbons);
  const open = (): void => {
    if (!ours) nav.go(`/goal/${encodeURIComponent(item.id)}`);
    else if (canGarden) nav.open('pet-holdfasts', `/?item=${encodeURIComponent(item.id)}`);
  };
  return {
    ours, canGarden, tiny, ribbon, open,
    /** A tap that is not the tail of a double tap, nor aimed at a row that has just slid away. */
    fresh: (at: number): boolean => !actions.cooling(item.id, at) && !justMoved(at),
    launch: (): void => { actions.cool(item.id); launch(item); },
    opens: day.installed(parseLink(item.launch)?.feature ?? '') ? launchLabel(item.launch) : undefined,
    holdTiny: ours && !tiny ? undefined : () => void actions.completeTiny(ours && tiny ? { ...item, tiny } : item),
    extra: ribbon?.folded ? <RibbonGlyph entryId={ribbon.entryId} /> : undefined,
    cheer: ribbon && !ribbon.folded ? <FinishLineCheer ribbon={ribbon} /> : undefined,
  };
}

function TideRow({ row, ...ctx }: RowContext & { row: TodayRowView }): ReactNode {
  const { item, complete } = row;
  const { actions } = ctx;
  const p = useRowParts(item, row.lane, ctx);
  const partnerOtter = usePartnerOtter()?.name ?? 'Your partner';
  const at = useNowUntil([row.canUntickUntil]);
  const canUntick = row.lastEntryId !== undefined && (row.canUntickUntil ?? 0) > at;
  const untick = canUntick && { label: 'Untick', icon: Undo2, onSelect: () => void actions.untick(row.lastEntryId as string, p.ribbon !== undefined) };
  const sideBySide = item.mode === 'side-by-side';

  const menu: MenuProps['items'] = [
    p.ours ? p.canGarden && { label: 'Open in Holdfast Garden', icon: ExternalLink, onSelect: p.open } : { label: 'Open', icon: ExternalLink, onSelect: p.open },
    !complete && !sideBySide && p.holdTiny && { label: 'Did the tiny version', icon: '🐚', onSelect: p.holdTiny },
    canSetAside(row) && { label: 'Not today', icon: Waves, onSelect: () => void actions.setAside(item) },
    untick,
  ];
  const tap = (openMenu: () => void, at: number): void => {
    if (!p.fresh(at)) return;
    if (complete) { if (canUntick) openMenu(); else p.open(); }
    else if (sideBySide && p.canGarden) p.open();
    else if (row.launchable) p.launch();
    else void actions.complete(item);
  };
  const theirs = row.awaitingMyPaw ? `${partnerOtter} marked it. Add your paw?`
    : row.partnerDone ? (complete && row.lastEntryId === undefined ? `${partnerOtter} brought this one up.` : `${partnerOtter} dived for this one today.`)
    : undefined;
  const sub = theirs
    ?? (complete ? (row.tiny ? 'The tiny version. Counted.' : undefined)
    : row.target > 1 ? `${row.done} of ${row.target}`
    : item.anchor ?? (p.tiny ? `Tiny: ${p.tiny}` : undefined));

  return (
    <GoalRow title={item.title} icon={item.icon} sub={sub} subOurs={theirs !== undefined} state={rowStateText(row)} done={complete} tiny={row.tiny} launch={row.launchable ? p.opens : undefined} ours={p.ours}
      pending={actions.pending.has(item.id)} spotlight={ctx.spotlit === item.id} menu={menu} onTap={tap}
      onHold={complete || sideBySide ? undefined : p.holdTiny} onAside={canSetAside(row) ? () => void actions.setAside(item) : undefined} extra={p.extra}>
      {p.cheer}
    </GoalRow>
  );
}

function ShelfRow({ row, ...ctx }: RowContext & { row: WheneverRowView }): ReactNode {
  const { item } = row;
  const { actions } = ctx;
  const p = useRowParts(item, row.lane, ctx);
  const at = useNowUntil([row.canUntickUntil]);
  const canUntick = row.lastEntryId !== undefined && (row.canUntickUntil ?? 0) > at;
  const did = row.doneToday > 0;
  const state = did ? (row.tiny ? 'done, tiny version' : 'done') : row.cue ?? 'whenever you like';
  const menu: MenuProps['items'] = [
    p.ours ? p.canGarden && { label: 'Open in Holdfast Garden', icon: ExternalLink, onSelect: p.open } : { label: 'Open', icon: ExternalLink, onSelect: p.open },
    p.holdTiny && { label: 'Did the tiny version', icon: '🐚', onSelect: p.holdTiny },
    canUntick && { label: 'Untick', icon: Undo2, onSelect: () => void actions.untick(row.lastEntryId as string, p.ribbon !== undefined) },
  ];
  const sub = row.cue ?? (did ? 'Gathered today. Another dive is welcome.' : item.anchor ?? (p.tiny ? `Tiny: ${p.tiny}` : undefined));
  return (
    <GoalRow title={item.title} icon={item.icon} sub={sub} state={state} done={did} tiny={row.tiny} launch={row.launchable ? p.opens : undefined} ours={p.ours}
      pending={actions.pending.has(item.id)} spotlight={ctx.spotlit === item.id} menu={menu}
      onTap={(_, at) => { if (!p.fresh(at)) return; if (row.launchable) p.launch(); else void actions.complete(item); }} onHold={p.holdTiny} extra={p.extra}>
      {p.cheer}
    </GoalRow>
  );
}

function AsideLine({ items, actions, initiallyOpen }: { items: readonly CareItem[]; actions: GoalActions; initiallyOpen: boolean }): ReactNode {
  const [open, setOpen] = useState(initiallyOpen);
  const reduced = useReducedMotion();
  return (
    <Section className="mt-5">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center gap-2 text-left text-sm font-bold text-ink-2">
        <Waves size={18} aria-hidden="true" /> {items.length} set aside for today
        <ChevronDown size={18} aria-hidden="true" className={cx('transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      {open && (
        <motion.div initial={reduced ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
          <Card padded={false} variant="flat">
            {items.map((i) => (
              <ListRow key={i.id} leading={i.icon} title={i.title} clamp={false} trailing={<Button size="sm" variant="secondary" aria-label={`Bring back ${i.title}`} onClick={() => void actions.wake(i)}>Bring back</Button>} />
            ))}
          </Card>
        </motion.div>
      )}
    </Section>
  );
}

// ---- nothing yet ----------------------------------------------------------------------------------------------------

function FirstRun({ day }: { day: ForageDay }): ReactNode {
  const nav = useNav();
  const { ideas } = useIdeas();
  const [share] = useShareDefault('goals');
  const [busy, setBusy] = useState(false);
  const starters = useMemo(() => (ideas ?? []).filter((i) => i.starter), [ideas]);

  const plant = async (idea: GoalIdea): Promise<void> => {
    setBusy(true);
    try {
      await saveCareItem(itemInputFromDraft(draftFromIdea(idea, share), { ownerId: day.meId, toLink: link, defaultIcon: DEFAULT_ICON }));
      sfx.play('place');
      haptics.tap();
      toast('Planted.');
    } catch (error) {
      console.warn('[pet-goals] a starter was not saved', error);
      toast(saveProblem(error, NOT_SAVED));
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col items-center pt-6 text-center">
      <span className="grid h-40 w-52 place-items-center overflow-hidden rounded-[50%] bg-cove-soft"><Otter memberId={day.meId} pose="peek" size={150} animate /></span>
      <h2 className="mt-4 text-2xl text-ink">Nothing to forage yet</h2>
      <p className="mt-1 text-ink-2">Start with one small thing. Small is the point.</p>
      <Stack gap={2} className="mt-5 w-full max-w-xs">
        <Button block onClick={() => nav.go('/ideas')}>Browse ideas</Button>
        <Button block variant="secondary" onClick={() => nav.go('/new')}>Write my own</Button>
      </Stack>
      {starters.length > 0 && (
        <div className="mt-7">
          <p className="text-sm font-bold text-ink-2">Or plant one of these right now</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {starters.map((i) => <Chip key={i.id} icon={i.icon} disabled={busy} onClick={() => void plant(i)}>{i.title}</Chip>)}
          </div>
        </div>
      )}
    </div>
  );
}

// ---- coming home from an exercise ---------------------------------------------------------------------------------------

/** `/?returned=<goal>`: already ticked by the exercise → play the dive; otherwise ask, once. */
function ReturnFromLaunch({ day, ready, actions, onDone }: { day: ForageDay; ready: boolean; actions: GoalActions; onDone(entryId: string): void }): ReactNode {
  const nav = useNav();
  const returned = nav.query.get('returned');
  const [asking, setAsking] = useState<CareItem | null>(null);
  useEffect(() => {
    if (!returned || !ready) return;
    const item = findGoal(day.active, returned);
    const entry = item && entriesFor(item, day.entriesToday).at(-1);
    if (entry) onDone(entry.id);
    else if (item) setAsking(item);
    nav.go('/', { replace: true });
  }, [returned, ready, day.active, day.entriesToday, nav, onDone]);
  const close = (): void => setAsking(null);
  return (
    <Sheet open={asking !== null} onClose={close} title="Did you do it?" description={asking ? `${asking.icon} ${asking.title}` : undefined}
      footer={<Stack gap={2}>
        <Button block onClick={() => { const item = asking; close(); if (item) void actions.complete(item); }}>Tick it</Button>
        <Button block variant="ghost" onClick={close}>Not yet</Button>
      </Stack>}>
      <p className="text-ink-2">{asking?.launch ? `${launchLabel(asking.launch)} did not leave a mark here. Either answer is fine.` : null}</p>
    </Sheet>
  );
}
