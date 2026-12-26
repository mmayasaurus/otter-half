// Shop mode (spec 3.5): big tiles for one thumb. Nothing moves when a tile is ticked.
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, EllipsisVertical, Eye, EyeOff, Flag, Plus, XCircle } from 'lucide-react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useChannel } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Badge, Button, Countdown, EmptyState, IconButton, Menu, OtterAvatar, ProgressRing, Screen, Sheet, Skeleton, Stack, confirmDialog, cx, toast } from '@/core/ui';
import type { QuickAddResult } from '@/kits/us-plan-kit';
import { flushDigests } from '../actions';
import { AddBar } from '../components/AddBar';
import { BlockHead, OfflineLine, PawDots, useName } from '../components/bits';
import { CheerPop } from '../components/RunCard';
import { tickSound, untickSound } from '../components/juice';
import { RUN_CHANNEL, SETTING } from '../constants';
import { COPY, cheerLines, landedLines, nice, pick } from '../content/copy';
import { useList, useListItems, useListsApp, useNowAt, useRun, useRunRows } from '../hooks';
import type { ListRowData, LiveRun } from '../hooks';
import { isOpen, qtyLabel } from '../logic/itemState';
import type { ItemRow } from '../logic/itemState';
import { isLastCallItem, isNewDuringRun, lastCallOpen, runProgress } from '../logic/run';
import type { RunProgress } from '../logic/run';
import { SECTION_META, isSectionId, mergeSectionOrder } from '../logic/sections';
import { routes } from '../refs';
import type { RunDoc, RunMsg } from '../types';

export function ShopMode({ listId }: { listId: string }) {
  const nav = useNav();
  const { list, loading } = useList(listId);
  const { active, all } = useRun(list);
  // The run is over (here or on the other phone): the list has the rest of the story. The landing sheet below
  // belongs to the phone that ended it, so it keeps the last run it saw until it is answered.
  const [mine, setMine] = useState<LiveRun | null>(null);
  const run = active ?? mine;
  const over = !loading && !run;
  const leave = useEffectEvent(() => nav.go(routes.list(listId), { replace: true }));
  useEffect(() => {
    if (!over) return;
    const t = setTimeout(leave, 400); // the run document can arrive a moment after the list
    return () => clearTimeout(t);
  }, [over]);
  if (!list || !run) return <Screen title="Tide Run" back={() => nav.go(routes.list(listId), { replace: true })}><Skeleton height={96} /></Screen>;
  return <Tiles list={list} run={run} live={active !== null} runs={all} onEnding={() => setMine(run)} />;
}

function useAwake(on: boolean): void {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const ask = (): void => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((l) => {
        if (gone) void l.release();
        else lock = l;
      }, () => undefined); // low battery or not allowed: the screen dims as usual
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release();
    };
  }, [on]);
}

