// Adding or changing a key date (spec 3.6, 6.6). No holiday is ever suggested.
import { useRef, useState, type ReactElement } from 'react';
import { Button, Chip, EmojiPicker, Screen, Skeleton, Switch, TextField, confirmDialog, toast } from '@/core/ui';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { WhoChips, saveKeyDate, type KeyDate, type KeyDateKind } from '@/kits/us-common-kit';
import { DATE_TITLE_MAX, routes, type Who } from '../model';
import { DATE_PRESETS, presetOf } from '../content/dates';
import { fill } from '../content/copy';
import { background } from '../data/core';
import { useCalendar } from '../data/hooks';
import { DayField } from '../ui/fields';
import { Gone } from './EventDetail';

interface DateForm { kind: KeyDateKind; title: string; day: string; emoji: string; ownEmoji: boolean; yearly: boolean; who: Who }

export function DateEditor({ dateId }: { dateId: string | null }): ReactElement {
  const c = useCalendar();
  const date = dateId ? c.dates.find((d) => d.id === dateId) : undefined;
  if (dateId && !date) return c.loading ? <Screen title="Change countdown"><Skeleton className="h-48 rounded-card" /></Screen> : <Gone />;
  return <Editor key={dateId ?? 'new'} date={date} />;
}

function Editor({ date }: { date?: KeyDate }): ReactElement {
  const c = useCalendar();
  const nav = useNav();
  const [first] = useState<DateForm>(() => (date
    ? { kind: date.kind, title: date.title, day: date.day, emoji: date.emoji ?? presetOf(date.kind).emoji, ownEmoji: !!date.emoji && date.emoji !== presetOf(date.kind).emoji, yearly: date.yearly, who: date.who }
    : { kind: 'countdown', title: '', day: '', emoji: presetOf('countdown').emoji, ownEmoji: false, yearly: false, who: 'both' }));
  const [f, set] = useState(first);
  const [choosing, setChoosing] = useState(false);
  const [tried, setTried] = useState(false);
  const fixed = date?.fixed === 'together-since';
  const preset = presetOf(f.kind);
  const name = c.partner?.name;

  const pickKind = (kind: KeyDateKind): void => {
    const p = presetOf(kind);
    set({
      ...f, kind, yearly: p.yearly, emoji: f.ownEmoji ? f.emoji : p.emoji,
      who: kind === 'birthday' ? (c.partner?.id ?? c.me.id) : f.kind === 'birthday' ? 'both' : f.who,
    });
  };
  const suggestions = preset.titles.filter((t) => name || !t.includes('{name}')).map((t) => fill(t, { name: name ?? '' }));

  const titleError = f.title.trim() ? undefined : 'Give it a name first';
  const dayError = !f.day ? 'Pick a day' : fixed && f.day > c.today ? 'That one is still to come' : !f.yearly && f.day < c.today && f.day !== first.day ? 'Pick today or a day to come' : undefined;
  const saved = useRef(false);
  const save = (): void => {
    setTried(true);
    if (titleError || dayError || saved.current) return;
    saved.current = true;
    background('saving a date', saveKeyDate({
      ...(date ? { id: date.id } : {}), kind: f.kind, title: f.title.trim(), day: f.day, yearly: f.yearly, who: f.who, emoji: f.emoji,
    }));
    sfx.play('success', { volume: 0.6 });
    toast(date ? 'Saved' : 'On the shelf', { icon: f.emoji, key: 'us-calendar.date' });
    if (date) nav.back();
    else nav.go(routes.shelf, { replace: true });
  };
  const leave = (): void => {
    if (JSON.stringify(f) === JSON.stringify(first)) return nav.back();
    void confirmDialog({ title: 'Leave without saving?', confirmLabel: 'Leave', cancelLabel: 'Keep editing' }).then((yes) => yes && nav.back());
  };

  return (
    <Screen title={date ? 'Change countdown' : 'New countdown'} back={leave} footer={<Button block onClick={save}>{date ? 'Save' : 'Add to the shelf'}</Button>}>
      <div className="space-y-5">
        {fixed ? <p className="text-ink-2">The day you two started. Its yearly countdown and the day milestones follow this date.</p> : (
          <>
            <div role="group" aria-label="Kind of day" className="flex flex-wrap gap-2">
              {DATE_PRESETS.map((p) => <Chip key={p.kind} icon={p.emoji} selected={f.kind === p.kind} onClick={() => pickKind(p.kind)}>{p.label}</Chip>)}
            </div>
            <div>
              <TextField label="Title" value={f.title} onChange={(title) => set({ ...f, title })} maxLength={DATE_TITLE_MAX} error={tried ? titleError : undefined} leading={f.emoji} />
              <div role="group" aria-label="Title ideas" className="mt-2 flex flex-wrap gap-2">
                {suggestions.map((t) => (
                  <Chip key={t} selected={f.title === t} onClick={() => set({ ...f, title: t, who: t === 'My birthday' ? c.me.id : f.who })}>{t}</Chip>
                ))}
              </div>
            </div>
          </>
        )}
        <DayField label="Day" value={f.day} onChange={(day) => set({ ...f, day })} error={tried ? dayError : undefined} min={f.yearly ? undefined : c.today} />
        {f.kind === 'birthday' && <p className="-mt-3 px-1 text-sm text-ink-2">With the year of birth, the countdown says how old.</p>}
        {preset.yearlyChoice && <Switch label="Every year" value={f.yearly} onChange={(yearly) => set({ ...f, yearly })} />}
        {!fixed && (
          <>
            <div>
              <p className="mb-1.5 px-1 text-sm font-extrabold">{f.kind === 'birthday' ? 'Whose birthday' : 'Whose'}</p>
              <WhoChips label={f.kind === 'birthday' ? 'Whose birthday' : 'Whose'} value={f.who} onChange={(who) => set({ ...f, who })} />
            </div>
            <Button size="sm" variant="secondary" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}>{f.emoji} Change the emoji</Button>
            {choosing && <EmojiPicker label="Emoji" value={f.emoji} onChange={(emoji) => {
              set({ ...f, emoji, ownEmoji: true });
              setChoosing(false);
            }} />}
          </>
        )}
      </div>
    </Screen>
  );
}
