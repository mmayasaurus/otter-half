// Inline controls for "how often". The caller supplies the Sheet or card around it. Every valid change emits a
// normalised rule whose anchor is its own first occurrence, so rules built here and typed rules compare equal.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { haptics, useReducedMotion } from '@/core/fx';
import { useToday } from '@/core/services';
import { Chip, SegmentedControl, Stepper, TextField, cx } from '@/core/ui';
import { PICKER } from './copy';
import { addMonths, isLocalDay, partsOf, weekdayOf } from './days';
import { describeRepeat, shortDate, weekdayDate } from './describe';
import { WEEKDAY_ABBR, WEEKDAY_LONG } from './parse/lexicon';
import { firstOccurrence, normalizeRepeat, occurrencesBetween } from './repeat';
import type { LocalDay, RepeatRule } from './types';

type RepeatUnit = 'day' | 'week' | 'month' | 'year';
type Preset = 'none' | 'day' | 'week' | 'week2' | 'month' | 'year' | 'custom';

interface Form {
  every: number;
  unit: RepeatUnit;
  weekdays: number[];
  monthDay: number;
  lastDay: boolean;
  afterDone: boolean;
  until?: LocalDay;
}

const PRESETS: readonly Preset[] = ['none', 'day', 'week', 'week2', 'month', 'year', 'custom'];
const PRESET_RULE: Partial<Record<Preset, { every: number; unit: RepeatUnit }>> = {
  day: { every: 1, unit: 'day' }, week: { every: 1, unit: 'week' }, week2: { every: 2, unit: 'week' },
  month: { every: 1, unit: 'month' }, year: { every: 1, unit: 'year' },
};
const UNITS: readonly RepeatUnit[] = ['day', 'week', 'month', 'year'];

const COUNT_FROM = [
  { afterDone: false, label: PICKER.calendar, help: PICKER.calendarHelp },
  { afterDone: true, label: PICKER.lastDone, help: PICKER.lastDoneHelp },
] as const;

function blankForm(start: LocalDay): Form {
  return { every: 1, unit: 'week', weekdays: [weekdayOf(start)], monthDay: partsOf(start).d, lastDay: false, afterDone: false };
}

function formOf(rule: RepeatRule | undefined, start: LocalDay): Form {
  const form = blankForm(start);
  if (!rule) return form;
  form.every = rule.every;
  form.unit = rule.unit;
  form.afterDone = rule.mode === 'after-done';
  if (rule.mode === 'schedule') {
    if (rule.weekdays) form.weekdays = rule.weekdays;
    if (rule.monthDay === 'last') form.lastDay = true;
    else if (rule.monthDay !== undefined) form.monthDay = rule.monthDay;
    if (rule.until !== undefined) form.until = rule.until;
  }
  return form;
}

function ruleOf(form: Form, start: LocalDay): RepeatRule {
  const { every, unit } = form;
  if (form.afterDone && unit !== 'year') return normalizeRepeat({ mode: 'after-done', every, unit });
  const draft: RepeatRule = {
    mode: 'schedule', every, unit, anchor: start,
    ...(unit === 'week' ? { weekdays: form.weekdays } : {}),
    ...(unit === 'month' ? { monthDay: form.lastDay ? 'last' as const : form.monthDay } : {}),
  };
  const anchor = firstOccurrence(draft, start) ?? start;
  return normalizeRepeat({ ...draft, anchor, ...(form.until !== undefined && form.until >= anchor ? { until: form.until } : {}) });
}

/** Which preset chip a rule is; anything a preset would not have built is Custom. */
function presetOf(rule: RepeatRule | undefined): Preset {
  if (!rule) return 'none';
  if (rule.mode === 'after-done' || rule.until !== undefined) return 'custom';
  const plain = JSON.stringify(normalizeRepeat({ mode: 'schedule', every: rule.every, unit: rule.unit, anchor: rule.anchor }));
  if (plain !== JSON.stringify(rule)) return 'custom';
  return PRESETS.find((p) => PRESET_RULE[p]?.every === rule.every && PRESET_RULE[p]?.unit === rule.unit) ?? 'custom';
}

function safeRule(value: RepeatRule | undefined): RepeatRule | undefined {
  if (!value) return undefined;
  try {
    return normalizeRepeat(value);
  } catch {
    return undefined; // a rule from a newer or broken document: start fresh instead of crashing the form
  }
}

