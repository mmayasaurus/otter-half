// What is in the air on a day (4.8): events, tags and the headline, composed from pure parts. No store, no clock.
import { rng } from '@/core/gamekit';
import { LINES_BY, SEASON_TURNS } from '../content/lines';
import { SEASON_MOODS } from '../content/tags';
import type {
  AlmanacEntry, AlmanacNow, DayKey, EntryKind, Hemisphere, PackDef, SeasonId, SeasonNames, YourDay,
} from '../types';
import { addDays, addMonths, daysInMonth, monthKey, toDayKey, weekday, ymd } from './dates';
import { MOON_TAGS, MOON_TITLES, moonAgeOn, moonPeaksBetween, moonTideOn } from './moon';
import { raftDayDate, raftDayNumberOn, raftDaysSoFar } from './raftday';
import { seasonKeyOn, seasonLabel, seasonOn, seasonStartOn } from './seasons';
import { type TideOccurrence, tideLine, tideOn, tidesBetween } from './tides';
import { nextOccurrence, sortForHeadline, yearsOn, yourDayOn } from './yourdays';

export interface AlmanacInputs {
  hemisphere: Hemisphere;
  names: SeasonNames;
  pairedDay: DayKey | null;
  yourDays: readonly YourDay[];
  /** Enabled holiday packs only. */
  packs: readonly PackDef[];
}

/** Lower comes first: Your Day, Raft Day, pack event, small tide, moon tide, then the season itself. */
export const KIND_PRECEDENCE: Readonly<Record<EntryKind, number>> = {
  'your-day': 0, 'raft-day': 1, pack: 2, tide: 3, moon: 4, season: 5,
};

export const SEASON_ICONS: Readonly<Record<SeasonId, string>> = { spring: '🌱', summer: '☀️', autumn: '🍂', winter: '❄️' };
export const YOUR_DAY_ICONS: Readonly<Record<YourDay['kind'], string>> = { anniversary: '💞', birthday: '🎂', custom: '🎏' };
const YOUR_DAY_TAGS: Readonly<Record<YourDay['kind'], string>> = {
  anniversary: 'anniversary', birthday: 'birthday', custom: 'celebration',
};

const choose = (lines: readonly string[], seed: string): string => rng(seed).pick(lines);

export function raftDayTags(n: number): string[] {
  return n % 12 === 0 ? ['raft-day', 'us', 'raft-year'] : ['raft-day', 'us'];
}

/** "Month 7 on the Raft." or, on a multiple of twelve, "2 whole years on the Raft." */
export function raftDayLine(n: number): string {
  if (n % 12 !== 0) return `Month ${n} on the Raft.`;
  return n === 12 ? 'One whole year on the Raft.' : `${n / 12} whole years on the Raft.`;
}

/** The line for the first day of a season, stable for that season and year. */
export function seasonTurnLine(season: SeasonId, seasonKey: string, names: SeasonNames): string {
  return choose(SEASON_TURNS[season], seasonKey).replace('{season}', seasonLabel(season, names));
}

function lastDayOfSeason(start: DayKey): DayKey {
  const last = ymd(`${addMonths(monthKey(start), 2)}-01`);
  return toDayKey(last.y, last.m, daysInMonth(last.y, last.m));
}

function seasonEntry(day: DayKey, i: AlmanacInputs): AlmanacEntry {
  const season = seasonOn(day, i.hemisphere);
  const start = seasonStartOn(day, i.hemisphere);
  return {
    id: `season.${season}`, kind: 'season', title: seasonLabel(season, i.names), icon: SEASON_ICONS[season],
    start, end: lastDayOfSeason(start), tags: [season, ...SEASON_MOODS[season]],
    line: seasonTurnLine(season, seasonKeyOn(day, i.hemisphere), i.names),
  };
}

function tideEntry(o: TideOccurrence, day: DayKey): AlmanacEntry {
  return {
    id: o.tide.id, kind: 'tide', title: o.tide.title, icon: o.tide.icon, start: o.start, end: o.end,
    tags: ['small-tide', ...o.tide.tags], line: tideLine(o, day),
  };
}

function moonEntry(phase: 'new' | 'full', peak: DayKey, day: DayKey): AlmanacEntry {
  return {
    id: `moon.${phase}`, kind: 'moon', title: MOON_TITLES[phase], icon: phase === 'new' ? '🌑' : '🌕',
    start: addDays(peak, -1), end: addDays(peak, 1), tags: [...MOON_TAGS[phase]],
    line: choose(LINES_BY[`moon.${phase}`], day),
  };
}

function raftDayEntry(n: number, date: DayKey): AlmanacEntry {
  return {
    id: 'raft-day', kind: 'raft-day', title: 'Raft Day', icon: '🛟', start: date, end: date, tags: raftDayTags(n),
    line: raftDayLine(n),
  };
}

