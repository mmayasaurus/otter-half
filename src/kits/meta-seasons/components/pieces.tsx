// The pieces other screens put on themselves: the season badge, the ribbon, and the cards for home.
import { ChevronRight } from 'lucide-react';
import { type ReactElement, useEffect, useRef, useState } from 'react';
import { go } from '@/core/nav';
import { Button, Card, Chip, cx, TextArea } from '@/core/ui';
import { NOTE_MAX, saveMine } from '../actions';
import { lineOfTheDay, SEASON_ICONS } from '../calendar/compose';
import { longDate } from '../calendar/dates';
import { openPathGifts } from '../core';
import { keepDraft, prepDraft, readDraft } from '../drafts';
import { useAlmanac, useSeasonPath, useSnap } from '../hooks';
import { almanacCore } from '../store';
import { t } from '../strings';
import type { AlmanacEntry, PrepPrompt } from '../types';
import { DayGarland, MoonGlyph, Scene } from './art';
import { PathTrail } from './PathTrail';
import { entryTone, pathTone, SEASON_TONE } from './tones';

/** "Winter" with its icon, and the moon beside it. Turns over like a page on the first open of a new season. */
export function SeasonBadge({ size = 'sm', showMoon = true, onPress }: { size?: 'sm' | 'md'; showMoon?: boolean; onPress?: () => void }): ReactElement {
  const now = useAlmanac();
  const snap = useSnap();
  const moon = showMoon && snap.mine.showMoon !== false;
  const seen = snap.mine.seasonSeen;
  const [flip, setFlip] = useState(false);
  useEffect(() => {
    if (!snap.ready || !snap.people.me || seen === now.seasonKey) return;
    if (seen !== undefined) setFlip(true);
    saveMine(almanacCore(), { seasonSeen: now.seasonKey }).catch(() => undefined);
  }, [snap.ready, snap.people.me, seen, now.seasonKey]);

  const big = size === 'md';
  const body = (
    <>
      <span className={cx('grid flex-none place-items-center rounded-full bg-tone-soft', flip && 'al-flip')} style={{ width: big ? 48 : 28, height: big ? 48 : 28, fontSize: big ? 24 : 15 }} aria-hidden>
        {SEASON_ICONS[now.season]}
      </span>
      <span className={cx('font-display font-bold text-ink', big ? 'al-title' : 'text-base')}>{now.seasonName}</span>
      {moon && (
        <span className="grid place-items-center rounded-full grid-flow-col gap-1" style={now.moon === 'full' ? { boxShadow: '0 0 0 4px color-mix(in oklab, var(--oh-shell) 24%, transparent)' } : undefined}>
          <MoonGlyph age={now.moonAge} size={big ? 26 : 20} south={now.hemisphere === 'south'} />
          {now.moon === 'new' && <DarkWaterStars />}
        </span>
      )}
    </>
  );
  const shared = 'inline-flex max-w-full flex-wrap items-center gap-2';
  return onPress ? (
    <button type="button" data-tone={SEASON_TONE[now.season]} className={cx(shared, 'min-h-11 rounded-full pe-2')} onClick={onPress}>{body}</button>
  ) : (
    <span data-tone={SEASON_TONE[now.season]} className={shared}>{body}</span>
  );
}

/** On Dark-Water Nights the sky has more to show. */
function DarkWaterStars(): ReactElement {
  return (
    <svg width="22" height="12" viewBox="0 0 22 12" aria-hidden>
      {[[3, 8, 1.4], [10, 3, 1.8], [18, 8, 1.2]].map(([x, y, r], i) => (
        <circle key={x} className="al-twinkle" style={{ animationDelay: `${-i}s` }} cx={x} cy={y} r={r} fill="var(--oh-pearl)" />
      ))}
    </svg>
  );
}

/** Where a day's entry is read. */
export function entryLink(e: Pick<AlmanacEntry, 'id' | 'kind'>, raftDayNumber: number | null): string {
  if (e.kind === 'your-day') return `/almanac/days/${e.id.slice('yours.'.length)}`;
  if (e.kind === 'raft-day' && raftDayNumber) return `/almanac/raft-days/${raftDayNumber}`;
  if (e.kind === 'tide') return `/almanac/tide/${e.id}`;
  return '/almanac';
}

/** The one entry worth naming today, on one line. Null on an ordinary day. */
export function TodayRibbon(): ReactElement | null {
  const now = useAlmanac();
  const e = now.headline;
  if (!e) return null;
  return (
    <span data-tone={entryTone(e)} className="flex min-w-0 items-center gap-2 rounded-xl bg-tone-soft px-3 py-2 text-sm font-semibold text-ink">
      <span aria-hidden>{e.icon}</span>
      <span className="min-w-0 break-words">
        {now.yourDays.length > 1 && e.kind === 'your-day' ? t('home.together', { title: e.title, more: now.yourDays[1].label }) : e.title}
        {e.kind === 'your-day' && e.line ? <span className="font-normal text-ink-2"> · {e.line}</span> : null}
      </span>
    </span>
  );
}

/** Where the first thing to open is: the active path, another path, or a small tide. */
export function giftLink(snap: ReturnType<typeof useSnap>): string | null {
  const gifts = openPathGifts(snap);
  if (gifts.some((g) => g.pathId === snap.paths.active.id)) return '/almanac/paths';
  if (gifts.length > 0) return `/almanac/paths/${gifts[0].pathId}`;
  return snap.tideGifts.length > 0 ? `/almanac/tide/${snap.tideGifts[0].tide.id}` : null;
}

