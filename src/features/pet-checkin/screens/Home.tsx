// Home: start a Fluff-Up, today's own notes, and whatever my partner chose to show (spec 3.1).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { CalendarDays, Settings2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now, useConnection } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, Card, IconButton, ListRow, Screen, Section, Sheet, Skeleton, Stack, cx, formatDay } from '@/core/ui';
import { useWarmth } from '@/kits/pet-cove-kit';
import { Otter, OtterAvatar } from '@/kits/pet-otter-kit';
import { clock } from '../ui/clock';
import { STATES } from '../content/states';
import { WISH_BY_ID } from '../content/wishes';
import { wordLabel } from '../content/words';
import { seenOn } from '../seen';
import { todayCount, useMyEntries, useReactions, useSeen, useShared, useSkyOf } from '../store';
import type { Who } from '../store';
import { LIMITS } from '../types';
import type { SharedRow } from '../types';
import { HardDayCard } from '../ui/HardDayCard';
import { SeaBadge } from '../ui/SeaGlyph';
import { Waves } from '../ui/Waves';
import { WeeklyHomeCard } from '../ui/Weekly';
import { EntryListRow } from '../ui/rows';
import { confirmTakeDown } from '../ui/sky';
import { useSettled } from '../ui/useSettled';
import { FROM_HOME, justDone } from '../useLaunch';
import { PLENTY } from './Flow';

const RECENT_MS = 48 * 60 * 60 * 1000;

export function SharedRowCard({ shared, trailing }: { shared: SharedRow; trailing?: ReactNode }): ReactNode {
  const nav = useNav();
  const state = STATES[shared.state].name;
  const word = wordLabel(shared.word);
  return (
    <Card padded={false}>
      <ListRow leading={<SeaBadge state={shared.state} size={44} />} clamp={false} chevron={!trailing} trailing={trailing} title={word ? `${state}, ${word.toLowerCase()}` : state}
        subtitle={`${WISH_BY_ID[shared.wish]?.label ?? WISH_BY_ID.nothing.label} · ${formatDay(shared.at, now())}, ${clock(shared.at)}`} onClick={() => nav.go(`/entry/${shared.id}`)} />
    </Card>
  );
}

function FromPartner({ who }: { who: Who & { partner: NonNullable<Who['partner']> } }): ReactNode {
  const nav = useNav();
  const { partner } = who;
  const { shared } = useShared();
  const sky = useSkyOf(partner.id);
  const [open, setOpen] = useState(false);
  const recent = shared.filter((s) => s.by === partner.id && s.at > now() - RECENT_MS);
  if (!sky && !recent.length) return null;
  const line = sky ? `${STATES[sky.state].name} water over ${partner.name}'s otter.` : '';
  // A sky that comes from a shared entry needs no line of its own: the card below says more.
  const alone = sky && !recent.some((s) => s.at === sky.at);
  return (
    <Section className="mt-0" title={`From ${partner.name}`} action={<Button variant="ghost" size="sm" onClick={() => nav.go('/shared')}>Everything shared</Button>}>
      <Stack gap={3}>
        {sky && (
          <div className={cx('relative flex items-center gap-3 overflow-hidden rounded-card px-3 pb-1 pt-2.5', STATES[sky.state].soft)}>
            <Waves height={36} />
            <Otter className="relative" memberId={partner.id} size={92} pose="float" sky={sky.state} animate label={`${partner.name}'s otter, ${STATES[sky.state].name} sky`} />
            {alone
              ? <button type="button" className="relative min-h-11 min-w-0 flex-1 text-left font-bold text-ink" onClick={() => setOpen(true)}>{line}</button>
              : <p className="relative min-w-0 flex-1 font-bold text-ink">{line}</p>}
          </div>
        )}
        {recent.map((s) => <SharedRowCard key={s.id} shared={s} />)}
      </Stack>
      <Sheet open={open && Boolean(alone)} onClose={() => setOpen(false)} label={`${partner.name}'s sky`}>
        <p className="pb-4 text-center text-lg font-semibold text-ink">{line} That's all they've shared, and that's plenty.</p>
      </Sheet>
    </Section>
  );
}

