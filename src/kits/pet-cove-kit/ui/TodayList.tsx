// Today: what is on my list, ticked with one tap (spec 4.1).
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Play } from 'lucide-react';
import { motion } from 'motion/react';
import { floatText, haptics, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useSession } from '@/core/sdk';
import { useToday as useDayKey } from '@/core/services';
import { Button, Card, EmptyState, ListRow, cx, toast } from '@/core/ui';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { undoCare, useCareRange } from '../care';
import { COVE } from '../constants';
import { LOW_TIDE, TOAST, TODAY, fill } from '../content/copy';
import { useMinute } from '../hooks';
import { completeCareItem, useToday } from '../items';
import { steadyOrder } from '../logic/today';
import { useLowTide } from '../rest';
import type { CareItem, MemberId, TodayListProps, TodayRow } from '../types';
import { useCareToast } from './CareToast';
import { SqueezeButton } from './LowTideSheet';
import { Scallop, explain, useLaunch, useNames, useNotices } from './parts';

export interface TodayRowViewProps {
  row: TodayRow;
  me: MemberId;
  partnerName: string;
  /** small portraits of whoever did it */
  doers?: ReactNode;
  compact?: boolean;
  busy?: boolean;
  /** ticked a moment ago: the shell pops */
  fresh?: boolean;
  onTick(tiny: boolean, from: Element): void;
  onOpen(): void;
  onUndo?(): void;
}

const LONG_PRESS = 480;

/** A tap ticks, a long press ticks the tiny version, and a finger that starts to scroll does neither. */
function usePress(tick: (small: boolean) => void, longPress: boolean): Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerLeave' | 'onPointerCancel' | 'onClick'> {
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; x: number; y: number; spent: boolean }>({ x: 0, y: 0, spent: false });
  useEffect(() => () => clearTimeout(press.current.timer), []);
  const stop = (): void => clearTimeout(press.current.timer);
  const drop = (): void => { stop(); press.current.spent = true; };
  return {
    onPointerDown: (e) => {
      stop();
      press.current = { x: e.clientX, y: e.clientY, spent: false };
      if (longPress) press.current.timer = setTimeout(() => { press.current.spent = true; haptics.light(); tick(true); }, LONG_PRESS);
    },
    onPointerMove: (e) => { if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > COVE.dragPx) drop(); },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: drop,
    // A click made by a keyboard or a screen reader (detail 0) has no finger behind it that could have been scrolling.
    onClick: (e) => { if (e.detail === 0 || !press.current.spent) tick(false); press.current.spent = false; },
  };
}

