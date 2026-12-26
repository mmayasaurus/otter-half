// Day and time with quick picks, on whose clock, and what that is for the other person.
import type { ReactElement } from 'react';
import { now } from '@/core/sdk';
import { Chip, SegmentedControl, Switch, TextField } from '@/core/ui';
import { timeForBoth } from '@/kits/us-common-kit';
import { PROBLEMS } from './copy';
import { instantOf } from './logic';
import { LIMITS, type DraftRule } from './model';
import { addDays, clockIn, quickTimes, tzOffsetMs } from './time';
import type { Us } from './useNotes';

export type AtRule = Extract<DraftRule, { rk: 'at' }>;

export function freshAt(us: Us): AtRule {
  const zone = us.theirTz && us.partner ? 'theirs' : 'mine';
  const today = clockIn(now(), zone === 'theirs' ? us.theirTz ?? us.myTz : us.myTz).day;
  return { rk: 'at', day: addDays(today, 1), time: '09:00', zone, surprise: false };
}
/** Do our clocks differ at that moment? Otherwise there is only one time to choose. */
export function zonesDiffer(rule: AtRule, us: Us): boolean {
  if (!us.partner || !us.theirTz) return false;
  const at = instantOf(rule, us) ?? now();
  return tzOffsetMs(at, us.myTz) !== tzOffsetMs(at, us.theirTz);
}

export function DateTimeField({ rule, us, problem, onChange }: { rule: AtRule; us: Us; problem?: 'soon' | 'far' | 'no-time' | null; onChange(rule: AtRule): void }): ReactElement {
  const split = zonesDiffer(rule, us);
  const theirs = split && rule.zone === 'theirs';
  const tz = theirs ? us.theirTz ?? us.myTz : us.myTz;
  const today = clockIn(now(), tz).day;
  const at = instantOf(rule, us);
  const both = at === null ? null : timeForBoth(at);
  const dayGap = both ? (theirs ? -both.theirDayOffset : both.theirDayOffset) : 0;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Quick picks">
        {quickTimes(now(), tz).map((q) => (
          <Chip key={q.id} size="sm" selected={rule.day === q.day && rule.time === q.time} onClick={() => onChange({ ...rule, day: q.day, time: q.time })}>{q.label}</Chip>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(9.25rem,1fr))] gap-2">
        <TextField label="Day" type="date" value={rule.day} min={today} max={addDays(today, LIMITS.maxDays)} onChange={(day) => onChange({ ...rule, day })} />
        <TextField label="Time" type="time" value={rule.time} onChange={(time) => onChange({ ...rule, time })} />
      </div>
      {split && (
        <SegmentedControl label="Whose clock" size="sm" value={rule.zone} onChange={(zone) => onChange({ ...rule, zone })}
          options={[{ value: 'theirs' as const, label: 'Their time' }, { value: 'mine' as const, label: 'My time' }]} />
      )}
      {split && both && (
        <p className="text-sm text-ink-2" data-helper>
          {theirs ? `That's ${both.mine} for you` : `That's ${both.theirs} for ${us.name}`}{dayGap > 0 ? ', the next day' : dayGap < 0 ? ', the day before' : ''}.
        </p>
      )}
      {problem && <p role="alert" className="text-sm font-bold text-bad">{PROBLEMS[problem]}</p>}
      <SurpriseSwitch value={rule.surprise === true} us={us} onChange={(surprise) => onChange({ ...rule, surprise })} />
    </div>
  );
}

export function SurpriseSwitch({ value, us, onChange }: { value: boolean; us: Us; onChange(on: boolean): void }): ReactElement {
  return <Switch label="Keep it a surprise" description={`It stays out of ${us.name}'s bay until it can be opened.`} value={value} onChange={onChange} />;
}