export function SeasonPathCard(): ReactElement {
  const snap = useSnap();
  const view = useSeasonPath();
  const { yourDays, headline } = snap.now;
  const gift = giftLink(snap);
  return (
    <Card as="section" tone={pathTone(view.active.id)} className="flex flex-col gap-3 bg-surface" aria-label={t('year.paths')}>
      <button type="button" className="flex min-h-11 items-center justify-between gap-3 text-start" onClick={() => go('/almanac/paths')}>
        <span className="min-w-0">
          <span className="block font-display text-lg font-bold text-ink">{view.allWalked ? t('paths.allWalked') : view.active.title}</span>
          <span className="block text-sm text-ink-2">{view.allWalked ? t('paths.allWalked.body') : t('paths.step', { n: view.steps })}</span>
        </span>
        <ChevronRight aria-hidden className="flex-none text-ink-3" size={20} />
      </button>
      {yourDays[0] && <div className="flex justify-center"><DayGarland kind={yourDays[0].kind} label={yourDays[0].label} width={200} /></div>}
      {!view.allWalked && <PathTrail pathId={view.active.id} window={7} />}
      {headline && <TodayRibbon />}
      {gift && <Button block variant="accent" onClick={() => go(gift)}>{t('home.gift')}</Button>}
    </Card>
  );
}

/** Before paths open: the calendar alone, and only on a day with something on it. */
export function CalendarCard(): ReactElement {
  const snap = useSnap();
  const { headline, yourDays, raftDayNumber } = snap.now;
  const gift = snap.tideGifts[0];
  return (
    <Card as="section" padded={false} className="overflow-hidden" aria-label={t('almanac.title')}>
      {headline?.kind === 'tide' && <Scene id={headline.id as `tide.${string}`} height={84} />}
      <div className="flex flex-col gap-3 p-4">
        <SeasonBadge size="md" />
        {yourDays[0] && <div className="flex justify-center"><DayGarland kind={yourDays[0].kind} label={yourDays[0].label} /></div>}
        <TodayRibbon />
        <p className="text-ink-2">{lineOfTheDay(snap.now, { moon: snap.mine.showMoon !== false })}</p>
        <Button block variant={gift ? 'accent' : 'secondary'} onClick={() => go(gift ? `/almanac/tide/${gift.tide.id}` : headline ? entryLink(headline, raftDayNumber) : '/almanac')}>
          {gift ? t('home.gift') : t('home.look')}
        </Button>
      </div>
    </Card>
  );
}

/** Only on the preparing phone. The note saves itself, privately, a moment after typing stops. */
export function PrepCard({ prompt, onDone }: { prompt: PrepPrompt; onDone?: () => void }): ReactElement {
  const { yourDay, date, idea } = prompt;
  const draftId = prepDraft(useSnap().people.me?.id ?? '', yourDay.id, date);
  const [draft] = useState(() => readDraft(draftId));
  const [note, setNote] = useState(draft ?? prompt.note);
  const [dirty, setDirty] = useState(draft !== null);
  const [failed, setFailed] = useState(false);
  const save = useRef<() => void>(() => undefined);
  save.current = () => {
    if (!dirty) return;
    setDirty(false);
    prompt.setNote(note).then(
      () => {
        setFailed(false);
        if (readDraft(draftId) === note) keepDraft(draftId, null);
      },
      (e: unknown) => {
        console.warn('[almanac] the plan was not saved', e);
        setFailed(true);
      },
    );
  };
  useEffect(() => {
    if (!dirty && !failed) setNote(prompt.note);
  }, [prompt.note, dirty, failed]);
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => save.current(), 700);
    return () => clearTimeout(timer);
  }, [note, dirty]);
  useEffect(() => {
    // a phone that puts the app away may not give the timer its turn
    const away = () => {
      if (document.visibilityState === 'hidden') save.current();
    };
    document.addEventListener('visibilitychange', away);
    return () => {
      document.removeEventListener('visibilitychange', away);
      save.current();
    };
  }, []);
  const label = t('prep.title', { label: yourDay.label, date: longDate(date) });
  return (
    <Card as="section" tone={entryTone({ kind: 'your-day', tags: [yourDay.kind] })} className="flex flex-col gap-3 bg-surface" aria-label={label}>
      <div className="flex justify-center"><DayGarland kind={yourDay.kind} label={yourDay.label} width={190} /></div>
      <h3 className="font-display text-lg font-bold text-ink">{label}</h3>
      <p className="rounded-xl bg-tone-soft px-3 py-2 text-ink">{idea}</p>
      <div className="flex flex-wrap gap-2">
        <Chip icon="✉️" onClick={() => go('/hub?q=note')}>{t('prep.chip.note')}</Chip>
        <Chip icon="🗓️" onClick={() => go('/hub?q=date')}>{t('prep.chip.plan')}</Chip>
        <Chip icon="🎁" onClick={() => go('/hub?q=gift')}>{t('prep.chip.gift')}</Chip>
      </div>
      <TextArea
        label={t('prep.note')} placeholder={t('prep.note.placeholder')} hint={t('prep.private')} value={note} minRows={2} maxLength={NOTE_MAX}
        error={failed ? t('raft.failed') : undefined} onBlur={() => save.current()}
        onChange={(value) => {
          setNote(value);
          setDirty(true);
          keepDraft(draftId, value);
        }}
      />
      {!prompt.dismissed && (
        <Button
          variant="secondary" block
          onClick={() => {
            save.current();
            prompt.dismiss().catch(() => undefined);
            onDone?.();
          }}
        >
          {t('prep.done')}
        </Button>
      )}
    </Card>
  );
}
