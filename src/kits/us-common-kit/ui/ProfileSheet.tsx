// "You two": every shared setting of the domain in one sheet (spec 3.2). Everything saves as it changes.
import { useEffect, useId, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useToday } from '@/core/services';
import { ChipGroup, IconButton, SegmentedControl, Select, Sheet, Switch, TextField } from '@/core/ui';
import { usePeople } from '../ctx';
import { daysTogether, daysTogetherLabel } from '../dateRules';
import { COPY, CURRENCIES, WEEKDAY_LONG, WEEKDAY_SHORT } from '../content/copy';
import { SyncWave } from '../art/SyncWave';
import { useProfilePending, useTogetherProfile } from '../profile';
import { PLACE_LABEL_MAX, earliestSince, guessFromLocale } from '../profileRules';
import { isValidDay } from '../days';
import { useMinute } from '../time';
import { clockText, deviceZone, zoneChoices, zoneCity } from '../zones';
import { ZoneDriftChip } from './ZoneDrift';
import './kit.css';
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

const SAVE_AFTER_MS = 500;
/** A date is typed in three parts, and the years in between are real dates too. */
const SAVE_DATE_AFTER_MS = 1500;

/**
 * What is being typed belongs to the field until it is finished: `save` runs after a pause, on blur and when the sheet
 * closes. `typed` is null while the field only shows the stored value.
 */
function useTyped<T>(stored: T, wait: number, save: (value: T) => void): { value: T; typed: boolean; type(next: T): void; flush(): void; drop(): void } {
  const [typed, setTyped] = useState<{ value: T } | null>(null);
  const waiting = useRef<{ value: T } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = (): void => {
    clearTimeout(timer.current);
    const last = waiting.current;
    waiting.current = null;
    if (last) save(last.value);
  };
  const latest = useRef(flush);
  latest.current = flush;
  useEffect(() => () => latest.current(), []);
  // Once it is stored, or the partner has changed it since, the stored value is shown again.
  useEffect(() => {
    if (!waiting.current) setTyped(null);
  }, [stored]);
  return {
    value: typed ? typed.value : stored,
    typed: typed !== null,
    type: (next) => {
      waiting.current = { value: next };
      setTyped(waiting.current);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => latest.current(), wait);
    },
    flush,
    drop: () => {
      clearTimeout(timer.current);
      waiting.current = null;
      setTyped(null);
    },
  };
}

function SinceField({ value, today, onChange }: { value: LocalDay | undefined; today: LocalDay; onChange(day: LocalDay | null): void }): ReactElement {
  const hint = useId();
  const [left, setLeft] = useState(false);
  const min = earliestSince(today);
  const usable = (day: string): boolean => isValidDay(day) && day >= min && day <= today;
  const field = useTyped<string>(value ?? '', SAVE_DATE_AFTER_MS, (day) => {
    if (usable(day) && day !== value) onChange(day);
  });
  const wrong = left && isValidDay(field.value) && !usable(field.value);
  return (
    <div className="uck-since">
      <div className="uck-since__grid">
        <TextField
          className="uck-since__field"
          label="Together since"
          type="date"
          min={min}
          max={today}
          value={field.value}
          aria-describedby={wrong ? undefined : hint}
          error={wrong ? (field.value > today ? 'That day is still to come' : 'That is a very long time ago. Check the year') : undefined}
          onChange={(next) => {
            setLeft(false);
            field.type(next);
          }}
          onBlur={() => {
            setLeft(true);
            field.flush();
            // Half a date reads as '' here. The stored one comes back rather than an empty box that is not true.
            if (!isValidDay(field.value)) field.drop();
          }}
          onSubmit={() => {
            setLeft(true);
            field.flush();
          }}
        />
        {value && !wrong ? (
          <IconButton
            className="uck-since__clear"
            label="Clear the date"
            icon={X}
            onClick={() => {
              field.drop();
              onChange(null);
            }}
          />
        ) : null}
        {wrong ? null : <p id={hint} className="uck-since__hint px-1 text-[0.8125rem] text-ink-2">{usable(field.value) ? daysTogetherLabel(daysTogether(field.value, today)) : 'Any day that feels like the start'}</p>}
      </div>
    </div>
  );
}

/** Saves half a second after the last letter, on blur, and when the sheet closes. */
function PlaceField({ value, onSave }: { value: string; onSave(label: string): void }): ReactElement {
  const field = useTyped(value, SAVE_AFTER_MS, onSave);
  return (
    <TextField
      label="Your place"
      placeholder="A city, a home, wherever you are"
      hint="Typed by you. Your phone's location is never used."
      maxLength={PLACE_LABEL_MAX}
      value={field.value}
      onChange={field.type}
      onBlur={field.flush}
    />
  );
}