function Tiles({ list, run, live, runs, onEnding }: { list: ListRowData; run: LiveRun; live: boolean; runs: LiveRun[]; onEnding(): void }) {
  const { act, me, partner, large } = useListsApp();
  const nav = useNav();
  const { rows } = useListItems(list.id);
  // What was ticked before the run set off is not part of it; what was ticked on it stays, swept or not.
  const inRun = useRunRows(list.id, run);
  const paired = partner !== null && !list.isPrivate;
  const [awake] = useMySetting(SETTING.keepAwake, true);
  useAwake(awake);
  const [hide, setHide] = useState(false);
  const [adding, setAdding] = useState(false);
  const [landing, setLanding] = useState<{ progress: RunProgress; open: boolean } | null>(null);
  const [cheer, setCheer] = useState<{ n: number; line: string } | null>(null);
  const [said, say] = useState('');
  const t = useNowAt(run.data.lastCallUntil);
  const calling = live && lastCallOpen(run.data, t);
  const progress = landing?.progress ?? runProgress(inRun, run.data);
  const send = useChannel<RunMsg>(RUN_CHANNEL, (msg) => {
    if (msg.t !== 'cheer' || msg.listId !== list.id || !partner) return;
    haptics.light();
    sfx.play('pop', { pitch: 1.3 });
    setCheer((c) => ({ n: (c?.n ?? 0) + 1, line: pick(cheerLines(partner.name), `${run.id}${(c?.n ?? 0) + 1}`) }));
  });
  const repair = useEffectEvent(() => act.repairRuns(list, runs));
  useEffect(() => repair(), [runs, list.data.runId]);
  useEffect(() => () => flushDigests(), []);

  const seen = useRef<Set<string> | null>(null);
  const arrivals = useEffectEvent(() => {
    const known = seen.current;
    seen.current = new Set(inRun.map((r) => `${r.id}:${r.view.lastAdd}`));
    if (!known || !partner) return;
    for (const r of inRun) {
      if (known.has(`${r.id}:${r.view.lastAdd}`) || !isNewDuringRun(r, run.data, me.id)) continue;
      sfx.play(isLastCallItem(r, run.data) ? 'splash' : 'pop');
      haptics.light();
      say(`${partner.name} added ${nice(r.data.title)}.`);
      toast(`${partner.name} added ${nice(r.data.title)}`, { icon: '🛶', key: 'us-lists.arrival' });
    }
  });
  useEffect(() => arrivals(), [inRun]);

  // A tick lowers the flare, but the tile keeps its place up top for the rest of the run.
  const [pinned, setPinned] = useState<ReadonlySet<string>>(new Set());
  const flared = inRun.filter((r) => r.data.flare != null && !pinned.has(r.id));
  if (flared.length > 0) setPinned(new Set([...pinned, ...flared.map((r) => r.id)]));
  const groups = useMemo(() => tileGroups(list, inRun, run.data, hide, pinned), [list, inRun, run.data, hide, pinned]);
  const toggle = (r: ItemRow): void => {
    if (!live) return;
    const title = nice(r.data.title);
    if (r.data.done) {
      untickSound();
      act.untick(r);
      say(`${title}, not ticked.`);
    } else {
      tickSound();
      act.tick(list, r);
      say(`${title} is in the basket.`);
    }
    if (paired) send({ t: 'tick', listId: list.id, itemId: r.id, done: !r.data.done });
  };
  const land = (): void => {
    onEnding();
    const p = act.endRun(list, run, 'landed');
    sfx.play('success');
    haptics.success();
    if (p.got >= 3) celebrate('shells', { sound: false });
    setLanding({ progress: p, open: true });
  };
  const cancel = async (): Promise<void> => {
    if (!await confirmDialog({ title: 'Not going after all?', body: 'The run ends. Everything stays on the list.', confirmLabel: 'End the run', cancelLabel: 'Keep going' })) return;
    act.endRun(list, run, 'cancelled');
    nav.go(routes.list(list.id), { replace: true });
  };
  const leaveLanding = (clear: boolean): void => {
    if (clear) {
      sfx.play('whoosh');
      const undo = act.sweep(list, rows.filter((r) => r.data.done));
      toast('Basket emptied', { icon: '🧺', action: { label: 'Undo', onClick: undo } });
    }
    nav.go(routes.list(list.id), { replace: true });
  };
  const add = (results: QuickAddResult[]): void => {
    const { here } = act.quickAdd(list, results);
    if (here.some((o) => o.feedback === 'already')) toast(COPY.alreadyOn, { key: 'us-lists.already' });
    const noted = here.find((o) => o.feedback === 'noted');
    if (noted) toast(`Note added to ${nice(noted.title)}`, { icon: '📝', key: 'us-lists.noted' });
  };

  return (
    <Screen
      title="Tide Run" subtitle={large ? undefined : `${list.data.emoji} ${list.data.title}`}
      back={() => nav.go(routes.list(list.id), { replace: true })}
      actions={
        <>
          {/* Large text has no room for a number in a ring; the button below says it too. */}
          {!large && (
            <ProgressRing value={progress.got} max={Math.max(1, progress.total)} size={44} stroke={5} label="In the basket">
              <span className="nums text-xs font-extrabold text-ink">{progress.got}/{progress.total}</span>
            </ProgressRing>
          )}
          <IconButton label="Add something" icon={<Plus />} variant="soft" onClick={() => setAdding(true)} />
          <Menu
            label="Run options" icon={<EllipsisVertical />}
            items={[
              { label: hide ? 'Show ticked' : 'Hide ticked', icon: hide ? <Eye /> : <EyeOff />, onSelect: () => setHide(!hide) },
              'divider',
              { label: 'Not going after all', icon: <XCircle />, onSelect: () => void cancel() },
            ]}
          />
        </>
      }
      footer={
        <div className="relative">
          <AnimatePresence>{cheer && partner && <CheerPop key={cheer.n} line={cheer.line} from={partner} />}</AnimatePresence>
          <Button block size="lg" disabled={!live} onClick={land}><span>Landed 🏝️ · <span className="nums whitespace-nowrap">{progress.got} of {progress.total}</span></span></Button>
        </div>
      }
    >
      <p aria-live="polite" className="sr-only">{said}</p>
      <OfflineLine />
      {calling && paired && (
        <p className="mb-3 rounded-control bg-cove-soft px-4 py-3 text-sm font-bold text-ink">
          {run.data.pingSent ? <>Last call is out · <Countdown to={run.data.lastCallUntil} /></> : COPY.lastCallQuiet}
        </p>
      )}
      {groups.length === 0 && <EmptyState icon="🧺" title={progress.total ? 'All in' : 'Nothing to get'} body={progress.total ? 'Time to land.' : 'Tap + to add something.'} />}
      <Stack gap={3}>
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`aisle-${g.id}`}>
            <BlockHead id={`aisle-${g.id}`} emoji={g.emoji}>{g.label}</BlockHead>
            <div className={cx('grid gap-3', large || g.rows.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
              {g.rows.map((r) => <Tile key={r.id} row={r} onToggle={() => toggle(r)} call={g.id === 'top' && isLastCallItem(r, run.data)} fresh={isNewDuringRun(r, run.data, me.id)} paws={paired} />)}
            </div>
          </section>
        ))}
      </Stack>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add on the way">
        <AddBar list={list} rows={rows} onAdd={add} autoFocus />
      </Sheet>
      <Sheet
        open={landing?.open ?? false} onClose={() => leaveLanding(false)} title={landing ? pick(landedLines(landing.progress.got, landing.progress.total), run.id) : 'Landed'}
        footer={
          <Stack gap={2}>
            {progress.got > 0 && <Button block onClick={() => leaveLanding(true)}>Clear basket</Button>}
            <Button block variant={progress.got > 0 ? 'ghost' : 'primary'} onClick={() => leaveLanding(false)}>Leave it as is</Button>
          </Stack>
        }
      >
        <Island look={me.otter} />
        {progress.got < progress.total && <p className="mt-3 text-center font-semibold text-ink-2">Whatever is left stays on the list for next time.</p>}
      </Sheet>
    </Screen>
  );
}