/** Shows or slides away a group of controls; hidden ones cannot be reached. */
function Reveal({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <div
      className={cx('grid transition-[grid-template-rows,opacity] duration-200 ease-glide motion-reduce:transition-none',
        show ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}
      inert={!show}
      aria-hidden={!show}
    >
      <div className={cx('min-h-0 min-w-0', !show && 'overflow-hidden')}>
        <div className="flex flex-col gap-3 pt-4">{children}</div>
      </div>
    </div>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return <p className="px-1 text-sm font-extrabold text-ink">{children}</p>;
}

export function RepeatPicker({ value, onChange, allowAfterDone = false, anchor, weekStartsOn = 1 }: {
  value?: RepeatRule;
  /** undefined = does not repeat */
  onChange(rule: RepeatRule | undefined): void;
  allowAfterDone?: boolean;
  /** start day for new schedule rules; default today */
  anchor?: LocalDay;
  weekStartsOn?: 0 | 1;
}) {
  const today = useToday();
  const reduced = useReducedMotion();
  const rule = useMemo(() => safeRule(value), [value]);
  const key = JSON.stringify(rule ?? null);
  // Without an explicit start, editing an existing rule keeps counting from where it began.
  const [begun, setBegun] = useState(rule?.mode === 'schedule' ? rule.anchor : undefined);
  const start = anchor !== undefined && isLocalDay(anchor) ? anchor : (begun ?? today);

  const [form, setForm] = useState(() => formOf(rule, start));
  const [seen, setSeen] = useState(key);
  const [custom, setCustom] = useState(() => presetOf(rule) === 'custom');
  const [untilText, setUntilText] = useState(form.until ?? '');
  if (seen !== key) {
    // The value changed from outside: follow it.
    setSeen(key);
    setForm(formOf(rule, start));
    setCustom(presetOf(rule) === 'custom');
    setBegun(rule?.mode === 'schedule' ? rule.anchor : undefined);
    setUntilText(rule?.mode === 'schedule' ? (rule.until ?? '') : '');
  }

  const emit = (next: RepeatRule | undefined): void => {
    setSeen(JSON.stringify(next ?? null));
    if (JSON.stringify(next ?? null) !== key) onChange(next);
  };
  const change = (patch: Partial<Form>): void => {
    const next = { ...form, ...patch };
    if (next.unit === 'year') next.afterDone = false;
    setForm(next);
    emit(ruleOf(next, start));
  };
  const choose = (preset: Preset): void => {
    haptics.light();
    setCustom(preset === 'custom');
    setUntilText('');
    if (preset === 'none') {
      setForm(blankForm(start));
      emit(undefined);
      return;
    }
    const base = PRESET_RULE[preset];
    if (preset === 'custom') {
      if (!rule) change({});
      return;
    }
    if (!base) return;
    const next = { ...blankForm(start), ...base };
    setForm(next);
    emit(ruleOf(next, start));
  };

  const selected: Preset = custom ? 'custom' : presetOf(rule);
  const order = Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7);
  const schedule = !form.afterDone;
  const first = rule?.mode === 'schedule' ? rule.anchor : start;
  const nextDays = useMemo(
    () => (rule?.mode === 'schedule' ? occurrencesBetween(rule, rule.anchor, addMonths(rule.anchor, 36), 3) : []),
    [rule],
  );
  const untilBad = untilText !== '' && (!isLocalDay(untilText) || untilText < first);

  return (
    <div className="@container/picker flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap gap-2" role="group" aria-label={PICKER.presetsLabel}>
        {PRESETS.map((p) => (
          <Chip key={p} selected={selected === p} onClick={() => choose(p)}>
            {PICKER.presets[p]}
          </Chip>
        ))}
      </div>

      <Reveal show={custom}>
        <Stepper label={PICKER.every} value={form.every} min={1} max={Math.max(99, form.every)} onChange={(every) => change({ every })} />
        <SegmentedControl
          label={PICKER.unit}
          options={UNITS.map((u) => ({ value: u, label: PICKER.units[u] }))}
          value={form.unit}
          onChange={(unit) => change({ unit })}
        />
        {schedule && form.unit === 'week' && (
          <div role="group" aria-label={PICKER.weekdays} className="grid grid-cols-7 @max-[16rem]/picker:grid-cols-4">
            {order.map((w) => {
              const on = form.weekdays.includes(w);
              return (
                <button
                  key={w}
                  type="button"
                  aria-pressed={on}
                  aria-label={WEEKDAY_LONG[w]}
                  className="group grid h-11 min-w-0 place-items-center"
                  onClick={() => {
                    if (on && form.weekdays.length === 1) return; // one day always stays on
                    haptics.light();
                    change({ weekdays: on ? form.weekdays.filter((d) => d !== w) : [...form.weekdays, w].sort((x, y) => x - y) });
                  }}
                >
                  <span
                    className={cx('grid aspect-square w-[calc(100%-0.25rem)] max-w-10 place-items-center rounded-full border-[1.5px] text-sm font-extrabold transition-transform duration-150 ease-squish',
                      'group-active:scale-x-110 group-active:scale-y-90 motion-reduce:transition-none motion-reduce:group-active:scale-100',
                      on ? 'border-primary bg-primary text-primary-ink' : 'border-line-strong bg-surface text-ink-2')}
                  >
                    {WEEKDAY_ABBR[w].slice(0, 2)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {schedule && form.unit === 'month' && (
          <>
            <SegmentedControl
              label={PICKER.monthMode}
              options={[{ value: 'day', label: PICKER.onDay }, { value: 'last', label: PICKER.lastDay }]}
              value={form.lastDay ? 'last' : 'day'}
              onChange={(v) => change({ lastDay: v === 'last' })}
            />
            {!form.lastDay && (
              <Stepper label={PICKER.onDay} value={form.monthDay} min={1} max={31} onChange={(monthDay) => change({ monthDay })} />
            )}
            {!form.lastDay && form.monthDay > 28 && <p className="px-1 text-sm font-semibold text-ink-2">{PICKER.shortMonths}</p>}
          </>
        )}
        {form.unit === 'year' && <p className="px-1 text-sm font-semibold text-ink-2">{PICKER.yearLine(shortDate(first))}</p>}

        {allowAfterDone && form.unit !== 'year' && (
          <div className="flex flex-col gap-2 pt-1">
            <Heading>{PICKER.countFrom}</Heading>
            <div role="radiogroup" aria-label={PICKER.countFrom} className="flex flex-col gap-2">
              {COUNT_FROM.map((c) => {
                const on = form.afterDone === c.afterDone;
                return (
                  <button
                    key={c.label}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={`${c.label}. ${c.help}`}
                    tabIndex={on ? 0 : -1}
                    className={cx('flex min-h-14 items-center gap-3 rounded-card border-[1.5px] px-3 py-2 text-left', on ? 'border-primary bg-primary-soft' : 'border-line-strong bg-surface')}
                    onClick={() => change({ afterDone: c.afterDone })}
                    onKeyDown={(event) => {
                      if (!/^Arrow/.test(event.key)) return;
                      event.preventDefault();
                      const other = event.currentTarget.nextElementSibling ?? event.currentTarget.previousElementSibling;
                      if (other instanceof HTMLElement) {
                        other.focus();
                        other.click();
                      }
                    }}
                  >
                    <span aria-hidden="true" className={cx('grid size-5 shrink-0 place-items-center rounded-full border-2', on ? 'border-primary' : 'border-line-strong')}>
                      {on && <span className="size-2.5 rounded-full bg-primary" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-extrabold text-ink">{c.label}</span>
                      <span className="block text-sm font-semibold text-ink-2">{c.help}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <Reveal show={schedule}>
          <Heading>{PICKER.ends}</Heading>
          <SegmentedControl
            label={PICKER.ends}
            options={[{ value: 'never', label: PICKER.never }, { value: 'date', label: PICKER.onDate }]}
            value={untilText === '' ? 'never' : 'date'}
            onChange={(v) => {
              const until = v === 'date' ? addMonths(first, 3) : undefined;
              setUntilText(until ?? '');
              change({ until });
            }}
          />
          {untilText !== '' && (
            <TextField
              type="date"
              label={PICKER.endDate}
              value={untilText}
              min={first}
              error={untilBad ? PICKER.endTooEarly : undefined}
              onChange={(text) => {
                // A cleared date input means "never"; a half-typed or early date waits for a usable one.
                setUntilText(text);
                if (text === '') change({ until: undefined });
                else if (isLocalDay(text) && text >= first) change({ until: text });
              }}
            />
          )}
        </Reveal>
      </Reveal>

      {rule && (
        <div className="mt-4 rounded-card border border-line bg-surface-2 px-4 py-3" aria-live="polite">
          <p className="font-display text-lg leading-snug font-semibold text-ink first-letter:uppercase">{describeRepeat(rule)}</p>
          {rule.mode === 'schedule' ? (
            <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-sm font-bold text-ink-2 [perspective:300px]">
              <span>{PICKER.next}</span>
              {nextDays.map((d, i) => (
                <motion.span
                  key={`${i}.${d}`}
                  className="nums inline-block whitespace-nowrap"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, rotateX: -80 }}
                  animate={reduced ? { opacity: 1 } : { opacity: 1, rotateX: 0 }}
                  transition={{ duration: 0.22, delay: reduced ? 0 : i * 0.05 }}
                >
                  {weekdayDate(d)}{i < nextDays.length - 1 ? ' ·' : ''}
                </motion.span>
              ))}
            </p>
          ) : (
            <p className="mt-1 text-sm font-bold text-ink-2">{PICKER.nextAfterDone(rule.every, rule.unit)}</p>
          )}
        </div>
      )}
    </div>
  );
}
