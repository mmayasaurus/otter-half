// The number: how long the two of you have been at it, told six ways.
import { ChevronRight, Pencil } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { Button, Card, cx, EmptyState, Menu, ProgressBar, Skeleton, TimeAgo } from '@/core/ui';
import { useUs, type LocalDay } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { diff } from '../days';
import { useMinute, useSinceNote } from '../hooks';
import { progress } from '../milestoneView';
import { KIT_PROFILE, useLoaded } from '../platform';
import { changeLine } from '../since';
import { asUnit, nextUnit, UNIT_LABELS, UNITS, unitView, type AlmanacUnit } from '../units';
import { longDay, plural, weekdayDate } from '../words';

const PROFILE = [KIT_PROFILE];

export function CounterCard({ onChangeDate }: { onChangeDate(): void }): ReactElement {
  const { profile } = useUs();
  const loaded = useLoaded(PROFILE);
  const since = profile.togetherSince;
  if (since) return <Counter since={since} onChangeDate={onChangeDate} />;
  if (!loaded) return <Card aria-busy="true"><Skeleton className="h-52" /></Card>;
  return (
    <Card>
      <EmptyState
        icon="🦦"
        title={COPY.counter.emptyTitle}
        body={COPY.counter.emptyBody}
        action={<Button onClick={onChangeDate}>{COPY.setDate}</Button>}
      />
      <ChangeLine since={null} />
    </Card>
  );
}

function Counter({ since, onChangeDate }: { since: LocalDay; onChangeDate(): void }): ReactElement {
  const { today } = useUs();
  const reduced = useReducedMotion();
  const [stored, setUnit] = useMySetting<AlmanacUnit>('us-almanac.unit', 'days');
  const unit = asUnit(stored);
  const view = unitView(unit, since, today);

  const lastToday = useRef(today);
  useEffect(() => {
    // The page was open at midnight.
    if (lastToday.current !== today) sfx.play('tick');
    lastToday.current = today;
  }, [today]);

  const show = (next: AlmanacUnit): void => {
    if (next === unit) return;
    sfx.play('flip');
    haptics.tap();
    void setUnit(next).catch((error: unknown) => console.error('us-almanac: could not keep the unit', error));
  };

  return (
    <Card className="relative overflow-hidden" padded={false}>
      {since >= today ? <Sunrise /> : null}
      {/* Above the figure: the whole width of the card below it changes the unit. */}
      <div className="absolute right-1.5 top-1.5 z-10">
        <Menu
          label={COPY.counter.options}
          icon={Pencil}
          items={[
            { label: COPY.counter.change, onSelect: onChangeDate },
            'divider',
            ...UNITS.map((u) => ({ label: `${COPY.counter.showAs} ${UNIT_LABELS[u].toLowerCase()}`, checked: u === unit, onSelect: () => show(u) })),
          ]}
        />
      </div>
      <button
        type="button"
        data-testid="counter"
        className="@container relative flex w-full flex-col items-center px-4 pb-2 pt-7 text-center active:scale-[0.985] motion-safe:transition-transform"
        aria-label={`${view.spoken}, tap to change unit`}
        onClick={() => show(nextUnit(unit))}
      >
        <span aria-hidden="true" className="grid w-full overflow-hidden">
          <AnimatePresence initial={false}>
            <motion.span
              key={`${unit}|${view.big}`}
              className="col-start-1 row-start-1 flex flex-col items-center"
              initial={reduced ? false : { y: 26, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { y: -26, opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              <span className="nums whitespace-nowrap font-display font-semibold leading-tight text-tone" style={{ fontSize: 'min(4rem, 21cqi)' }}>{view.big}</span>
              <span className="text-balance text-base font-bold text-ink">{view.caption}</span>
            </motion.span>
          </AnimatePresence>
        </span>
        <span aria-hidden="true" className="mt-2 flex gap-1.5">
          {UNITS.map((u) => <span key={u} className={cx('size-1.5 rounded-pill', u === unit ? 'bg-tone' : 'bg-line-strong')} />)}
        </span>
        <span className="mt-2 text-sm text-ink-2">since {longDay(since)}</span>
      </button>
      {/* Says the new unit once. */}
      <span className="sr-only" aria-live="polite">{view.spoken}</span>
      <NextUp since={since} />
      <ChangeLine since={since} />
    </Card>
  );
}

function NextUp({ since }: { since: LocalDay }): ReactElement | null {
  const { today } = useUs();
  const nav = useNav();
  const reduced = useReducedMotion();
  const [filled, setFilled] = useState(reduced);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const p = progress(since, today);
  if (!p) return null;
  const days = p.next ? diff(today, p.next.day) : 0;
  const line = p.today ? `Today: ${p.today.label}` : `${days} ${plural(days, 'day')} to ${p.next?.label}`;
  return (
    <button type="button" className="group block w-full border-t border-line px-4 pb-3 pt-3.5 text-left" onClick={() => nav.go('/milestones')}>
      <span aria-hidden="true" className="block">
        <ProgressBar size="sm" label="Towards the next milestone" value={filled ? p.value : 0} />
      </span>
      <span className="mt-2 flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-ink">{line}</span>
          {!p.today && p.next ? <span className="block text-sm text-ink-2">{weekdayDate(p.next.day, today)}</span> : null}
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-3" />
      </span>
    </button>
  );
}

/** Who moved the date and from when, for two weeks. */
function ChangeLine({ since }: { since: LocalDay | null }): ReactElement | null {
  const { me, partner } = useUs();
  const [note] = useSinceNote();
  const line = changeLine(note, since, { meId: me.id, partnerId: partner?.id, partnerName: partner?.name }, useMinute());
  if (!line) return null;
  return (
    <p className="border-t border-line px-4 py-2.5 text-center text-sm text-ink-3" data-testid="change-line">
      {line.text} · <TimeAgo ts={line.at} />
    </p>
  );
}

/** The first morning. */
function Sunrise(): ReactElement {
  return (
    <svg aria-hidden="true" className="absolute inset-x-0 top-0 h-44 w-full" viewBox="0 0 320 176" preserveAspectRatio="xMidYMax slice">
      <g fill="var(--oh-shell-soft)">
        <circle cx="160" cy="150" r="86" opacity="0.5" />
        <circle cx="160" cy="150" r="58" />
      </g>
      {[-60, -30, 0, 30, 60].map((turn) => (
        <path key={turn} d="M160 44v-16" stroke="var(--oh-shell)" strokeWidth="4" strokeLinecap="round" opacity="0.45" transform={`rotate(${turn} 160 150)`} />
      ))}
      <path d="M0 150q20-8 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0v26H0z" fill="var(--oh-cove-soft)" />
    </svg>
  );
}
