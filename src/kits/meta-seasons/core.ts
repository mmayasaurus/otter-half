// The kit's module store: it mirrors the documents into one immutable snapshot, so the calendar answers outside
// React too. createCore() is separate from the app's single instance (./store.ts) so tests can run two phones.
import { type AlmanacInputs, computeAlmanac, entriesBetween } from './calendar/compose';
import { addMonths, daysInMonth, ymd, toDayKey } from './calendar/dates';
import { maxDayOfMonth, nextOccurrence, yearsOn } from './calendar/yourdays';
import { deviceTimeZone, guessHemisphere, seasonOn } from './calendar/seasons';
import { PACKS } from './content/packs';
import { PATH_STEPS, PATHS, pathById } from './content/paths';
import type { AlmanacData, People } from './data';
import {
  COLL, type ClaimDoc, type MineDoc, type PathStateDoc, RAFT_DOC, type SettingsDoc, type StepDoc, stepsColl,
  type WashedDoc, type YourDayDoc,
} from './docs';
import { claimableOf, progressOf, resolveActive, stepsOf, type StepIds } from './paths/engine';
import { openTideGifts, type TideGift } from './paths/tidegifts';
import type {
  AlmanacEntry, AlmanacNow, AlmanacPorts, AlmanacSettings, DayKey, EarnedItem, Hemisphere, PathDef, PathProgress, YourDay,
} from './types';

export interface PathsState {
  open: boolean;
  /** The local day the unlock opened; null while closed (then nothing is credited). */
  openDay: DayKey | null;
  opensOn: DayKey | null;
  rule: { level: number; day: number };
  active: PathDef;
  explicit: boolean;
  allWalked: boolean;
  recorded: StepIds;
  progress: Record<string, PathProgress>;
}

/** Everything the kit knows right now. Replaced as a whole whenever a document, the day or a port changes. */
export interface Snap {
  /** Every start-up collection has been read once. */
  ready: boolean;
  today: DayKey;
  people: People;
  now: AlmanacNow;
  inputs: AlmanacInputs;
  settings: AlmanacSettings;
  guesses: Readonly<Record<string, Hemisphere>>;
  settingsRev: number;
  yourDays: readonly YourDay[];
  state: PathStateDoc;
  paths: PathsState;
  claims: ReadonlyMap<string, ClaimDoc>;
  washed: readonly WashedDoc[];
  tideGifts: readonly TideGift[];
  earned: readonly EarnedItem[];
  marks: ReadonlySet<string>;
  mine: MineDoc;
}

export interface Core {
  data: AlmanacData;
  ports(): AlmanacPorts;
  snap(): Snap;
  subscribe(cb: () => void): () => void;
  /** Resolves once the start-up collections were read (cache at least). */
  ready(): Promise<void>;
  /** Loads a collection that is only read on some screens. */
  need(coll: string): Promise<void>;
  isLoaded(coll: string): boolean;
  almanac(day?: DayKey): AlmanacNow;
  between(from: DayKey, to: DayKey): AlmanacEntry[];
  /** Something outside the documents changed: a port, or the day. */
  touch(): void;
  dispose(): void;
}

const START = [
  COLL.settings, COLL.state, COLL.claims, COLL.washed, COLL.yourdays, COLL.marks, COLL.mine,
  ...PATHS.map((p) => stepsColl(p.id)),
];
const LAZY = [COLL.raftday, COLL.prep];

const validHemisphere = (h: unknown): h is Hemisphere => h === 'north' || h === 'south';

/** The Raft's hemisphere: what was confirmed, else the guess of the member who made the Raft, else this phone's. */
export function resolveHemisphere(doc: SettingsDoc, people: People, deviceGuess: Hemisphere): Hemisphere {
  if (validHemisphere(doc.hemisphere)) return doc.hemisphere;
  const creator = [...people.members].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1))[0];
  const guess = creator && doc.guess?.[creator.id];
  return validHemisphere(guess) ? guess : deviceGuess;
}

