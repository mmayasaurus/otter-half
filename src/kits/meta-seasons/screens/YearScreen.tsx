// A1: the whole year at a glance, starting from this month.
import { Check, Settings2 } from 'lucide-react';
import { type PointerEvent, type ReactElement, type ReactNode, useMemo, useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import { back, go } from '@/core/nav';
import { Badge, Button, Card, Chip, cx, IconButton, ListRow, Screen, Section } from '@/core/ui';
import { lineOfTheDay, SEASON_ICONS } from '../calendar/compose';
import { addDays, addMonths, longDate, monthKey, monthName, ymd } from '../calendar/dates';
import { raftDayDate, raftDayNumberOn, raftDaysSoFar } from '../calendar/raftday';
import { tidesBetween, tideWindow } from '../calendar/tides';
import { sortByNext } from '../calendar/yourdays';
import { DayGarland, MoonGlyph, Scene, type SceneId } from '../components/art';
import { EntrySheet } from '../components/EntrySheet';
import { useGiftOpener } from '../components/GiftOpener';
import { SeasonBadge } from '../components/pieces';
import { SeasonQuestionSheet } from '../components/SeasonQuestionSheet';
import { entryTone, SEASON_TONE } from '../components/tones';
import { nextOf, openPathGifts } from '../core';
import { useAlmanacYear, useSnap } from '../hooks';
import { almanacCore } from '../store';
import { t } from '../strings';
import type { AlmanacEntry } from '../types';
import { entryDates } from '../words';

/** The header strip. During Glimmer Nights blue sparks follow a finger across the water. */
function TodayScene({ id }: { id: SceneId }): ReactElement {
  const reduced = useReducedMotion();
  const [sparks, setSparks] = useState<{ x: number; y: number; n: number }[]>([]);
  const glow = id === 'tide.glimmer-nights' && !reduced;
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const p = { x: e.clientX - box.left, y: e.clientY - box.top };
    setSparks((s) => {
      const last = s[s.length - 1];
      if (last && Math.hypot(last.x - p.x, last.y - p.y) < 14) return s;
      return [...s.slice(-7), { ...p, n: (last?.n ?? 0) + 1 }];
    });
  };
  return (
    <div className="relative" onPointerMove={glow ? move : undefined} onPointerDown={glow ? move : undefined}>
      <Scene id={id} height={116} />
      {sparks.map((s) => (
        <span key={s.n} className="al-spark" style={{ left: s.x, top: s.y }} aria-hidden />
      ))}
    </div>
  );
}

