// How the Calendar behaves, and the drawer of removed things (spec 3.7).
import { useState, type ReactElement } from 'react';
import { BellRing } from 'lucide-react';
import { Button, Card, Chip, ListRow, Screen, Section, SegmentedControl, Switch, TextField } from '@/core/ui';
import { sfx } from '@/core/fx';
import { db, now } from '@/core/sdk';
import { useSpaceSetting } from '@/core/services';
import { restoreKeyDate, useTogetherProfile } from '@/kits/us-common-kit';
import { restore, useRecentlyRemoved, type Removable } from '@/kits/us-plan-kit';
import { EVENTS, EXCEPTIONS, HEADS_UP_CHOICES, HEADS_UP_DEFAULT, SETTING, SOMEDAY, type CalEvent, type SomedayIdea } from '../model';
import { COPY } from '../content/copy';
import { background } from '../data/core';
import { useCalendar, useDefaultRemind } from '../data/hooks';
import { restoreEvent, restoreOcc } from '../data/store';
import { dateEmoji } from '../logic/shelf';
import { clockText, dayText, wallAt } from '../logic/time';
import { nameOf } from '../logic/face';

const DEFAULTS: { value: number | null; label: string }[] = [
  { value: null, label: 'None' }, { value: 10, label: '10 min' }, { value: 30, label: '30 min' }, { value: 60, label: '1 hour' }, { value: 1440, label: '1 day' },
];
const DAY = 86_400_000;

export function Settings(): ReactElement {
  const c = useCalendar();
  const [remind, setRemind] = useDefaultRemind();
  const [headsUp, setHeadsUp] = useSpaceSetting<number[]>(SETTING.headsUp, HEADS_UP_DEFAULT);
  const [profile, patch] = useTogetherProfile();
  const members = [c.me, ...(c.partner ? [c.partner] : [])];
  return (
    <Screen title="Calendar settings">
      <div className="space-y-7">
        <Card>
          <h2 className="flex items-center gap-2 font-display text-lg"><BellRing aria-hidden="true" className="size-5 shrink-0" />How reminders work here</h2>
          <p className="mt-1 text-ink-2">{COPY.reminders}</p>
        </Card>
        <Section title="Remind me about new plans" description="For plans with a time. You can change it on each one.">
          <div role="group" aria-label="Default reminder" className="flex flex-wrap gap-2">
            {DEFAULTS.map((d) => <Chip key={d.label} selected={remind === d.value} onClick={() => setRemind(d.value)}>{d.label}</Chip>)}
          </div>
        </Section>
        <Section title="Heads-up before countdown days" description="For both of you, at 9 in the morning. A birthday stays quiet for the one having it.">
          <div role="group" aria-label="Heads-up" className="flex flex-wrap gap-2">
            {HEADS_UP_CHOICES.map((n) => {
              const on = headsUp.includes(n);
              return <Chip key={n} selected={on} onClick={() => void setHeadsUp(on ? headsUp.filter((x) => x !== n) : [...headsUp, n].sort((a, b) => b - a))}>{n === 1 ? '1 day' : `${n} days`}</Chip>;
            })}
          </div>
        </Section>
        <Section title="Week starts on">
          <SegmentedControl<0 | 1> label="Week starts on" block value={profile.weekStartsOn} onChange={(weekStartsOn) => patch({ weekStartsOn })} options={[{ value: 0, label: 'Sunday' }, { value: 1, label: 'Monday' }]} />
        </Section>
        <Section title="Living apart">
          <Switch label="Apart mode" description="Shows both clocks on plans with a time, and keeps the next visit in front." value={profile.apartMode} onChange={(apartMode) => patch({ apartMode })} />
          <div className="mt-3 space-y-1 text-sm">
            {members.map((m) => {
              const place = profile.places[m.id];
              const tz = place?.tz ?? (m.id === c.me.id ? c.tz : undefined);
              return (
                <p key={m.id} className="text-ink-2">
                  <span className="font-bold text-ink">{m.id === c.me.id ? 'You' : nameOf(m.id, c.me, c.partner)}</span>
                  {' · '}{[place?.label, tz?.replaceAll('_', ' '), tz && clockText(wallAt(now(), tz).clock)].filter(Boolean).join(' · ') || 'no clock yet'}
                </p>
              );
            })}
          </div>
          <PlaceField key={profile.places[c.me.id]?.label ?? ''} value={profile.places[c.me.id]?.label ?? ''} onSave={(label) => patch({ places: { [c.me.id]: { label } } })} />
        </Section>
        <Removed />
      </div>
    </Screen>
  );
}