function Island({ look }: { look: Parameters<typeof OtterAvatar>[0]['look'] }) {
  const reduced = useReducedMotion();
  return (
    <div className="relative mx-auto h-36 w-56" aria-hidden="true">
      <svg viewBox="0 0 224 144" className="absolute inset-0 size-full">
        <ellipse cx="112" cy="124" rx="108" ry="18" className="fill-cove-soft" />
        <path d="M30 122c14-26 46-38 82-38s68 12 82 38c-40 12-124 12-164 0Z" className="fill-shell-soft stroke-shell" strokeWidth="2" />
        <path d="M168 98c-2-22 0-36 6-48" className="stroke-ink-3" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M174 50c-16-10-28-4-32 6 12-4 22-4 32-6Zm0 0c4-16 18-20 30-14-10 4-20 8-30 14Zm0 0c14 0 24 8 26 20-10-8-18-14-26-20Z" className="fill-good" />
      </svg>
      <motion.div
        className="absolute top-2 left-16"
        initial={reduced ? false : { x: -70, y: 44, rotate: -22 }}
        animate={{ x: 0, y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 110, damping: 12, delay: 0.15 }}
      >
        <OtterAvatar look={look} size={96} mood="excited" />
      </motion.div>
    </div>
  );
}

interface TileGroup { id: string; label: string; emoji: string; rows: ItemRow[] }

