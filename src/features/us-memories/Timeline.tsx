// The timeline (spec 3.1, 4.2): every keepsake, newest first, in months under driftwood planks.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type RefObject } from 'react';
import { ArrowUp, ChevronDown, Plus } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useConnection } from '@/core/sdk';
import { Button, ChipGroup, EmptyState, Fab, ListRow, Sheet, Skeleton, cx } from '@/core/ui';
import { SyncWave, type Keepsake } from '@/kits/us-common-kit';
import { EmptyScene, PlankArt, TidelineArt } from './art';
import { COPY, EMPTY_CHIP } from './copy';
import { useDriftwood } from './hooks';
import { KeepsakeCard } from './KeepsakeCard';
import { groupByMonth, matchesChip, monthLabel, monthShort, shortDay, visibleMonths, wantForMonth, yearsOf, type MonthGroup } from './logic';
import { CHIPS, CHIP_INFO, PAGE, type ChipId } from './model';
import { report } from './store';
import { TopScreen } from './TopScreen';
import { Strip } from './WashedUp';

const SETTLE_MS = 300;
const HOLD_BELOW = 400;
const FILTERS = CHIPS.map((value) => ({ value, label: CHIP_INFO[value].label, icon: CHIP_INFO[value].icon }));

/** False for the first moment, while an empty list may only mean "not read from the phone yet". */
export function useSettled(has: boolean): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  return has || late;
}

export function Timeline({ chip }: { chip: ChipId }): ReactElement {
  const nav = useNav();
  const { list } = useDriftwood();
  const body = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState(false);
  const shown = useMemo(() => list.filter((k) => matchesChip(k, chip)), [list, chip]);
  const settled = useSettled(list.length > 0);

  const choose = (next: ChipId): void => {
    sfx.play('tap');
    body.current?.scrollTo({ top: 0 });
    nav.go(next === 'all' ? '/' : `/only/${next}`, { replace: true });
  };
  const count = shown.length;
  const subtitle = chip === 'all'
    ? (count === 1 ? '1 keepsake' : `${count} keepsakes`)
    : `${count} ${count === 1 ? CHIP_INFO[chip].label.toLowerCase().replace(/s$/, '') : CHIP_INFO[chip].label.toLowerCase()}`;

  return (
    <TopScreen tab="/" subtitle={settled ? subtitle : ''} bodyRef={body}>
      <div className="h-2" />
      <UploadBanner />
      <Strip />
      {list.length > 0 || chip !== 'all' ? (
        <div className="dw-chips sticky top-0 z-10 bg-bg/95 pt-1.5">
          <ChipGroup label="Show" hideLabel options={FILTERS} value={chip} onChange={choose} />
        </div>
      ) : null}
      {!settled ? (
        <div className="flex flex-col gap-4 p-4" aria-busy="true" aria-label="Loading">
          {[210, 120, 170].map((h) => <Skeleton key={h} variant="card" height={h} />)}
        </div>
      ) : list.length === 0 && chip === 'all' ? (
        <EmptyScene art={<TidelineArt />} title={COPY.emptyTitle} body={COPY.emptyBody} action={<Button onClick={() => nav.go('/new')}>{COPY.emptyAction}</Button>} className="px-4 pt-8" />
      ) : shown.length === 0 && chip !== 'all' ? (
        <EmptyState icon={CHIP_INFO[chip].icon} title={`No ${CHIP_INFO[chip].label.toLowerCase()} yet`} body={EMPTY_CHIP[chip]} action={<Button variant="secondary" onClick={() => choose('all')}>Show everything</Button>} className="px-4 pt-8" />
      ) : <Stream key={chip} list={shown} body={body} />}
      <Fab label="Add" icon={Plus} onClick={() => setAdding(true)} />
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add to Driftwood">
        <div className="flex flex-col gap-2 pb-2">
          <ListRow leading="🪵" title="Keep a memory" subtitle="Photos, a line, and room for both of your sides" chevron onClick={() => nav.go('/new')} />
          <ListRow leading="😂" title="Bank a laugh" subtitle="One line into the Laugh Vault, five seconds" chevron onClick={() => nav.go('/vault/add')} />
        </div>
      </Sheet>
    </TopScreen>
  );
}