function PlaceField({ value, onSave }: { value: string; onSave(v: string): void }): ReactElement {
  const [text, setText] = useState(value);
  const save = (): void => {
    if (text.trim() !== value) onSave(text.trim());
  };
  return <TextField className="mt-3" label="Where I am" optional placeholder="The flat, Mum's place…" value={text} onChange={setText} onSubmit={save} onBlur={save} maxLength={40} />;
}

/** Plans, days taken off a series, ideas and countdowns from the last 30 days. */
function Removed(): ReactElement {
  const c = useCalendar();
  const events = useRecentlyRemoved<CalEvent & Removable>(EVENTS);
  const ideas = useRecentlyRemoved<SomedayIdea & Removable>(SOMEDAY);
  const titles = new Map(c.events.filter((e) => e.data.deletedAt == null).map((e) => [e.id, e.data]));
  const rows: { key: string; emoji: string; title: string; at: number; note: string; back(): void }[] = [
    ...events
      // My partner's wrapped surprise stays their business, and mine cannot come back without its plan.
      .filter((r) => !(r.data.surprise && r.data.surprise.revealedAt == null))
      .map((r) => ({ key: r.id, emoji: r.data.emoji ?? '🗓️', title: r.data.title, at: r.deletedAt, note: dayText(r.data.day, c.today), back: () => restoreEvent(r.id) })),
    ...ideas.map((r) => ({ key: r.id, emoji: r.data.emoji ?? '🫙', title: r.data.title, at: r.deletedAt, note: 'Someday idea', back: () => background('putting an idea back', restore(SOMEDAY, r.id)) })),
    ...c.exceptions.flatMap((x) => {
      const ev = titles.get(x.data.eventId);
      const at = db.get(EXCEPTIONS, x.id)?.updatedAt ?? 0;
      if (!ev || !x.data.cancelled || x.data.deletedAt != null || now() - at > 30 * DAY) return [];
      return [{ key: x.id, emoji: ev.emoji ?? '🗓️', title: ev.title, at, note: `Only ${dayText(x.data.occDay, c.today)}`, back: () => restoreOcc(x.data.eventId, x.data.occDay) }];
    }),
    ...c.allDates.filter((d) => d.deletedAt != null && now() - d.deletedAt < 30 * DAY)
      .map((d) => ({ key: d.id, emoji: dateEmoji(d), title: d.title, at: d.deletedAt!, note: 'Countdown', back: () => background('putting a date back', restoreKeyDate(d.id)) })),
  ].sort((a, b) => b.at - a.at);
  return (
    <Section title="Recently removed" description="Kept for 30 days.">
      {rows.length === 0 ? <p className="px-1 text-ink-2">Nothing here. Tidy as a rock pool.</p> : (
        <Card padded={false} className="divide-y divide-line overflow-hidden">
          {rows.map((r) => (
            <ListRow key={r.key} leading={<span aria-hidden="true" className="text-xl">{r.emoji}</span>} title={r.title} subtitle={r.note} trailing={(
              <Button size="sm" variant="secondary" onClick={() => {
                r.back();
                sfx.play('pop');
              }}>Put it back</Button>
            )} />
          ))}
        </Card>
      )}
    </Section>
  );
}