function yourDayEntry(d: YourDay, date: DayKey): AlmanacEntry {
  const years = yearsOn(date, d);
  const entry: AlmanacEntry = {
    id: `yours.${d.id}`, kind: 'your-day', title: d.label, icon: YOUR_DAY_ICONS[d.kind], start: date, end: date,
    tags: ['your-day', YOUR_DAY_TAGS[d.kind]],
  };
  if (years !== null) entry.line = years === 1 ? '1 year' : `${years} years`;
  return entry;
}

function packEntries(from: DayKey, to: DayKey, i: AlmanacInputs): AlmanacEntry[] {
  const out: AlmanacEntry[] = [];
  for (const pack of i.packs) {
    for (const event of pack.events) {
      for (let year = ymd(from).y - 1; year <= ymd(to).y + 1; year++) {
        const w = event.on(year, i.hemisphere);
        if (w.start <= to && w.end >= from) {
          out.push({
            id: `pack.${pack.id}.${event.id}`, kind: 'pack', title: event.title, icon: event.icon, start: w.start,
            end: w.end, tags: [...event.tags],
          });
        }
      }
    }
  }
  return out;
}

const compareEntries = (a: AlmanacEntry, b: AlmanacEntry): number =>
  a.start < b.start ? -1 : a.start > b.start ? 1 : KIND_PRECEDENCE[a.kind] - KIND_PRECEDENCE[b.kind];

/** The Almanac's answer for one day. */
export function computeAlmanac(day: DayKey, i: AlmanacInputs): AlmanacNow {
  const season = seasonEntry(day, i);
  const tide = tideOn(day, i.hemisphere);
  const moon = moonTideOn(day);
  const raftDayNumber = i.pairedDay ? raftDayNumberOn(day, i.pairedDay) : null;
  const yourDays = sortForHeadline(i.yourDays.filter((d) => yourDayOn(day, d)));

  // in event order: season, tides, moon, raft-day, yours, packs
  const active: AlmanacEntry[] = [];
  if (tide) active.push(tideEntry(tide, day));
  if (moon) active.push(moonEntry(moon, moonPeaksBetween(addDays(day, -1), addDays(day, 1))[0].day, day));
  if (raftDayNumber !== null) active.push(raftDayEntry(raftDayNumber, day));
  for (const d of yourDays) active.push(yourDayEntry(d, day));
  active.push(...packEntries(day, day, i));

  const strong = new Set(active.flatMap((e) => e.tags));
  const soft = new Set(season.tags);
  const wd = weekday(day);
  if (wd === 0 || wd === 6) soft.add('weekend');
  const headline =
    [...active].sort((a, b) => KIND_PRECEDENCE[a.kind] - KIND_PRECEDENCE[b.kind])[0] ??
    (season.start === day ? season : null);

  const id = seasonOn(day, i.hemisphere);
  return {
    season: id,
    events: [season.id, ...active.map((e) => e.id)],
    tags: [...new Set([...strong, ...soft])].sort(),
    moon,
    raftDay: raftDayNumber !== null,
    yourDays,
    day,
    seasonName: season.title,
    seasonKey: seasonKeyOn(day, i.hemisphere),
    hemisphere: i.hemisphere,
    names: i.names,
    moonAge: moonAgeOn(day),
    raftDayNumber,
    strongTags: [...strong].sort(),
    headline,
  };
}

/** Every dated entry that overlaps [from, to], by start date, then by precedence. */
export function entriesBetween(from: DayKey, to: DayKey, i: AlmanacInputs): AlmanacEntry[] {
  if (to < from) return [];
  const out: AlmanacEntry[] = [];
  for (let day = from; day <= to; ) {
    const s = seasonEntry(day, i);
    out.push(s);
    day = addDays(s.end, 1);
  }
  for (const o of tidesBetween(from, to, i.hemisphere)) out.push(tideEntry(o, o.start));
  for (const p of moonPeaksBetween(addDays(from, -1), addDays(to, 1))) {
    const start = addDays(p.day, -1);
    out.push(moonEntry(p.phase, p.day, start));
  }
  if (i.pairedDay) {
    const last = raftDaysSoFar(to, i.pairedDay);
    for (let n = Math.max(1, raftDaysSoFar(from, i.pairedDay)); n <= last; n++) {
      const date = raftDayDate(n, i.pairedDay);
      if (date >= from) out.push(raftDayEntry(n, date));
    }
  }
  for (const d of i.yourDays) {
    for (let date = nextOccurrence(d, from); date <= to; date = nextOccurrence(d, addDays(date, 1))) {
      out.push(yourDayEntry(d, date));
    }
  }
  out.push(...packEntries(from, to, i));
  return out.sort(compareEntries);
}

/** The Today card's line: the tide's, else the moon's (when `moon` is on), else a season line; turns come first. */
export function lineOfTheDay(now: AlmanacNow, opts: { moon: boolean }): string {
  const tide = tideOn(now.day, now.hemisphere);
  if (tide) return tideLine(tide, now.day);
  if (seasonStartOn(now.day, now.hemisphere) === now.day) return seasonTurnLine(now.season, now.seasonKey, now.names);
  if (opts.moon && now.moon) return choose(LINES_BY[`moon.${now.moon}`], now.day);
  return choose(LINES_BY[now.season], now.day);
}