export function createCore(data: AlmanacData, ports: () => AlmanacPorts): Core {
  const listeners = new Set<() => void>();
  const loaded = new Set<string>();
  const loads = new Map<string, Promise<void>>();
  const stops: (() => void)[] = [];
  let started = false;
  let cached: Snap | null = null;
  let byDay = new Map<DayKey, AlmanacNow>();

  /** The last value again when nothing in it is different, so hooks and effects downstream stay quiet. */
  const last = new Map<string, { json: string; value: unknown }>();
  const same = <T,>(name: string, value: T): T => {
    const json = JSON.stringify(value);
    const old = last.get(name);
    if (old?.json === json) return old.value as T;
    last.set(name, { json, value });
    return value;
  };

  const changed = () => {
    cached = null;
    byDay = new Map();
    listeners.forEach((fn) => fn());
  };

  const need = (coll: string): Promise<void> => {
    start();
    if (loaded.has(coll)) return Promise.resolve();
    const running = loads.get(coll);
    if (running) return running;
    const p = data
      .load(coll)
      .then(() => {
        loaded.add(coll);
        changed();
      })
      .finally(() => loads.delete(coll));
    loads.set(coll, p);
    return p;
  };

  // Signed out, a load is refused; it is tried again as soon as there is a member.
  const loadStart = () => {
    if (!data.people().me) return;
    for (const coll of START) if (!loaded.has(coll)) need(coll).catch(() => undefined);
  };

  function start(): void {
    if (started) return;
    started = true;
    for (const coll of [...START, ...LAZY]) stops.push(data.subscribe(coll, changed));
    let who = data.people().me?.id;
    stops.push(
      data.subscribePeople(() => {
        const id = data.people().me?.id;
        if (id !== who) {
          who = id;
          loaded.clear();
        }
        changed();
        loadStart();
      }),
    );
    loadStart();
  }

  const packsOf = (doc: SettingsDoc) =>
    ports().holidaysActive?.() ? PACKS.filter((p) => doc.packs?.includes(p.id)) : [];

  function build(today: DayKey): Snap {
    const people = data.people();
    const settingsRow = data.get<SettingsDoc>(COLL.settings, RAFT_DOC);
    const settingsDoc = settingsRow?.data ?? {};
    const hemisphere = resolveHemisphere(settingsDoc, people, guessHemisphere(deviceTimeZone()));
    const names = settingsDoc.names === 'cove' ? 'cove' : 'nature';
    const pairedDay = people.partner ? (settingsDoc.pairedDay ?? null) : null;
    const yourDays: YourDay[] = same('yourDays', data
      .list<YourDayDoc>(COLL.yourdays)
      .flatMap((d) => (d.data && !d.locked ? [{ ...d.data, day: Math.min(d.data.day, maxDayOfMonth(d.data.month)), id: d.id }] : [])));
    const inputs: AlmanacInputs = { hemisphere, names, pairedDay, yourDays, packs: packsOf(settingsDoc) };
    const now = same('now', computeAlmanac(today, inputs));

    const claims = new Map<string, ClaimDoc>();
    for (const d of data.list<ClaimDoc>(COLL.claims)) if (d.data) claims.set(d.id, d.data);
    const washed = data.list<WashedDoc>(COLL.washed).flatMap((d) => (d.data ? [d.data] : []));
    const earned = same('earned', [...claims]
      .flatMap(([claimId, c]): EarnedItem[] =>
        c.itemRef ? [{ itemRef: c.itemRef, claimId, via: c.kind === 'path' ? 'path' : 'tide', at: c.at, by: c.by }] : [],
      )
      .sort((a, b) => a.at - b.at || (a.claimId < b.claimId ? -1 : 1)));

    return {
      ready: START.every((c) => loaded.has(c)),
      today, people, now, inputs,
      settings: same('settings', { hemisphere, names, confirmed: typeof settingsDoc.confirmedAt === 'number', pairedDay }),
      guesses: settingsDoc.guess ?? {},
      settingsRev: settingsRow?.rev ?? 0,
      yourDays,
      state: data.get<PathStateDoc>(COLL.state, RAFT_DOC)?.data ?? {},
      paths: buildPaths(today, hemisphere, claims),
      claims, washed, tideGifts: openTideGifts(washed, claims), earned,
      marks: new Set(data.list(COLL.marks).map((d) => d.id)),
      mine: (people.me && data.get<MineDoc>(COLL.mine, people.me.id)?.data) || {},
    };
  }

  function buildPaths(today: DayKey, hemisphere: Hemisphere, claims: ReadonlyMap<string, ClaimDoc>): PathsState {
    const recorded: Record<string, string[]> = {};
    const steps: Record<string, number> = {};
    const lastAt: Record<string, number> = {};
    for (const p of PATHS) {
      const docs = data.list<StepDoc>(stepsColl(p.id));
      recorded[p.id] = docs.map((d) => d.id);
      steps[p.id] = stepsOf(recorded[p.id]);
      lastAt[p.id] = Math.max(0, ...docs.map((d) => d.data?.at ?? d.createdAt ?? 0));
    }
    const claimed: Record<string, number[]> = {};
    for (const c of claims.values()) if (c.kind === 'path' && c.pathId && c.n) (claimed[c.pathId] ??= []).push(c.n);
    const progress = Object.fromEntries(PATHS.map((p) => [p.id, progressOf(p.id, recorded[p.id], claimed[p.id] ?? [])]));

    const picked = data.get<PathStateDoc>(COLL.state, RAFT_DOC)?.data?.activePathId;
    const resolved = resolveActive(picked, steps, seasonOn(today, hemisphere));
    const allWalked = resolved.pathId === null;
    const lastWalked = [...PATHS].sort((a, b) => lastAt[b.id] - lastAt[a.id])[0];
    const unlock = ports().unlock();
    // Steps can only exist once paths have opened, so they answer before the reward kit has loaded.
    const open = unlock.open || PATHS.some((p) => steps[p.id] > 0);
    const dayOf = (ms: number) => ports().localDay(undefined, ms);
    return {
      open,
      openDay: unlock.open ? (unlock.openedAt ? dayOf(unlock.openedAt) : today) : null,
      opensOn: open || !unlock.opensOn ? null : dayOf(unlock.opensOn),
      rule: unlock.rule,
      active: pathById(resolved.pathId) ?? lastWalked,
      explicit: resolved.explicit, allWalked, recorded, progress,
    };
  }

  const core: Core = {
    data,
    ports,
    snap() {
      start();
      const today = ports().localDay();
      if (!cached || cached.today !== today) {
        cached = build(today);
        byDay = new Map([[today, cached.now]]);
      }
      return cached;
    },
    subscribe(cb) {
      start();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async ready() {
      start();
      await Promise.all(START.map((c) => need(c)));
    },
    need,
    isLoaded: (coll) => loaded.has(coll),
    almanac(day) {
      const s = core.snap();
      if (day === undefined || day === s.today) return s.now;
      const known = byDay.get(day);
      if (known) return known;
      const fresh = computeAlmanac(day, s.inputs);
      byDay.set(day, fresh);
      return fresh;
    },
    between: (from, to) => entriesBetween(from, to, core.snap().inputs),
    touch: changed,
    dispose() {
      stops.splice(0).forEach((fn) => fn());
      listeners.clear();
    },
  };
  return core;
}

// ----- small readings that several screens share ------------------------------------------------------------

/** Gifts that can be opened now, over every path. */
export function openPathGifts(s: Pick<Snap, 'paths'>): { pathId: string; n: number }[] {
  return PATHS.flatMap((p) => s.paths.progress[p.id].claimable.map((n) => ({ pathId: p.id, n })));
}

/** Reached gift steps with an item inside that nobody has opened. */
export function wrappedItemSteps(s: Snap, pathId: string): number[] {
  const path = pathById(pathId);
  if (!path) return [];
  return claimableOf(s.paths.progress[pathId]?.steps ?? 0, new Set(s.paths.progress[pathId]?.claimed)).filter(
    (n) => n <= PATH_STEPS && path.steps[n - 1].reward.itemRef,
  );
}

/** Twelve whole months from 'YYYY-MM'. */
export function yearFrom(month: string, months = 12): { from: DayKey; to: DayKey } {
  const last = ymd(`${addMonths(month, months - 1)}-01`);
  return { from: `${month}-01`, to: toDayKey(last.y, last.m, daysInMonth(last.y, last.m)) };
}

export function nextOf(d: YourDay, today: DayKey): { date: DayKey; years: number | null } {
  const date = nextOccurrence(d, today);
  return { date, years: yearsOn(date, d) };
}

/** The first entry with this id that has not ended before `today`. */
export function nextEntry(entries: readonly AlmanacEntry[], id: string, today: DayKey): AlmanacEntry | undefined {
  return entries.find((e) => e.id === id && e.end >= today);
}
