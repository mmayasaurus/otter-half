// A4: the list of Your Days, and the sheet that adds or changes one. The Locker embeds the same editor.
import { type ReactElement, useState } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, Card, Chip, ChipGroup, confirmDialog, EmptyState, ListRow, Select, Sheet, Switch, TextField, toast } from '@/core/ui';
import { YOUR_DAY_ICONS } from '../calendar/compose';
import { longDate, monthName, ymd } from '../calendar/dates';
import { LABEL_MAX, maxDayOfMonth, validateYourDay } from '../calendar/yourdays';
import { nextOf } from '../core';
import { usePrepPrompts, useSnap, useYourDays } from '../hooks';
import { t } from '../strings';
import type { YourDay } from '../types';
import { yearsWords } from '../words';
import { DayGarland } from './art';
import { PrepCard } from './pieces';
import { DAY_TONE } from './tones';

type Draft = Omit<YourDay, 'id'>;
const range = (from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => String(from + (to < from ? -i : i)));
const short = (label: string) => [...label].slice(0, LABEL_MAX).join('');

function Starters({ onPick }: { onPick(d: Pick<Draft, 'label' | 'kind' | 'honours'>): void }): ReactElement {
  const { me, partner } = useSnap().people;
  const list: { icon: string; text: string; pick: Pick<Draft, 'label' | 'kind' | 'honours'> }[] = [
    { icon: '💞', text: t('days.start.anniversary'), pick: { label: t('days.start.anniversary'), kind: 'anniversary', honours: 'both' } },
    { icon: '🌅', text: t('days.start.first'), pick: { label: t('days.start.first'), kind: 'custom', honours: 'both' } },
  ];
  if (partner) {
    const text = t('days.start.partner', { name: partner.name });
    list.push({ icon: '🎂', text, pick: { label: short(text), kind: 'birthday', honours: partner.id } });
  }
  if (me) {
    // the label is read on both phones, so it says whose birthday it is
    const label = short(t('days.mineShared', { name: me.name }));
    list.push({ icon: '🎂', text: t('days.start.mine'), pick: { label, kind: 'birthday', honours: me.id } });
  }
  list.push({ icon: '🎏', text: t('days.start.else'), pick: { label: '', kind: 'custom', honours: 'both' } });
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((s) => <Chip key={s.text} icon={s.icon} onClick={() => onPick(s.pick)}>{s.text}</Chip>)}
    </div>
  );
}

export function changesOf(before: Draft, after: Draft): Partial<Draft> {
  const keys = ['label', 'year', 'kind', 'honours'] as const;
  return {
    ...Object.fromEntries(keys.filter((k) => before[k] !== after[k]).map((k) => [k, after[k]])),
    // the two halves of a date go together
    ...(before.month !== after.month || before.day !== after.day ? { month: after.month, day: after.day } : null),
  };
}