export function TodayRowView({ row, me, partnerName, doers, compact = false, busy = false, fresh = false, onTick, onOpen, onUndo }: TodayRowViewProps): ReactNode {
  const { item, done, target } = row;
  const facts = useId();
  const reduced = useReducedMotion();
  const body = useRef<HTMLButtonElement>(null);
  const tick = useRef<HTMLButtonElement>(null);
  const tiny = item.per?.[me]?.tiny ?? item.tiny;
  const anytime = item.schedule.kind === 'anytime';
  const full = !row.due && !anytime;
  const paw = row.awaitingMyPaw !== undefined;
  const chip = Boolean(tiny) && !full && !paw && !item.launch;
  // The tick button goes away once it is ticked. Whoever had it in focus is put on the row instead of nowhere.
  const focused = useRef(false);
  useEffect(() => {
    if (busy || !focused.current) return;
    focused.current = false;
    (tick.current ?? body.current)?.focus({ preventScroll: true });
  }, [busy, full]);
  const go = (small: boolean): void => {
    if (!tick.current) return;
    focused.current = document.activeElement === tick.current;
    onTick(small, tick.current);
  };
  const press = usePress((small) => { if (item.launch) onOpen(); else go(small); }, chip);
  const label = item.launch ? TODAY.open : paw ? TODAY.pawButton : TODAY.tick;
  return (
    <motion.li layout={reduced ? false : 'position'} transition={{ type: 'spring', stiffness: 420, damping: 38 }}
      className={cx('flex flex-wrap items-center gap-x-1 border-line py-1 pr-1.5 pl-3 not-first:border-t', busy && 'opacity-60')}>
      <button ref={body} type="button" onClick={onOpen} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-control py-1 text-left"
        aria-label={full ? fill(TODAY.done, { title: item.title }) : item.title} aria-describedby={facts}>
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-control bg-surface-2 text-lg">{item.icon}</span>
        <span className="min-w-0 flex-1">
          <span className={cx('block font-bold break-words', full ? 'text-ink-2' : 'text-ink')}>{item.title}</span>
          <span id={facts} className="block">
            {paw
              ? <span className="block text-sm text-together">{fill(TODAY.pawAsk, { partner: partnerName })}</span>
              : (
                <>
                  {tiny && !full && <span className="block text-sm break-words text-ink-2">{tiny}</span>}
                  {item.anchor && !compact && !full && <span className="block text-xs break-words text-ink-3">{item.anchor}</span>}
                </>
              )}
            {target > 1 && !anytime && (
              <span className="mt-1 flex flex-wrap gap-1" role="img" aria-label={fill(TODAY.pips, { n: Math.min(done, target), target })}>
                {Array.from({ length: target }, (_, i) => <span key={i} className={cx('size-2 rounded-full border', i < done ? 'border-shell bg-shell' : 'border-line-strong')} />)}
              </span>
            )}
            {doers}
          </span>
        </span>
      </button>
      {(chip || onUndo) && (
        // Both at once would squeeze a long title on a narrow phone: there they take a line of their own under it.
        <span className={cx('flex items-center', chip && onUndo && '@max-[23rem]:order-last @max-[23rem]:-mt-2.5 @max-[23rem]:-mb-1.5 @max-[23rem]:basis-full @max-[23rem]:gap-2 @max-[23rem]:pl-11')}>
          {onUndo && <button type="button" onClick={onUndo} className="min-h-11 rounded-control px-2 text-sm font-bold text-primary">{TODAY.undo}</button>}
          {chip && (
            <button type="button" disabled={busy} aria-label={fill(TODAY.tickTiny, { title: item.title })} onClick={() => go(true)} className="grid min-h-11 min-w-11 place-items-center px-1">
              <span className="rounded-pill bg-shell-soft px-2 py-0.5 text-xs font-bold text-shell">{TODAY.tinyChip}</span>
            </button>
          )}
        </span>
      )}
      {full
        ? <span className="grid size-11 shrink-0 place-items-center"><Scallop size={30} className={fresh ? 'ck-pop' : undefined} /></span>
        : (
          <button ref={tick} type="button" disabled={busy} aria-label={fill(label, { title: item.title })} className="ck-tick grid size-11 shrink-0 place-items-center rounded-full"
            {...press} onContextMenu={(e) => e.preventDefault()}>
            {item.launch
              ? <span className="grid size-9 place-items-center rounded-full bg-tone-soft text-tone"><Play size={17} fill="currentColor" aria-hidden="true" /></span>
              : paw
                ? <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-together-soft text-lg">🐾</span>
                : <Scallop size={30} flat={!fresh} className={fresh ? 'ck-pop' : undefined} />}
          </button>
        )}
    </motion.li>
  );
}

/** Rows in an order that waits while the list is being ticked, so the next tap never lands on a row that slid under it. */
function useSteady(rows: TodayRow[]): { rows: TodayRow[]; justMoved(): boolean } {
  const natural = rows.map((r) => r.item.id).join('|');
  const [order, setOrder] = useState<string[]>([]);
  const movedAt = useRef(-Infinity);
  const steady = useMemo(() => steadyOrder(order, natural ? natural.split('|') : []), [order, natural]);
  useEffect(() => {
    const next = natural ? natural.split('|') : [];
    if (steady.join('|') === natural) {
      if (order.join('|') !== natural) setOrder(next);
      return;
    }
    const timer = setTimeout(() => { movedAt.current = performance.now(); setOrder(next); }, COVE.steadyMs);
    return () => clearTimeout(timer);
  }, [steady, order, natural, rows]); // `rows`: every further tick starts the wait again
  const list = useMemo(() => {
    const byId = new Map(rows.map((r) => [r.item.id, r]));
    return steady.flatMap((id) => byId.get(id) ?? []);
  }, [steady, rows]);
  return { rows: list, justMoved: () => performance.now() - movedAt.current < COVE.movedMs };
}