function BackFrom({ who }: { who: Who & { partner: NonNullable<Who['partner']> } }): ReactNode {
  const nav = useNav();
  const { shared } = useShared();
  const reactions = useReactions();
  const [seen] = useSeen();
  const mine = shared.filter((s) => s.by === who.me.id && reactions.some((r) => r.entryId === s.id && r.from === who.partner.id && r.at > seenOn(seen, s.id)));
  if (!mine.length) return null;
  return (
    <Section className="mt-0" title={`Back from ${who.partner.name}`}>
      <Stack gap={2}>
        {mine.map((s) => (
          <Card key={s.id} padded={false}>
            <ListRow leading={<OtterAvatar memberId={who.partner.id} size={40} />} chevron clamp={false} title={`${who.partner.name} sent something back`}
              subtitle={`${STATES[s.state].name}, ${clock(s.at)}`} onClick={() => nav.go(`/entry/${s.id}`)} />
          </Card>
        ))}
      </Stack>
    </Section>
  );
}

export default function Home({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const [held] = useState(justDone);
  const settled = useSettled(held);
  const today = useToday();
  const { entries, loading } = useMyEntries();
  const { pendingWrites, online } = useConnection();
  const { gentleDay } = useWarmth();
  const mySky = useSkyOf(who.me.id);
  const mine = entries.filter((e) => e.day === today);
  const full = todayCount(entries, today) >= LIMITS.perDay;
  const { shared } = useShared();
  // The page opens on the side that has something to show.
  const sharedPath = who.partner && !shared.some((s) => s.by === who.partner?.id) && shared.some((s) => s.by === who.me.id) ? '/shared?tab=mine' : '/shared';
  const withPartner = who.partner ? { me: who.me, partner: who.partner } : null;

  return (
    <Screen title="Fluff-Up" subtitle="Twenty seconds, tops"
      actions={<><IconButton label="Calendar" icon={<CalendarDays size={22} strokeWidth={2.4} />} onClick={() => nav.go('/calendar')} /><IconButton label="Settings" icon={<Settings2 size={22} strokeWidth={2.4} />} onClick={() => nav.go('/settings')} /></>}
      footer={full ? <p className="py-2 text-center font-semibold text-ink-2">{PLENTY}</p> : <Button block size="lg" className="disabled:opacity-100" disabled={!settled} onClick={() => nav.go(`/new${FROM_HOME}`)}>Fluff up</Button>}>
      <Stack gap={6}>
        <div className="flex flex-col items-center gap-2 text-center">
          <div className={cx('relative flex w-full justify-center overflow-hidden rounded-card pb-3 pt-3', mySky ? STATES[mySky.state].soft : 'bg-cove-soft')}>
            <Waves />
            <Otter className="relative" memberId={who.me.id} size={132} pose="float" sky={mySky?.state} animate label={mySky ? `Your otter, ${STATES[mySky.state].name} sky` : 'Your otter'} />
          </div>
          {mySky && (
            <div className="flex flex-wrap items-center justify-center gap-x-2">
              <p className="font-semibold text-ink">Your sky shows {STATES[mySky.state].name} until {clock(mySky.until)}</p>
              <Button variant="ghost" size="sm" onClick={() => void confirmTakeDown(who)}>Take it down</Button>
            </div>
          )}
        </div>

        <Section className="mt-0" title="Today">
          {loading && !mine.length ? <Skeleton className="h-16 rounded-card" /> : mine.length
            ? <Card padded={false}>{mine.map((e) => <EntryListRow key={e.id} entry={e} onClick={() => nav.go(`/entry/${e.id}`)} />)}</Card>
            : <Card variant="inset"><p className="text-ink-2">Nothing noted yet today. Twenty seconds is plenty.</p></Card>}
          {pendingWrites > 0 && !online && <p role="status" className="mt-2 text-sm text-ink-2">Saved on this phone, will sync</p>}
        </Section>

        {gentleDay && <HardDayCard who={who} />}
        {withPartner && <BackFrom who={withPartner} />}
        {withPartner && <FromPartner who={withPartner} />}
        <WeeklyHomeCard entries={entries} meId={who.me.id} />
        <Card padded={false}>
          <ListRow leading="🗓️" title="Calendar" chevron onClick={() => nav.go('/calendar')} />
          <ListRow leading="🔎" title="Insights" chevron onClick={() => nav.go('/insights')} />
          {who.partner && <ListRow leading="🪟" title="Shared" subtitle="What you two see of each other" chevron onClick={() => nav.go(sharedPath)} />}
        </Card>
      </Stack>
    </Screen>
  );
}