function Stream({ list, body }: { list: Keepsake[]; body: RefObject<HTMLDivElement | null> }): ReactElement {
  const [mountedAt] = useState(now);
  const [want, setWant] = useState(PAGE);
  const [jumping, setJumping] = useState(false);
  const target = useRef<string | null>(null);
  const [held, setHeld] = useState<ReadonlySet<string>>(() => new Set());

  // Something newer than everything on screen, while reading further down: hold it back and say so, rather than
  // pushing the page away under a thumb.
  const before = useRef<readonly string[] | null>(null);
  useLayoutEffect(() => {
    const known = before.current && new Set(before.current);
    before.current = list.map((k) => k.id);
    if (!known || known.size === 0 || (body.current?.scrollTop ?? 0) <= HOLD_BELOW) return;
    const firstOld = list.findIndex((k) => known.has(k.id));
    if (firstOld > 0) setHeld((h) => new Set([...h, ...list.slice(0, firstOld).map((k) => k.id)]));
  }, [list, body]);
  const letIn = (): void => {
    setHeld(new Set());
    body.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };
  useEffect(() => {
    const el = body.current;
    if (held.size === 0 || !el) return;
    const onScroll = (): void => { if (el.scrollTop < 40) setHeld(new Set()); };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [held, body]);

  const groups = useMemo(() => groupByMonth(held.size ? list.filter((k) => !held.has(k.id)) : list), [list, held]);
  const months = useMemo(() => visibleMonths(groups, want), [groups, want]);
  const more = months.length < groups.length;

  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) setWant((n) => n + PAGE); }, { root: body.current, rootMargin: '600px' });
    watch.observe(el);
    return () => watch.disconnect();
  }, [more, want, body]);

  const jump = (month: string): void => {
    target.current = month;
    setJumping(false);
    setWant((n) => Math.max(n, wantForMonth(groups, month)));
  };
  useEffect(() => {
    const month = target.current;
    if (!month || jumping) return;
    // Sections that were never drawn have a guessed height: land, let them lay out, land again.
    const land = (): void => body.current?.querySelector(`[data-month="${month}"]`)?.scrollIntoView({ block: 'start' });
    const timers = [60, 180, 360].map((ms) => setTimeout(land, ms));
    const done = setTimeout(() => { target.current = null; }, 400);
    return () => [...timers, done].forEach(clearTimeout);
  }, [months, jumping, body]);

  return (
    <div className="px-4 pb-4 pt-2">
      {held.size > 0 ? (
        <div className="sticky top-14 z-20 flex h-0 justify-center">
          <Button size="sm" variant="accent" icon={ArrowUp} className="shadow-pop" onClick={letIn}>{COPY.newTop}</Button>
        </div>
      ) : null}
      {months.map((g) => <Month key={g.month} group={g} since={mountedAt} body={body} onJump={() => setJumping(true)} />)}
      {more ? <div ref={sentinel} className="flex flex-col gap-4 pt-4" aria-hidden="true"><Skeleton variant="card" height={120} /></div> : (
        <p className="pb-2 pt-8 text-center font-display text-base italic text-ink-2">{COPY.oldest}</p>
      )}
      <JumpSheet open={jumping} onClose={() => setJumping(false)} groups={groups} onJump={jump} />
    </div>
  );
}

function Month({ group, since, body, onJump }: { group: MonthGroup; since: number; body: RefObject<HTMLDivElement | null>; onJump(): void }): ReactElement {
  const top = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = top.current;
    if (!el) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (entry) setStuck(!entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0));
      // Everything below counts as inside, or a jump from below to above would cross nothing and go unnoticed.
    }, { root: body.current, rootMargin: '-54px 0px 1000000px 0px' });
    watch.observe(el);
    return () => watch.disconnect();
  }, [body]);
  const label = monthLabel(group.month);
  return (
    <>
      {/* Outside the section: what is inside one that was never drawn has no place to watch. */}
      <div ref={top} className="h-px" />
      <section aria-label={label} className="dw-month -mx-4 scroll-mt-12 px-4 pb-2" data-month={group.month}>
        <h2 className={cx('sticky top-13 z-5 py-1.5', stuck && 'dw-stuck -mx-4 bg-bg/95 px-4')}>
          <button type="button" onClick={onJump} aria-label={`${label}. Jump to another month`} className="relative flex min-h-11 w-full items-center justify-center gap-1.5 px-9 font-display text-lg font-semibold text-ink active:scale-[0.99]">
            <PlankArt />
            <span className="relative">{label}</span>
            <ChevronDown className="relative size-4 text-ink-2" strokeWidth={2.6} aria-hidden="true" />
          </button>
        </h2>
        <div className="flex flex-col gap-3">
          {group.items.map((k, i) => (
            <div key={k.id}>
              {group.items[i - 1]?.day !== k.day ? <p className="mb-1.5 mt-2 pl-1 text-sm font-bold text-ink-2">{shortDay(k.day)}</p> : null}
              <KeepsakeCard k={k} arriving={k.at > since} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function JumpSheet({ open, onClose, groups, onJump }: { open: boolean; onClose(): void; groups: MonthGroup[]; onJump(month: string): void }): ReactElement {
  return (
    <Sheet open={open} onClose={onClose} title="Jump to a month">
      <div className="flex flex-col gap-5 pb-2">
        {yearsOf(groups).map((y) => (
          <section key={y.year}>
            <h3 className="mb-2 font-display text-lg font-semibold text-ink">{y.year}</h3>
            <div className="flex flex-wrap gap-2">
              {y.months.map((m) => (
                <Button key={m.month} size="md" variant="secondary" aria-label={`${monthLabel(m.month)}, ${m.n}`} onClick={() => onJump(m.month)}>
                  {monthShort(m.month)} · {m.n}
                </Button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Sheet>
  );
}

function UploadBanner(): ReactElement | null {
  const { waiting, resting, outbox } = useDriftwood();
  const { online } = useConnection();
  const count = (failed: boolean): number => waiting.filter((i) => (i.failed === true) === failed).reduce((n, i) => n + i.files.length, 0);
  const going = count(false);
  const failed = count(true);
  if (going + failed === 0) return null;
  const photos = (n: number): string => `${n} ${n === 1 ? 'photo' : 'photos'}`;
  return (
    <div className="mx-4 mt-2 flex flex-col gap-2" role="status">
      {going > 0 ? (
        <p className="flex items-center gap-2.5 rounded-card bg-cove-soft px-4 py-3 font-semibold text-ink">
          <span className="text-cove"><SyncWave pending size={22} /></span>{resting ? COPY.enoughToday : `${photos(going)} will sync${online ? '' : " when you're back online"}`}
        </p>
      ) : null}
      {failed > 0 ? (
        <div className="rounded-card bg-warn-soft px-4 py-3 text-ink">
          <p className="font-semibold">{photos(failed)} didn't go</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" onClick={() => void outbox.retryFailed().catch(report('trying again'))}>Try again</Button>
            <Button size="sm" variant="ghost" onClick={() => void outbox.dropFailed().catch(report('removing photos'))}>Remove</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
