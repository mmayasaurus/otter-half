// Every milestone: ahead and behind. `/milestone/:id` opens here with that one in view.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Button, Card, Chip, cx, EmptyState, Screen, Section, Stack, TabPanel, Tabs } from '@/core/ui';
import { useKeyDates, useUs, type LocalDay } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { diff } from '../days';
import { useSeenMilestones } from '../hooks';
import { aheadList, behindList, dueList } from '../milestoneView';
import { CelebrationCard } from '../parts/CelebrationCard';
import { AheadRow } from '../parts/MilestoneStrip';
import { BESIDE, BESIDE_ROW, EVEN, HOLDER } from '../parts/narrow';
import { MilestoneRow } from '../parts/rows';
import { SinceSheet } from '../parts/SinceSheet';
import { figure, plural, weekdayDate } from '../words';

const T = COPY.milestones;
type Side = 'ahead' | 'behind';
const AHEAD_SHOWN = 20;

export function MilestonesScreen({ focus }: { focus?: string }): ReactElement {
  const { profile } = useUs();
  const since = profile.togetherSince;
  const [editing, setEditing] = useState(false);
  if (since) return <Lists key={`${since}|${focus ?? ''}`} since={since} focus={focus} />;
  return (
    <Screen title={T.title}>
      <EmptyState icon="🗓️" title={T.emptyTitle} body={T.emptyBody} action={<Button onClick={() => setEditing(true)}>{COPY.setDate}</Button>} />
      <SinceSheet open={editing} onClose={() => setEditing(false)} />
    </Screen>
  );
}

function Lists({ since, focus }: { since: LocalDay; focus?: string }): ReactElement {
  const { today } = useUs();
  const reduced = useReducedMotion();
  const dates = useKeyDates();
  const seen = useSeenMilestones(since);
  const { ahead, behind } = useMemo(() => {
    const all = aheadList(since, today);
    // A linked milestone may lie past the first twenty.
    const linked = all.findIndex((m) => m.id === focus);
    return { ahead: all.slice(0, Math.max(AHEAD_SHOWN, linked + 1)), behind: behindList(since, today) };
  }, [since, today, focus]);
  const due = useMemo(() => new Set(dueList(since, today).map((m) => m.id)), [since, today]);
  const [side, setSide] = useState<Side>(() => (focus && behind.some((m) => m.id === focus) ? 'behind' : 'ahead'));
  const top = useRef<HTMLDivElement>(null);
  const focused = useRef<HTMLDivElement>(null);
  // Once, and only when the celebration card above (it needs the private seen marks) has taken its room. A milestone that
  // is being celebrated scrolls just far enough to share the screen with its card.
  const arrived = useRef(false);
  const near = focus !== undefined && due.has(focus);
  useEffect(() => {
    if (!seen.ready || arrived.current) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        arrived.current = true;
        focused.current?.scrollIntoView({ block: near ? 'nearest' : 'center' });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [seen.ready, near]);

  const years = [...new Set(ahead.map((m) => m.day.slice(0, 4)))];
  const first = ahead[0];
  const wrap = (id: string, row: ReactElement): ReactElement => (
    <div key={id} ref={id === focus ? focused : undefined} data-focus={id === focus || undefined} className={cx('scroll-my-6', id === focus && 'bg-tone-soft')}>{row}</div>
  );

  return (
    <Screen
      title={T.title}
      headerExtra={<Tabs<Side> fit label={T.title} idPrefix="us-milestones" value={side} onChange={setSide} tabs={[{ value: 'ahead', label: T.ahead }, { value: 'behind', label: T.behind }]} />}
    >
      <Stack gap={4} className={cx(HOLDER, EVEN, 'pb-6')}>
        <div ref={top}><CelebrationCard since={since} onCheer={() => undefined} /></div>
        {side === 'ahead' ? (
          <TabPanel idPrefix="us-milestones" value="ahead">
            <Stack gap={5} className={EVEN}>
              {years.map((year) => (
                <Section key={year} title={<span className="nums text-base">{year}</span>}>
                  <Card padded={false} className="divide-y divide-line">
                    {ahead.filter((m) => m.day.startsWith(year)).map((m) => wrap(m.id, <AheadRow m={m} since={since} today={today} dates={dates} />))}
                  </Card>
                </Section>
              ))}
            </Stack>
          </TabPanel>
        ) : (
          <TabPanel idPrefix="us-milestones" value="behind">
            {behind.length === 0 ? (
              <Card variant="flat"><p className="text-ink-2">Nothing behind you just now.{first ? ` The first one is ${first.label}, in ${figure(diff(today, first.day))} ${plural(diff(today, first.day), 'day')}.` : ''}</p></Card>
            ) : (
              <Card padded={false} className="divide-y divide-line">
                {behind.map((m) => {
                  const ago = diff(m.day, today);
                  const toCelebrate = seen.ready && due.has(m.id) && !seen.has(m);
                  return wrap(m.id, (
                    <div className={BESIDE}>
                      <MilestoneRow
                        className={BESIDE_ROW}
                        m={m}
                        subtitle={`${weekdayDate(m.day, today)} · ${ago === 0 ? 'today' : `${figure(ago)} ${plural(ago, 'day')} ago`}`}
                      />
                      {toCelebrate ? <span className="pb-2 pr-4 @min-[15rem]:pb-0"><Chip size="sm" onClick={() => top.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })}>{COPY.card.celebrate}</Chip></span> : null}
                    </div>
                  ));
                })}
              </Card>
            )}
          </TabPanel>
        )}
      </Stack>
    </Screen>
  );
}