function DayForm({ day, onClose }: { day: YourDay | null; onClose(): void }): ReactElement {
  const { today, people: { me, partner } } = useSnap();
  const { add, update, remove } = useYourDays();
  const prep = usePrepPrompts().find((p) => p.yourDay.id === day?.id);
  const { y, m, d } = ymd(today);
  const [draft, setDraft] = useState<Draft>(() => (day ? { ...day } : { label: '', month: m, day: d, kind: 'custom', honours: 'both' }));
  // What the form started from. Only my own changes are saved, so an edit made meanwhile on the other phone stays.
  const [opened] = useState(draft);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<Draft>) => {
    setError(undefined);
    setDraft((old) => {
      const next = { ...old, ...patch };
      return { ...next, day: Math.min(next.day, maxDayOfMonth(next.month)) };
    });
  };

  const save = async () => {
    if (!validateYourDay(draft, y)) return setError(t('days.invalid'));
    setSaving(true);
    try {
      if (day) {
        await update(day.id, changesOf(opened, draft));
      } else {
        const r = await add(draft);
        if ('error' in r) return setError(t(r.error === 'full' ? 'days.full' : 'days.invalid'));
      }
      sfx.play('success');
      haptics.light();
      toast(t('days.saved'), { tone: 'good' });
      onClose();
    } catch (e) {
      console.warn('[almanac] the day was not saved', e);
      setError(t('days.failed'));
    } finally {
      setSaving(false);
    }
  };
  const takeOff = async () => {
    if (!day) return;
    const sure = await confirmDialog({
      title: t('days.remove.title', { label: day.label }), body: t('days.remove.body'), confirmLabel: t('days.remove.confirm'), cancelLabel: t('days.remove.cancel'),
    });
    if (!sure) return;
    onClose(); // first, so the sheet is gone before its day is
    try {
      await remove(day.id);
    } catch (e) {
      console.warn('[almanac] the day was not removed', e);
      toast(t('days.failed'), { tone: 'bad' });
    }
  };

  return (
    <Sheet open onClose={onClose} title={t(day ? 'days.edit' : 'days.new')} tone={DAY_TONE[draft.kind]}
      footer={<Button block loading={saving} onClick={() => void save()}>{t('days.save')}</Button>}>
      <div className="flex flex-col gap-5 pb-2">
        {prep && <PrepCard key={prep.yourDay.id} prompt={prep} />}
        {!day && <Starters onPick={set} />}
        <TextField label={t('days.label')} hint={t('days.label.hint')} value={draft.label} maxLength={LABEL_MAX} error={error} onChange={(label) => set({ label })} />
        <div className="grid grid-cols-[3fr_2fr] gap-3">
          <Select label={t('days.month')} value={String(draft.month)} onChange={(v) => set({ month: Number(v) })}
            options={range(1, 12).map((v) => ({ value: v, label: monthName(Number(v)) }))} />
          <Select label={t('days.day')} value={String(draft.day)} onChange={(v) => set({ day: Number(v) })} options={range(1, maxDayOfMonth(draft.month))} />
        </div>
        {draft.month === 2 && draft.day === 29 && <p className="text-sm text-ink-2">{t('days.leap')}</p>}
        <Switch label={t('days.useYear')} description={t('days.useYear.hint')} value={draft.year !== undefined} onChange={(on) => set({ year: on ? y : undefined })} />
        {draft.year !== undefined && (
          <Select label={t('days.yearField')} value={String(draft.year)} onChange={(v) => set({ year: Number(v) })} options={range(y, 1900)} />
        )}
        <ChipGroup label={t('days.kind')} value={draft.kind} onChange={(kind) => set({ kind, ...(kind === 'anniversary' ? { honours: 'both' as const } : null) })}
          options={(['anniversary', 'birthday', 'custom'] as const).map((value) => ({ value, label: t(`days.kind.${value}`) }))} />
        {draft.kind !== 'anniversary' && me && (
          <ChipGroup label={t('days.whose')} value={draft.honours ?? 'both'} onChange={(honours) => set({ honours })}
            options={[
              { value: 'both', label: t('days.whose.both') }, { value: me.id, label: t('days.whose.mine') },
              ...(partner ? [{ value: partner.id, label: t('days.whose.partner', { name: partner.name }) }] : []),
            ]} />
        )}
        {day && <Button variant="ghost" block onClick={() => void takeOff()}>{t('days.remove')}</Button>}
      </div>
    </Sheet>
  );
}

/** `editing` is 'new', an id, or null. Pass it with `onEdit` to keep it in the address. */
export function DaysList({ editing, onEdit }: { editing: string | null; onEdit(id: string | null): void }): ReactElement {
  const { days, canAdd } = useYourDays();
  const { today } = useSnap();
  const day = editing && editing !== 'new' ? (days.find((d) => d.id === editing) ?? null) : null;
  return (
    <div className="flex flex-col gap-4">
      {days.length === 0 ? (
        <EmptyState icon={<EmptyArt />} title={t('days.empty.title')} body={t('days.empty.body')} action={<Button onClick={() => onEdit('new')}>{t('days.add')}</Button>} />
      ) : (
        <>
          <div className="flex flex-col items-center gap-3">
            <DayGarland key={days[0].id} kind={days[0].kind} label={days[0].label} width={240} />
            <p className="self-start text-ink-2">{t('days.header')}</p>
          </div>
          <Card padded={false}>
            {days.map((d) => {
              const { date, years } = nextOf(d, today);
              return (
                <ListRow key={d.id} leading={YOUR_DAY_ICONS[d.kind]} tone={DAY_TONE[d.kind]} clamp={false} title={d.label} onClick={() => onEdit(d.id)}
                  subtitle={`${longDate(date)}${years ? ` · ${yearsWords(years)}` : ''}`} />
              );
            })}
          </Card>
          {canAdd ? <Button block variant="secondary" onClick={() => onEdit('new')}>{t('days.add')}</Button> : <p className="text-center text-ink-2">{t('days.full')}</p>}
        </>
      )}
      {(editing === 'new' || day) && <DayForm key={editing} day={day} onClose={() => onEdit(null)} />}
    </div>
  );
}

function EmptyArt(): ReactElement {
  return <span className="flex"><DayGarland kind="custom" width={84} /></span>;
}

export function YourDaysEditor(): ReactElement {
  const [editing, setEditing] = useState<string | null>(null);
  return <DaysList editing={editing} onEdit={setEditing} />;
}