function tileGroups(list: ListRowData, rows: readonly ItemRow[], run: RunDoc, hide: boolean, pinned: ReadonlySet<string>): TileGroup[] {
  // Position never depends on the tick, so nothing moves under the thumb. A last-call tile stays up top all run.
  const visible = hide ? rows.filter(isOpen) : rows;
  const top = [...visible.filter((r) => pinned.has(r.id)), ...visible.filter((r) => !pinned.has(r.id) && isLastCallItem(r, run))];
  const out: TileGroup[] = top.length ? [{ id: 'top', label: 'Up top', emoji: '🚩', rows: top }] : [];
  for (const id of mergeSectionOrder(list.data.sectionOrder)) {
    const inIt = visible.filter((r) => !top.includes(r) && (isSectionId(r.data.section) ? r.data.section : 'other') === id);
    if (inIt.length) out.push({ id, label: SECTION_META[id].label, emoji: SECTION_META[id].emoji, rows: inIt });
  }
  return out;
}

function Tile({ row, onToggle, call, fresh, paws }: { row: ItemRow; onToggle(): void; call: boolean; fresh: boolean; paws: boolean }) {
  const name = useName();
  const reduced = useReducedMotion();
  const { data, view } = row;
  const qty = qtyLabel(view);
  const spoken = [nice(data.title), qty, data.note, call && 'last call', paws && `added by ${view.paws.map(name).join(' and ')}`, data.done ? 'ticked' : 'not ticked'].filter(Boolean).join(', ');
  return (
    <motion.button
      type="button" role="checkbox" aria-checked={data.done} aria-label={spoken} data-tile={data.title} onClick={onToggle}
      whileTap={reduced ? undefined : { scale: 0.96 }}
      className={cx('relative flex min-h-24 flex-col justify-between overflow-hidden rounded-card border border-line p-3 text-left shadow-card', call ? 'bg-cove-soft' : 'bg-surface')}
    >
      {call && !reduced && (
        <motion.span
          aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-card border-4 border-cove"
          initial={{ opacity: 0.9, scale: 0.6 }} animate={{ opacity: 0, scale: 1.25 }} transition={{ duration: 0.9 }}
        />
      )}
      <span className={cx('block transition-opacity', data.done && 'opacity-45')}>
        <span className={cx('line-clamp-3 font-display text-lg leading-tight font-semibold break-words text-ink', data.done && 'line-through')}>{nice(data.title)}</span>
        {data.note && <span className="line-clamp-2 text-sm break-words font-semibold text-ink-2">{data.note}</span>}
      </span>
      <span className={cx('mt-2 flex items-center gap-1.5 transition-opacity', data.done && 'opacity-45')}>
        {qty && <span className="nums rounded-pill bg-surface-2 px-2 py-0.5 text-sm font-extrabold text-ink">{qty}</span>}
        {call && <Badge tone="cove">last call</Badge>}
        {fresh && !call && <Badge tone="accent">new</Badge>}
        <span className="flex-1" />
        {data.flare && <Flag aria-hidden="true" className="size-5 fill-accent text-accent" />}
        {paws && !data.done && <PawDots ids={view.paws} />}
      </span>
      <AnimatePresence>
        {data.done && (
          <motion.span
            aria-hidden="true" className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-good text-good-ink"
            initial={reduced ? false : { scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 520, damping: 18 }}
          >
            <Check className="size-7" strokeWidth={3.4} />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
