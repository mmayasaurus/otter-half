// Insight maths (spec 4.13). Pure: co-occurrence in a person's own notes, hedged, never a score.
import { rng } from '@/core/gamekit';
import { byDay, dayMain } from './calendar';
import {
  CARE_LABELS, COMPANION_LINES, DOMINANT_MIX, DOMINANT_SINGLE, DOMINANT_WITH, PLAIN_CLOSINGS, SOFT_CLOSINGS,
  WEEK_OPENINGS, WORD_PAIR_LINES, WORD_REPEAT_LINES,
} from './content/insightCopy';
import { STATES, STATE_LIST } from './content/states';
import { TAG_BY_ID } from './content/tags';
import { wordLabel } from './content/words';
import { addDays, daysBetween } from './days';
import type { Entry, LocalDay, SeaState } from './types';

export const WINDOW_DAYS = 60;
export const READY = { entries: 14, days: 7 } as const;
export const LIMITS = { minDays: 10, minWith: 5, minWithout: 5, minBrightWith: 4, minLift: 0.2, strongLift: 0.35, max: 3 };

export type Tone = 'bright' | 'rough' | 'mixed';
export interface DayRow { day: LocalDay; tone: Tone; tags: Set<string>; care: Set<string> }
export interface FactorStat {
  id: string; kind: 'tag' | 'care'; withDays: number; brightWith: number;
  withoutDays: number; brightWithout: number; lift: number; strength: 'often' | 'a-bit';
}

type E = Pick<Entry, 'day' | 'at' | 'x' | 'state' | 'tags' | 'word' | 'wordCustom'>;

/** Tone of one day from the pleasantness of its entries: mean x ≥ 0.15 bright, ≤ −0.15 rough, else mixed. */
export function dayTone(xs: readonly number[]): Tone {
  if (!xs.length) return 'mixed';
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return m >= 0.15 ? 'bright' : m <= -0.15 ? 'rough' : 'mixed';
}

/** Entries inside the window of `days` local days ending today, inclusive. */
export function inWindow<T extends { day: LocalDay }>(entries: readonly T[], today: LocalDay, days = WINDOW_DAYS): T[] {
  return entries.filter((e) => {
    const d = daysBetween(e.day, today);
    return d >= 0 && d < days;
  });
}

/** Insights are shown once the window holds at least 14 entries on at least 7 distinct days. */
export function isReady(windowEntries: readonly { day: LocalDay }[]): boolean {
  return windowEntries.length >= READY.entries && new Set(windowEntries.map((e) => e.day)).size >= READY.days;
}

/** One row per day that has at least one entry. `care` is my care kinds that day; 'checkin' is dropped. */
export function buildRows(entries: readonly E[], care?: ReadonlyMap<LocalDay, ReadonlySet<string>>): DayRow[] {
  return [...byDay(entries)]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, list]) => {
      const kinds = new Set(care?.get(day) ?? []);
      kinds.delete('checkin');
      return { day, tone: dayTone(list.map((e) => e.x)), tags: new Set(list.flatMap((e) => e.tags)), care: kinds };
    });
}

/** What often comes with brighter days: positive associations only, at most three, with honest minimums. */
export function brighterWith(days: readonly DayRow[], opts?: Partial<typeof LIMITS>): FactorStat[] {
  const L = { ...LIMITS, ...opts };
  if (days.length < L.minDays) return [];
  const factors = new Map<string, 'tag' | 'care'>();
  for (const row of days) {
    for (const t of row.tags) factors.set(`tag:${t}`, 'tag');
    for (const c of row.care) if (c !== 'checkin') factors.set(`care:${c}`, 'care');
  }
  const out: FactorStat[] = [];
  for (const [key, kind] of factors) {
    const id = key.slice(key.indexOf(':') + 1);
    let withDays = 0;
    let brightWith = 0;
    let brightWithout = 0;
    for (const row of days) {
      const has = kind === 'tag' ? row.tags.has(id) : row.care.has(id);
      const bright = row.tone === 'bright';
      if (has) {
        withDays++;
        if (bright) brightWith++;
      } else if (bright) brightWithout++;
    }
    const withoutDays = days.length - withDays;
    if (withDays < L.minWith || withoutDays < L.minWithout || brightWith < L.minBrightWith) continue;
    const lift = brightWith / withDays - brightWithout / withoutDays;
    if (lift < L.minLift) continue;
    out.push({ id, kind, withDays, brightWith, withoutDays, brightWithout, lift, strength: lift >= L.strongLift ? 'often' : 'a-bit' });
  }
  out.sort((a, b) => b.lift - a.lift || b.withDays - a.withDays || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return out.slice(0, L.max);
}

export function factorLabel(stat: Pick<FactorStat, 'id' | 'kind'>): string {
  return stat.kind === 'tag' ? TAG_BY_ID[stat.id]?.label ?? stat.id : CARE_LABELS[stat.id] ?? stat.id;
}

/** Hedged wording with counts and no percentages. `label` is wrapped in ** for the UI to embolden. */
export function factorSentence(stat: FactorStat): string {
  const label = `**${factorLabel(stat)}**`;
  const counts = `${stat.brightWith} of ${stat.withDays}, against ${stat.brightWithout} of ${stat.withoutDays} without.`;
  if (stat.strength === 'often') {
    // "More often than not" is a claim about these days alone, so it has to hold for them.
    return stat.brightWith * 2 > stat.withDays
      ? `Days with ${label} were brighter more often than not: ${counts}`
      : `Days with ${label} were brighter more often than the others: ${counts}`;
  }
  return `Days with ${label} leaned a little brighter: ${counts}`;
}

export interface Mix { counts: Record<SeaState, number>; total: number; sentence: string }

/** The mix of entries by state and one plain sentence about it. */
export function stateMix(entries: readonly Pick<Entry, 'state'>[]): Mix {
  const counts: Record<SeaState, number> = { sparkling: 0, still: 0, choppy: 0, foggy: 0 };
  for (const e of entries) counts[e.state]++;
  const total = entries.length;
  if (!total) return { counts, total, sentence: '' };
  const ranked = [...STATE_LIST].sort((a, b) => counts[b] - counts[a]);
  const [first, second] = ranked;
  let sentence: string;
  if (counts[first] === counts[second]) sentence = DOMINANT_MIX;
  else if (counts[second] / total >= 0.2) sentence = DOMINANT_WITH.replace('{a}', first).replace('{b}', STATES[second].noun);
  else sentence = DOMINANT_SINGLE[first];
  return { counts, total, sentence };
}

/** The last `days` days as a ribbon of day glyphs: days with entries only, oldest first, no blanks. */
export function ribbon(entries: readonly E[], today: LocalDay, days = 28): { day: LocalDay; state: SeaState }[] {
  const from = addDays(today, -(days - 1));
  return [...byDay(entries.filter((e) => e.day >= from && e.day <= today))]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, list]) => ({ day, state: dayMain(list) as SeaState }));
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export interface Weekly { sentences: string[]; soft: boolean }

