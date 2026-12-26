// Shared switches that live here, and doors to the ones that live elsewhere (spec 3.12).
import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactElement } from 'react';
import { go, useNav } from '@/core/nav';
import { Card, ChipGroup, cx, ListRow, Section, SegmentedControl } from '@/core/ui';
import { ProfileSheet, useTogetherProfile, useWavesLeftToday, WAVE_CAP, type TogetherProfile } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { ROW } from './narrow';
import { APP_SETTINGS, useInstalled } from '../platform';
import { longWeekday, shortWeekday } from '../words';

const T = COPY.settings;
type Weekday = TogetherProfile['jarDay'];

/** Seven chips from the day your week starts on. */
export function JarDayChips({ value, onChange, hint }: { value: Weekday; onChange(day: Weekday): void; hint: string }): ReactElement {
  const [{ weekStartsOn }] = useTogetherProfile();
  return (
    <ChipGroup<Weekday>
      label={T.jar}
      hint={hint}
      options={Array.from({ length: 7 }, (_, i) => {
        const day = ((i + weekStartsOn) % 7) as Weekday;
        return { value: day, label: shortWeekday(day), ariaLabel: longWeekday(day) };
      })}
      value={value}
      onChange={onChange}
    />
  );
}

export function TogetherSettings(): ReactElement {
  const nav = useNav();
  const installed = useInstalled();
  const [profile, patch] = useTogetherProfile();
  const [zone, setZone] = useState(false);
  return (
    <Section title={T.title}>
      <Card padded={false}>
        {installed.has('us-tide-question') ? (
          <>
            <ListRow className={ROW} clamp={false} leading="🐚" title={T.depth} subtitle={T.depthSub} onClick={() => nav.open('us-tide-question', '/settings')} />
            <ListRow className={ROW} clamp={false} leading="💌" title={T.daily} subtitle={T.dailySub} onClick={() => nav.open('us-tide-question', '/settings')} />
          </>
        ) : null}
        <div className="border-t border-line p-4 first:border-t-0">
          <JarDayChips value={profile.jarDay} hint={T.jarSub} onChange={(jarDay) => patch({ jarDay })} />
        </div>
        <div className="flex flex-col gap-2 border-t border-line p-4">
          <span aria-hidden="true" className="px-1 text-sm font-bold text-ink">{T.week}</span>
          <SegmentedControl<0 | 1>
            label={T.week}
            options={[{ value: 0, label: longWeekday(0) }, { value: 1, label: longWeekday(1) }]}
            value={profile.weekStartsOn}
            onChange={(weekStartsOn) => patch({ weekStartsOn })}
          />
        </div>
        <div className="border-t border-line">
          {installed.has('us-chat') ? <ListRow className={ROW} clamp={false} leading="💬" title={T.seen} subtitle={T.seenSub} onClick={() => nav.open('us-chat', '/settings')} /> : null}
          <Waves />
          <ListRow className={ROW} clamp={false} leading="🧭" title={T.zone} onClick={() => setZone(true)} />
          <ListRow className={ROW} clamp={false} leading="🔔" title={T.notifications} onClick={() => go(APP_SETTINGS)} />
          <ListRow className={ROW} clamp={false} leading="🪄" title={T.setup} onClick={() => nav.go('/setup')} />
        </div>
      </Card>
      <ListRow className="text-ink-2" clamp={false} title={<span className="font-normal">{T.bigger}</span>} onClick={() => nav.go('/bigger-than-an-app')} />
      <ProfileSheet open={zone} onClose={() => setZone(false)} />
    </Section>
  );
}

function Waves(): ReactElement {
  const [open, setOpen] = useState(false);
  const left = useWavesLeftToday();
  const id = useId();
  return (
    <div className="border-y border-line first:border-t-0">
      <button type="button" className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-tone-soft text-xl leading-none">👋</span>
        <span className="min-w-0 flex-1 font-bold text-ink">{T.waves}</span>
        <ChevronDown aria-hidden="true" className={cx('size-5 shrink-0 text-ink-3 motion-safe:transition-transform', open && 'rotate-180')} />
      </button>
      <div id={id} hidden={!open} className="px-4 pb-4 text-ink-2">
        <p>{T.wavesBody}</p>
        <p className="nums mt-1 font-bold text-ink">You have {left} of {WAVE_CAP} left today.</p>
      </div>
    </div>
  );
}