function TodayCard({ onEntry }: { onEntry(e: AlmanacEntry): void }): ReactElement {
  const snap = useSnap();
  const { now, today, mine, tideGifts } = snap;
  const moon = mine.showMoon !== false;
  const active = useMemo(
    () => almanacCore().between(today, today).filter((e) => e.kind !== 'season' && (moon || e.kind !== 'moon')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, moon, now],
  );
  const tide = active.find((e) => e.kind === 'tide');
  const washed = tideGifts.filter((g) => g.tide.id !== tide?.id);
  return (
    <Card as="section" padded={false} className="overflow-hidden" aria-label={t('year.today')}>
      <TodayScene id={(tide?.id as SceneId | undefined) ?? now.season} />
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <SeasonBadge size="md" />
          <p className="font-semibold text-ink-2">{longDate(today)}</p>
        </div>
        {now.yourDays[0] && <div className="flex justify-center"><DayGarland kind={now.yourDays[0].kind} label={now.yourDays[0].label} /></div>}
        <p className="text-ink">{lineOfTheDay(now, { moon })}</p>
        {(active.length > 0 || washed.length > 0) && (
          <div className="flex flex-wrap gap-2">
            {active.map((e) => <Chip key={e.id} icon={e.icon} tone={entryTone(e)} onClick={() => onEntry(e)}>{e.title}</Chip>)}
            {washed.map((g) => (
              <Chip key={g.claimId} icon={g.tide.gift.icon} tone="accent" onClick={() => go(`/almanac/tide/${g.tide.id}`)}>{t('year.washed')}</Chip>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

/** A row's second line with a badge under it: beside it, the badge would squeeze the words out at large text sizes. */
function Noted({ line, note }: { line: string; note: string }): ReactElement {
  return <span className="flex min-w-0 flex-col items-start gap-1.5"><span className="max-w-full [overflow-wrap:anywhere]">{line}</span><Badge tone="accent">{note}</Badge></span>;
}

function BigRows(): ReactElement {
  const s = useSnap();
  const { paths, today, settings } = s;
  const gifts = openPathGifts(s).length;
  const next = sortByNext(s.yourDays, today)[0];
  const pathLine = !paths.open
    ? paths.opensOn
      ? t('year.paths.locked', { level: paths.rule.level, date: longDate(paths.opensOn) })
      : t('year.paths.lockedLevel', { level: paths.rule.level })
    : paths.allWalked
      ? t('year.paths.walked')
      : t('year.paths.steps', { path: paths.active.title, n: paths.progress[paths.active.id].steps });
  const raft = (() => {
    if (!settings.pairedDay) return null;
    const isToday = raftDayNumberOn(today, settings.pairedDay);
    const n = isToday ?? raftDaysSoFar(today, settings.pairedDay) + 1;
    return t('year.raft.next', { n, date: longDate(raftDayDate(n, settings.pairedDay)) });
  })();
  return (
    <Card padded={false}>
      <ListRow leading="👣" clamp={false} title={t('year.paths')} onClick={() => go('/almanac/paths')}
        subtitle={gifts > 0 ? <Noted line={pathLine} note={t('year.paths.gifts', { n: gifts })} /> : pathLine} />
      <ListRow leading="🎏" clamp={false} title={t('year.days')} onClick={() => go('/almanac/days')}
        subtitle={next ? t('year.days.next', { label: next.label, date: longDate(nextOf(next, today).date) }) : t('year.days.empty')} />
      {raft && <ListRow leading="🛟" clamp={false} title={t('year.raft')} subtitle={raft} onClick={() => go('/almanac/raft-days')} />}
    </Card>
  );
}

function EntryRow({ e, onEntry }: { e: AlmanacEntry; onEntry(e: AlmanacEntry): void }): ReactElement {
  const { claims, tideGifts, today } = useSnap();
  const owned = e.kind === 'tide' && claims.has(e.id);
  const washed = e.kind === 'tide' && tideGifts.some((g) => g.tide.id === e.id && e.start <= g.day && g.day <= e.end);
  return (
    <ListRow
      leading={e.icon} tone={entryTone(e)} clamp={false} title={e.title} onClick={() => onEntry(e)}
      className={cx(e.end < today && 'opacity-80')}
      subtitle={washed ? <Noted line={entryDates(e, today)} note={t('year.washed')} /> : entryDates(e, today)}
      trailing={
        !washed && owned ? <span role="img" aria-label={t('year.inCove')} className="grid size-7 place-items-center rounded-full bg-good-soft text-ink"><Check size={16} strokeWidth={3} aria-hidden /></span>
          : undefined
      }
    />
  );
}

function Month({ month, entries, onEntry, action }: { month: string; entries: AlmanacEntry[]; onEntry(e: AlmanacEntry): void; action?: ReactNode }): ReactElement {
  const { today, mine, now } = useSnap();
  const { y, m } = ymd(`${month}-01`);
  const turn = entries.find((e) => e.kind === 'season' && monthKey(e.start) === month);
  // A moon tide is three days long and belongs to the month its peak is in.
  const moons = mine.showMoon === false ? [] : entries.filter((e) => e.kind === 'moon' && monthKey(addDays(e.start, 1)) === month);
  const rows = entries.filter((e) => e.kind !== 'season' && e.kind !== 'moon' && monthKey(e.start) === month);
  return (
    <Section data-month={month} action={action} title={y === ymd(today).y ? monthName(m) : `${monthName(m)} ${y}`}
      description={turn && <span><span aria-hidden>{SEASON_ICONS[turn.id.slice('season.'.length) as keyof typeof SEASON_ICONS]} </span>{t('year.seasonStarts', { season: turn.title })}</span>}>
      {moons.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {moons.map((e) => {
            const full = e.id === 'moon.full';
            return (
              <Chip key={e.start} size="sm" onClick={() => onEntry(e)} icon={<MoonGlyph age={full ? 0.5 : 0} size={16} south={now.hemisphere === 'south'} decorative />}>
                {t(full ? 'year.moon.full' : 'year.moon.new', { day: ymd(addDays(e.start, 1)).d })}
              </Chip>
            );
          })}
        </div>
      )}
      {rows.length > 0 ? (
        <Card padded={false}>{rows.map((e) => <EntryRow key={`${e.id}:${e.start}`} e={e} onEntry={onEntry} />)}</Card>
      ) : (
        <p className="text-ink-2">{t('year.quiet')}</p>
      )}
    </Section>
  );
}

const PAGE = 12;

/** The entry a link to a small tide means: the window of the gift that waits, else today's, else the next one. */
function entryOfTide(tideId: string | undefined, snap: ReturnType<typeof useSnap>): AlmanacEntry | null {
  if (!tideId) return null;
  const { today, tideGifts, settings: { hemisphere } } = snap;
  const gift = tideGifts.find((g) => g.tide.id === tideId);
  const window = gift
    ? tideWindow(tideId, gift.year, hemisphere)
    : tidesBetween(today, addDays(today, 400), hemisphere).find((o) => o.tide.id === tideId);
  if (!window) return null;
  return almanacCore().between(window.start, window.end).find((e) => e.id === tideId) ?? null;
}

export function YearScreen({ tideId }: { tideId?: string }): ReactElement {
  const snap = useSnap();
  const { today, now, settings, mine, ready, people } = snap;
  const [shift, setShift] = useState({ back: 0, on: 0 });
  const [picked, setPicked] = useState<AlmanacEntry | null>(null);
  const [asked, setAsked] = useState(true);
  const opener = useGiftOpener();
  const from = addMonths(monthKey(today), -shift.back);
  const count = shift.back + PAGE + shift.on;
  const entries = useAlmanacYear(from, count);
  const months = useMemo(() => Array.from({ length: count }, (_, i) => addMonths(from, i)), [from, count]);
  const linked = useMemo(() => entryOfTide(tideId, snap), [tideId, snap]);

  const wantsAnswer = ready && people.me !== null && !settings.confirmed && !mine.seasonSheetSeen;
  // Kept open until it closes itself, so an answer from the other phone can still say so.
  const [question, setQuestion] = useState(false);
  if (wantsAnswer && asked) {
    setAsked(false);
    setQuestion(true);
  }

  return (
    <Screen
      title={t('almanac.title')} tone={SEASON_TONE[now.season]}
      actions={<IconButton label={t('almanac.settings')} icon={<Settings2 />} onClick={() => go('/settings?at=almanac')} />}
    >
      <div className="flex flex-col gap-6">
        <TodayCard onEntry={setPicked} />
        <BigRows />
        {months.map((month, i) => (
          <Month key={month} month={month} onEntry={setPicked}
            action={i === 0 && <Button variant="ghost" size="sm" onClick={() => setShift((s) => ({ ...s, back: s.back + PAGE }))}>{t('year.earlier')}</Button>}
            entries={entries.filter((e) => monthKey(e.start) === month || (e.kind === 'moon' && monthKey(addDays(e.start, 1)) === month))} />
        ))}
        <Button variant="ghost" block onClick={() => setShift((s) => ({ ...s, on: s.on + PAGE }))}>{t('year.later')}</Button>
      </div>
      <EntrySheet
        entry={picked ?? linked} opener={opener}
        onClose={() => {
          setPicked(null);
          if (tideId) back();
        }}
      />
      <SeasonQuestionSheet open={question} onClose={() => setQuestion(false)} />
      {opener.dialog}
    </Screen>
  );
}
