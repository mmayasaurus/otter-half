// Today: what is on my list, ticked with one tap (spec 4.1).
import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Play } from 'lucide-react';
import { floatText, haptics } from '@/core/fx';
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
import { launchWith } from '../logic/today';
import { useLowTide } from '../rest';
import type { CareItem, MemberId, TodayListProps, TodayRow } from '../types';
import { useCareToast } from './CareToast';
import { SqueezeButton } from './LowTideSheet';
import { Scallop, explain, useNames, useNotices } from './parts';

export interface TodayRowViewProps {
  row: TodayRow;
  me: MemberId;
  partnerName: string;
  /** small portraits of whoever did it */
  doers?: ReactNode;
  compact?: boolean;
  busy?: boolean;
  onTick(tiny: boolean, from: Element): void;
  onOpen(): void;
  onUndo?(): void;
}

const LONG_PRESS = 480;

export function TodayRowView({ row, me, partnerName, doers, compact = false, busy = false, onTick, onOpen, onUndo }: TodayRowViewProps): ReactNode {
  const { item, done, target } = row;
  const tick = useRef<HTMLButtonElement>(null);
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; fired: boolean }>({ fired: false });
  const tiny = item.per?.[me]?.tiny ?? item.tiny;
  const anytime = item.schedule.kind === 'anytime';
  const full = !row.due && !anytime;
  const paw = row.awaitingMyPaw !== undefined;
  const go = (small: boolean): void => { if (tick.current) onTick(small, tick.current); };
  const hold = (): void => {
    press.current.fired = false;
    if (!tiny || item.launch) return;
    press.current.timer = setTimeout(() => { press.current.fired = true; haptics.light(); go(true); }, LONG_PRESS);
  };
  const lift = (): void => clearTimeout(press.current.timer);
  const label = item.launch ? TODAY.open : paw ? TODAY.pawButton : TODAY.tick;
  return (
    <li className={cx('flex items-center gap-1 border-line py-1 pl-3 not-first:border-t', busy && 'opacity-60')}>
      <button type="button" onClick={onOpen} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-control py-1 text-left" aria-label={full ? fill(TODAY.done, { title: item.title }) : item.title}>
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-control bg-surface-2 text-lg">{item.icon}</span>
        <span className="min-w-0 flex-1">
          <span className={cx('block font-bold break-words', full ? 'text-ink-2' : 'text-ink')}>{item.title}</span>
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
        </span>
      </button>
      {doers}
      {onUndo && <button type="button" onClick={onUndo} className="min-h-11 rounded-control px-2 text-sm font-bold text-primary">{TODAY.undo}</button>}
      {tiny && !full && !paw && !item.launch && (
        <button type="button" disabled={busy} aria-label={fill(TODAY.tickTiny, { title: item.title })} onClick={() => go(true)} className="grid min-h-11 place-items-center px-1">
          <span className="rounded-pill bg-shell-soft px-2 py-0.5 text-xs font-bold text-shell">{TODAY.tinyChip}</span>
        </button>
      )}
      {full
        ? <span className="grid size-11 shrink-0 place-items-center"><Scallop size={30} /></span>
        : (
          <button ref={tick} type="button" disabled={busy} aria-label={fill(label, { title: item.title })} className="ck-pad grid size-11 shrink-0 place-items-center rounded-full"
            onPointerDown={hold} onPointerUp={lift} onPointerLeave={lift} onPointerCancel={lift} onContextMenu={(e) => e.preventDefault()}
            onClick={() => { if (press.current.fired) press.current.fired = false; else if (item.launch) onOpen(); else go(false); }}>
            {item.launch
              ? <span className="grid size-9 place-items-center rounded-full bg-tone-soft text-tone"><Play size={17} fill="currentColor" aria-hidden="true" /></span>
              : paw
                ? <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-together-soft text-lg">🐾</span>
                : <Scallop size={30} flat />}
          </button>
        )}
    </li>
  );
}

export function TodayList({ compact = false, max, showLanes = false, onOpen, onResult, emptyAction }: TodayListProps): ReactNode {
  const nav = useNav();
  const today = useDayKey();
  const minute = useMinute();
  const { me } = useSession();
  const { partnerName } = useNames();
  const [anyway, setAnyway] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const resting = useLowTide().on && !anyway;
  const rows = useToday({ evenIfResting: anyway });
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
    if (busy) return;
    setBusy(item.id);
    try {
      const r = await completeCareItem(item.id, tiny ? { tiny: true } : {});
      floatText(`+${r.warmthGained}`, from);
      (onResult ?? show)(r);
    } catch (error) {
      toast(explain(error));
    } finally {
      setBusy(null);
    }
  };
  const launch = (item: CareItem): void => { if (item.launch) nav.go(launchWith(item.launch, item.id, nav.full)); };
  const undo = (entryId: string): void => { undoCare(entryId).then((ok) => toast(ok ? TOAST.undone : TOAST.undoLate), (error: unknown) => toast(explain(error))); };

  const row = (r: TodayRow): ReactNode => {
    const fact = facts.get(r.item.id);
    const seen = r.lane === 'us' ? (fact?.by ?? []) : [];
    return (
      <TodayRowView key={r.item.id} row={r} me={me?.id ?? ''} partnerName={partnerName} compact={compact} busy={busy === r.item.id}
        doers={seen.length > 0 && <span className="flex shrink-0 -space-x-2">{seen.map((id) => <OtterAvatar key={id} memberId={id} size={24} ring />)}</span>}
        onTick={(tiny, from) => void complete(r.item, tiny, from)}
        onOpen={() => { if (onOpen) onOpen(r.item); else if (r.item.launch) launch(r.item); else if (r.due || r.item.schedule.kind === 'anytime') void complete(r.item, false, null); }}
        onUndo={fact?.undo ? () => undo(fact.undo as string) : undefined} />
    );
  };
  const shown = max === undefined ? rows : rows.slice(0, max);
  const tended = rows.filter((r) => r.done > 0).length;
  const group = (list: TodayRow[]): ReactNode => <Card padded={false} className="overflow-hidden"><ul>{list.map(row)}</ul></Card>;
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