export function TodayList({ compact = false, max, showLanes = false, onOpen, onResult, emptyAction }: TodayListProps): ReactNode {
  const nav = useNav();
  const today = useDayKey();
  const minute = useMinute();
  const { me } = useSession();
  const { partnerName } = useNames();
  const [anyway, setAnyway] = useState(false);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const locked = useRef(new Set<string>()); // the same, at once: two taps can come before the next render
  const [fresh, setFresh] = useState<string | null>(null);
  useEffect(() => {
    if (!fresh) return;
    const timer = setTimeout(() => setFresh(null), 700); // as long as the pop takes
    return () => clearTimeout(timer);
  }, [fresh]);
  const launch = useLaunch();
  const resting = useLowTide().on && !anyway;
  const { rows, justMoved } = useSteady(useToday({ evenIfResting: anyway }));
  const entries = useCareRange(today, today);
  const { toastNode, show } = useCareToast();
  useNotices();

  const facts = useMemo(() => {
    const at = Math.max(minute, now());
    return new Map(rows.map((r) => {
      const own = entries.filter((e) => e.refId === r.item.id || (e.refId !== undefined && r.item.prevIds?.includes(e.refId)));
      const mine = own.filter((e) => e.by === me?.id).at(-1);
      return [r.item.id, { by: [...new Set(own.map((e) => e.by))], undo: mine && at - mine.at < COVE.undoMs ? mine.id : undefined }];
    }));
  }, [rows, entries, me?.id, minute]);

  const complete = async (item: CareItem, tiny: boolean, from: Element | null): Promise<void> => {
    if (locked.current.has(item.id)) return;
    // Only this row waits: the next one can be ticked right away.
    const lock = (on: boolean): void => {
      if (on) locked.current.add(item.id); else locked.current.delete(item.id);
      setBusy(new Set(locked.current));
    };
    const box = from?.getBoundingClientRect(); // the button is gone once the row is done
    lock(true);
    try {
      const r = await completeCareItem(item.id, tiny ? { tiny: true } : {});
      setFresh(item.id);
      floatText(`+${r.warmthGained}`, box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null);
      (onResult ?? show)(r);
    } catch (error) {
      toast(explain(error));
    } finally {
      lock(false);
    }
  };
  const undo = (entryId: string): void => { setFresh(null); undoCare(entryId).then((ok) => toast(ok ? TOAST.undone : TOAST.undoLate), (error: unknown) => toast(explain(error))); };

  const row = (r: TodayRow): ReactNode => {
    const fact = facts.get(r.item.id);
    const seen = r.lane === 'us' ? (fact?.by ?? []) : [];
    return (
      <TodayRowView key={r.item.id} row={r} me={me?.id ?? ''} partnerName={partnerName} compact={compact} busy={busy.has(r.item.id)} fresh={fresh === r.item.id}
        doers={seen.length > 0 && <span className="mt-1 flex -space-x-1.5 pl-0.5">{seen.map((id) => <OtterAvatar key={id} memberId={id} size={24} ring />)}</span>}
        onTick={(tiny, from) => { if (!justMoved()) void complete(r.item, tiny, from); }}
        onOpen={() => { if (justMoved()) return; if (onOpen) onOpen(r.item); else if (r.item.launch) launch(r.item); else if (r.due || r.item.schedule.kind === 'anytime') void complete(r.item, false, null); }}
        onUndo={fact?.undo ? () => undo(fact.undo as string) : undefined} />
    );
  };
  const shown = max === undefined ? rows : rows.slice(0, max);
  const tended = rows.filter((r) => r.done > 0).length;
  const group = (list: TodayRow[]): ReactNode => <Card padded={false} className="@container overflow-hidden"><ul>{list.map(row)}</ul></Card>;
  const lanes = showLanes ? ([[TODAY.mine, 'me'], [TODAY.ours, 'us']] as const).map(([title, lane]) => ({ title, list: shown.filter((r) => r.lane === lane) })).filter((l) => l.list.length) : [];

  return (
    <section aria-label={TODAY.title}>
      {!compact && (
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-xl">{TODAY.title}</h2>
          {tended > 0 && <span className="text-sm text-ink-2">{fill(TODAY.tended, { n: tended })}</span>}
        </div>
      )}
      {resting && (
        <Card variant="flat" className="mb-2 text-center">
          <p className="mb-3 font-display text-lg text-ink">{LOW_TIDE.resting}</p>
          <SqueezeButton onResult={onResult ?? show} />
          <div className="mt-1"><Button variant="ghost" size="sm" onClick={() => setAnyway(true)}>{LOW_TIDE.showAnyway}</Button></div>
        </Card>
      )}
      {shown.length > 0
        ? lanes.length > 1
          ? lanes.map((l) => <div key={l.title} className="mb-3 last:mb-0"><h3 className="mb-1.5 text-sm font-bold text-ink-2">{l.title}</h3>{group(l.list)}</div>)
          : group(shown)
        : !resting && (
          <EmptyState compact icon="🌊" title={TODAY.emptyTitle} body={TODAY.emptyBody} action={emptyAction && <Button size="sm" onClick={emptyAction.onPress}>{emptyAction.label}</Button>} />
        )}
      {rows.length > shown.length && <Card padded={false} className="mt-2"><ListRow leading="🐚" title={TODAY.more} chevron onClick={() => nav.open('pet-goals')} /></Card>}
      {toastNode}
    </section>
  );
}
