// "You two": every shared setting of the domain in one sheet (spec 3.2). Everything saves as it changes.
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useToday } from '@/core/services';
import { ChipGroup, IconButton, SegmentedControl, Select, Sheet, Switch, TextField } from '@/core/ui';
import { usePeople } from '../ctx';
import { daysTogether, daysTogetherLabel } from '../dateRules';
import { COPY, CURRENCIES, WEEKDAY_LONG, WEEKDAY_SHORT } from '../content/copy';
import { SyncWave } from '../art/SyncWave';
import { useProfilePending, useTogetherProfile } from '../profile';
import { PLACE_LABEL_MAX, guessFromLocale } from '../profileRules';
import { isValidDay } from '../days';
import { useMinute } from '../time';
import { clockText, deviceZone, zoneChoices, zoneCity } from '../zones';
import { ZoneDriftChip } from './ZoneDrift';
import type { LocalDay, TogetherProfile } from '../types';

type Focus = 'since' | 'places' | 'week';

export function ProfileSheet({ open, onClose, focus }: { open: boolean; onClose(): void; focus?: Focus }): ReactElement {
  const pending = useProfilePending();
  return (
    <Sheet open={open} onClose={onClose} size="half" title={<span className="inline-flex items-center gap-2">You two <SyncWave pending={pending} /></span>}>
      <ProfileForm focus={focus} />
    </Sheet>
  );
}

function Part({ id, title, focus, children }: { id: Focus; title: string; focus?: Focus; children: ReactNode }): ReactElement {
  const el = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focus === id) el.current?.scrollIntoView({ block: 'start' });
  }, [focus, id]);
  return (
    <section ref={el} aria-label={title} className="flex flex-col gap-3.5" data-part={id}>
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

function ProfileForm({ focus }: { focus?: Focus }): ReactElement {
  const { me, partner } = usePeople();
  const [profile, patch] = useTogetherProfile();
  const today = useToday();
  const at = useMinute();
  const device = deviceZone();
  const mine = profile.places[me.id];
  const theirs = partner ? profile.places[partner.id] : undefined;
  const zones = useMemo(
    () => zoneChoices(device, mine?.tz ? [mine.tz] : []).map((tz) => ({ value: tz, label: tz === device ? `${zoneCity(tz)} (this phone)` : tz.replace(/_/g, ' ') })),
    [device, mine?.tz],
  );
  const currencies = useMemo(() => {
    const guess = guessFromLocale(typeof navigator === 'undefined' ? undefined : navigator.language).currency;
    const known = [...CURRENCIES].sort((a, b) => Number(b.code === guess) - Number(a.code === guess));
    if (!known.some((c) => c.code === profile.currency)) known.unshift({ code: profile.currency, name: profile.currency });
    return known.map((c) => ({ value: c.code, label: c.name === c.code ? c.code : `${c.code} · ${c.name}` }));
  }, [profile.currency]);
  const week = Array.from({ length: 7 }, (_, i) => ((i + profile.weekStartsOn) % 7) as TogetherProfile['jarDay']);

  return (
    <div className="flex flex-col gap-7 pb-4">
      <Part id="since" title="The two of you" focus={focus}>
        <SinceField value={profile.togetherSince} today={today} onChange={(day) => patch({ togetherSince: day })} />
        <Switch label="We're apart right now" description={COPY.apartHelper} value={profile.apartMode} onChange={(on) => patch({ apartMode: on })} />
      </Part>

      <Part id="places" title="Places" focus={focus}>
        <ZoneDriftChip />
        <PlaceField value={mine?.label ?? ''} onSave={(label) => patch({ places: { [me.id]: { label } } })} />
        <Switch
          label="Follow my phone"
          description="Your time zone changes by itself when you travel"
          value={mine?.followDevice === true}
          onChange={(on) => patch({ places: { [me.id]: { followDevice: on, ...(on ? { tz: device } : {}) } } })}
        />
        <Select label="Your time zone" options={zones} value={mine?.tz ?? device} disabled={mine?.followDevice === true} onChange={(tz) => patch({ places: { [me.id]: { tz } } })} />
        {partner ? (
          <p className="rounded-control bg-surface-2 px-4 py-3 text-sm text-ink-2">
            <strong className="text-ink">{partner.name}</strong>{' '}
            {theirs?.tz ? `is in ${theirs.label || zoneCity(theirs.tz)}, where it is ${clockText(at, theirs.tz)}.` : 'has not set a place.'}
          </p>
        ) : null}
      </Part>

      <Part id="week" title="Your week" focus={focus}>
        <div className="flex flex-col gap-1.5">
          <span aria-hidden="true" className="text-sm font-bold text-ink-2">Week starts on</span>
          <SegmentedControl<0 | 1>
            label="Week starts on"
            block
            options={[{ value: 1, label: 'Monday' }, { value: 0, label: 'Sunday' }]}
            value={profile.weekStartsOn}
            onChange={(day) => patch({ weekStartsOn: day })}
          />
        </div>
        <ChipGroup<number>
          label="Jar day"
          hint="The day you open the thank-you jar together"
          options={week.map((d) => ({ value: d, label: WEEKDAY_SHORT[d], ariaLabel: WEEKDAY_LONG[d] }))}
          value={profile.jarDay}
          onChange={(d) => patch({ jarDay: d as TogetherProfile['jarDay'] })}
        />
        <Select label="Currency" hint="For showing amounts. Nothing is ever charged." options={currencies} value={profile.currency} onChange={(code) => patch({ currency: code })} />
      </Part>
    </div>
  );
}

function SinceField({ value, today, onChange }: { value: LocalDay | undefined; today: LocalDay; onChange(day: LocalDay | null): void }): ReactElement {
  // A half-typed date reads as '' in the browser: it is kept here and only whole dates are saved.
  const [text, setText] = useState<string>(value ?? '');
  useEffect(() => setText(value ?? ''), [value]);
  return (
    <TextField
      label="Together since"
      type="date"
      max={today}
      value={text}
      hint={value ? daysTogetherLabel(daysTogether(value, today)) : 'Any day that feels like the start'}
      onChange={(next) => {
        setText(next);
        if (isValidDay(next) && next <= today) onChange(next as LocalDay);
      }}
      trailing={value ? <IconButton label="Clear the date" icon={X} size="sm" onClick={() => onChange(null)} /> : undefined}
    />
  );
}

const SAVE_AFTER_MS = 500;

/** Saves half a second after the last letter, on blur, and when the sheet closes. */
function PlaceField({ value, onSave }: { value: string; onSave(label: string): void }): ReactElement {
  const [text, setText] = useState(value);
  const typed = useRef<string | null>(null);
  const save = useRef(onSave);
  save.current = onSave;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = (): void => {
    clearTimeout(timer.current);
    if (typed.current === null) return;
    const label = typed.current;
    typed.current = null;
    save.current(label);
  };
  const latest = useRef(flush);
  latest.current = flush;
  useEffect(() => {
    if (typed.current === null) setText(value);
  }, [value]);
  useEffect(() => () => latest.current(), []);
  return (
    <TextField
      label="Your place"
      placeholder="A city, a home, wherever you are"
      hint="Typed by you. Your phone's location is never used."
      maxLength={PLACE_LABEL_MAX}
      value={text}
      onChange={(next) => {
        setText(next);
        typed.current = next;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => latest.current(), SAVE_AFTER_MS);
      }}
      onBlur={flush}
    />
  );
}