/**
 * "Last week, gently": up to four sentences about one ISO week, or null when the week has fewer than three
 * entries. Deterministic for a week and a member, so both of my devices print the same words.
 */
export function composeWeekly(input: {
  weekKey: string;
  memberId: string;
  /** My entries of that week. */
  entries: readonly E[];
  care?: ReadonlyMap<LocalDay, ReadonlySet<string>>;
}): Weekly | null {
  const { entries } = input;
  if (entries.length < 3) return null;
  const r = rng(`${input.weekKey}:${input.memberId}`);
  const sentences: string[] = [];

  // 1. Opening: the state that was the day glyph on the most days; a tie reads as mixed.
  const glyphDays: Record<SeaState, number> = { sparkling: 0, still: 0, choppy: 0, foggy: 0 };
  for (const [, list] of byDay(entries)) {
    const main = dayMain(list);
    if (main) glyphDays[main]++;
  }
  const ranked = [...STATE_LIST].sort((a, b) => glyphDays[b] - glyphDays[a]);
  const openKey: SeaState | 'mixed' = glyphDays[ranked[0]] === glyphDays[ranked[1]] ? 'mixed' : ranked[0];
  sentences.push(r.pick(WEEK_OPENINGS[openKey]));

  // 2. Word line.
  const words = new Map<string, number>();
  for (const e of [...entries].sort((a, b) => a.at - b.at)) {
    const w = wordLabel(e.word, e.wordCustom);
    if (w) words.set(w, (words.get(w) ?? 0) + 1);
  }
  const repeated = [...words].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])[0];
  const wordPick = r.int(0, 2);
  if (repeated) sentences.push(WORD_REPEAT_LINES[wordPick].replace('{word}', repeated[0]).replace('{n}', String(repeated[1])));
  else if (words.size >= 2) {
    const [a, b] = [...words.keys()];
    sentences.push(WORD_PAIR_LINES[wordPick].replace('{a}', a).replace('{b}', b));
  }

  // 3. Companion: on at least two bright days, and on more bright days than rough ones.
  const rows = buildRows(entries, input.care);
  const tally = new Map<string, { kind: 'tag' | 'care'; id: string; bright: number; rough: number }>();
  for (const row of rows) {
    const bump = (kind: 'tag' | 'care', id: string): void => {
      const t = tally.get(`${kind}:${id}`) ?? { kind, id, bright: 0, rough: 0 };
      if (row.tone === 'bright') t.bright++;
      if (row.tone === 'rough') t.rough++;
      tally.set(`${kind}:${id}`, t);
    };
    row.tags.forEach((t) => bump('tag', t));
    row.care.forEach((c) => bump('care', c));
  }
  const companion = [...tally.values()]
    .filter((t) => t.bright >= 2 && t.bright > t.rough)
    .sort((a, b) => b.bright - a.bright || (a.id < b.id ? -1 : 1))[0];
  const companionPick = r.int(0, 2);
  if (companion) {
    const label = companion.kind === 'tag' ? `'${factorLabel(companion)}'` : factorLabel(companion);
    sentences.push(COMPANION_LINES[companionPick].replace('{Label}', cap(label)).replace('{label}', label));
  }

  // 4. Closing: soft when rough days outnumber bright days.
  const bright = rows.filter((x) => x.tone === 'bright').length;
  const rough = rows.filter((x) => x.tone === 'rough').length;
  const soft = rough > bright;
  sentences.push(r.pick(soft ? SOFT_CLOSINGS : PLAIN_CLOSINGS));
  return { sentences, soft };
}
