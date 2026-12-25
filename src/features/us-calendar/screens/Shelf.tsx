// The Countdown Shelf (spec 3.6): what is coming, the next day milestones, and what has just been.
import { useState, type ReactElement } from 'react';
import { ChevronDown, Hourglass, Plus, X } from 'lucide-react';
import { Button, Card, EmptyState, Fab, IconButton, ListRow, Screen, Section, cx, toast } from '@/core/ui';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useFeature } from '@/core/registry';
import { milestones, removeKeyDate, restoreKeyDate, useTogetherProfile } from '@/kits/us-common-kit';
import { addDays, diffDays } from '@/kits/us-plan-kit';
import { routes } from '../model';
import { COPY } from '../content/copy';
import { countWords, dateEmoji, turningText, type DateCard } from '../logic/shelf';
import { dayText } from '../logic/time';
import { background } from '../data/core';
import { useCalendar } from '../data/hooks';
import { HeroCard, PrepPill } from '../ui/CountdownCard';
import { DayField } from '../ui/fields';

const words = (n: number): string => {
  const w = countWords(n);
  return w.small ? `${w.big} ${w.small}` : w.big;
};

function DateRow({ card }: { card: DateCard }): ReactElement {
  const { today } = useCalendar();
  const nav = useNav();
  return (
    <ListRow
      leading={<span aria-hidden="true" className="text-2xl leading-none">{dateEmoji(card.date)}</span>} title={card.date.title}
      subtitle={[dayText(card.day, today), turningText(card)].filter(Boolean).join(' · ')}
      trailing={<span className="flex items-center gap-2"><PrepPill card={card} /><span className="nums text-sm font-bold">{words(card.inDays)}</span></span>}
      onClick={() => nav.go(routes.date(card.date.id))}
    />
  );
}

export function Shelf(): ReactElement {
  const c = useCalendar();
  const nav = useNav();
  const [showPassed, setShowPassed] = useState(false);
  const { feature: almanac } = useFeature('us-almanac');
  const [first, ...rest] = c.coming;
  const since = c.profile.togetherSince;
  const next = since ? milestones(since, c.today, addDays(c.today, 800)).filter((m) => m.kind !== 'years').slice(0, 3) : [];
  return (
    <Screen title="Countdowns">
      <div className="space-y-6 pb-4">
        {first ? <HeroCard card={first} /> : (
          <EmptyState icon="⏳" title={COPY.shelfTitle} body={COPY.shelfBody} action={<Button icon={<Plus />} onClick={() => nav.go(routes.newDate)}>Add a day</Button>} />
        )}
        {rest.length > 0 && <Section title="Coming up"><Card padded={false} className="divide-y divide-line overflow-hidden">{rest.map((card) => <DateRow key={card.date.id} card={card} />)}</Card></Section>}
        {!since && !c.loading && <SinceCard />}
        {next.length > 0 && (
          <Section title="Day milestones" description="Round numbers of days, counted for you.">
            <Card padded={false} className="divide-y divide-line overflow-hidden">
              {next.map((m) => {
                const n = diffDays(m.day, c.today);
                return (
                  <ListRow
                    key={m.id} leading={<span aria-hidden="true" className="text-xl text-together">✦</span>} title={m.label}
                    subtitle={`${n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`} · ${dayText(m.day, c.today)}`} onClick={almanac ? () => nav.open('us-almanac') : undefined}
                  />
                );
              })}
            </Card>
          </Section>
        )}
        {c.passed.length > 0 && (
          <section>
            <button type="button" aria-expanded={showPassed} onClick={() => setShowPassed((v) => !v)} className="flex min-h-11 w-full items-center justify-between px-1 text-left font-display text-lg">
              Passed ({c.passed.length})<ChevronDown aria-hidden="true" className={cx('size-5 transition-transform', showPassed && 'rotate-180')} />
            </button>
            {showPassed && c.passed.map((card) => (
              <ListRow
                key={card.date.id} leading={<span aria-hidden="true" className="text-2xl leading-none">{dateEmoji(card.date)}</span>} title={card.date.title} subtitle={words(card.inDays)}
                trailing={<IconButton label={`Remove ${card.date.title}`} size="sm" variant="plain" icon={<X />} onClick={() => {
                  background('removing a date', removeKeyDate(card.date.id));
                  toast(`${card.date.title} is off the shelf`, { duration: 6000, action: { label: 'Undo', onClick: () => background('putting a date back', restoreKeyDate(card.date.id)) } });
                }} />}
              />
            ))}
          </section>
        )}
      </div>
      {first && <Fab label="Add a day" extended icon={<Plus />} onClick={() => nav.go(routes.newDate)} />}
    </Screen>
  );
}

/** The one setup question. The kit makes the yearly countdown out of the answer. */
function SinceCard(): ReactElement {
  const { today } = useCalendar();
  const [, patch] = useTogetherProfile();
  const [day, setDay] = useState('');
  const bad = day > today ? 'That one is still to come' : undefined;
  return (
    <Card>
      <p className="flex items-center gap-2 font-display text-lg"><Hourglass aria-hidden="true" className="size-5 shrink-0" />When did you two start?</p>
      <p className="mb-3 text-sm text-ink-2">You'll get a yearly countdown and the round numbers of days in between.</p>
      <div className="flex items-end gap-2">
        <DayField label="The day" value={day} onChange={setDay} error={bad} />
        <Button disabled={!day || !!bad} onClick={() => {
          patch({ togetherSince: day });
          sfx.play('success');
        }}>Save</Button>
      </div>
    </Card>
  );
}
