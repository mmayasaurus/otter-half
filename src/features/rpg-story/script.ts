// The only file that knows how scenes and pulls are authored (spec 4.2, 4.9). Everything else reads Script and PullModel.
import type { Beat, Bundle, ChapterDef, FlagCond, Id, Option, PullDef, SceneDef, SnarlDef } from '@/kits/rpg-engine';
import { HEAVES, STRINGS } from './strings';

export type SBeat = Beat & { id: Id; ord: number };
export type SBeatOf<K extends Beat['k']> = Extract<SBeat, { k: K }>;
export interface Script {
  sceneId: Id; title: string; regionId: Id; start: Id; sections: Record<Id, SBeat[]>; order: Id[];
  /** Where the festival of a separate scene begins, played after the last beat of the tie-up. */
  festival?: Id;
}

/** The part of a ContentIndex an adapter needs. */
export interface Lookup {
  get<T = unknown>(kind: 'scene' | 'pull' | 'snarl' | 'chapter', id: Id): T | undefined;
  all(kind: 'snarl' | 'chapter'): unknown[];
}

const KINDS: ReadonlySet<string> = new Set<Beat['k']>([
  'line', 'banter', 'choice', 'crossroads', 'check', 'spotlight', 'pull', 'toast', 'name', 'pick', 'unsaid', 'give', 'goto',
]);
const SPEAKERS: Record<string, Id> = { narr: 'narrator', p: 'hero-p', q: 'hero-q' };

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const warned = new Set<string>();
function warn(text: string): void {
  if (!import.meta.env.DEV || warned.has(text)) return;
  warned.add(text);
  console.warn(`[rpg-story] ${text}`);
}

/** `[flag, n][]`, `{ flag: n }` and the engine's own list all become the engine's. */
export function readSet(raw: unknown): { flag: string; n?: number }[] {
  if (Array.isArray(raw)) {
    return raw.flatMap((x) => {
      if (Array.isArray(x)) return typeof x[0] === 'string' ? [{ flag: x[0], n: typeof x[1] === 'number' ? x[1] : 1 }] : [];
      if (typeof x === 'string') return [{ flag: x }];
      return isObject(x) && typeof x.flag === 'string' ? [{ flag: x.flag, ...(typeof x.n === 'number' ? { n: x.n } : {}) }] : [];
    });
  }
  return isObject(raw) ? Object.entries(raw).map(([flag, n]) => ({ flag, n: typeof n === 'number' ? n : 1 })) : [];
}

const readOption = (raw: Option): Option => (raw.set === undefined ? raw : { ...raw, set: readSet(raw.set) });

/** The authored sections of a scene, whichever way they were written. The first one starts. */
function rawSections(scene: SceneDef): { id: Id; beats: Loose[] }[] {
  const s = scene as unknown as Loose;
  if (Array.isArray(s.sections)) return s.sections as { id: Id; beats: Loose[] }[];
  if (isObject(s.passages)) {
    const start = typeof s.start === 'string' ? s.start : Object.keys(s.passages)[0] ?? 'start';
    const ids = [start, ...Object.keys(s.passages).filter((id) => id !== start)];
    return ids.map((id) => ({ id, beats: ((s.passages as Loose)[id] as Loose[] | undefined) ?? [] }));
  }
  if (Array.isArray(s.beats)) {
    // a flat list with labels: every label opens a section, and running into one simply goes on
    const out: { id: Id; beats: Loose[] }[] = [{ id: 'start', beats: [] }];
    for (const b of s.beats as Loose[]) {
      const label = typeof b.at === 'string' ? b.at : undefined;
      if (label !== undefined) {
        out.at(-1)!.beats.push({ k: 'goto', to: label });
        out.push({ id: label, beats: [] });
      }
      if (typeof b.k === 'string') out.at(-1)!.beats.push(b);
    }
    return out;
  }
  return [];
}

const TARGETS = ['to', 'setback', 'mixed', 'clean', 'flourish'] as const;

function readBeat(raw: Loose, rename: (id: Id) => Id): Beat | null {
  if (typeof raw.k !== 'string' || !KINDS.has(raw.k)) {
    warn(`a beat of the unknown kind "${String(raw.k)}" is skipped`);
    return null;
  }
  const b: Loose = { ...raw };
  delete b.at;
  for (const key of TARGETS) if (typeof b[key] === 'string') b[key] = rename(b[key]);
  if (typeof b.who === 'string') b.who = SPEAKERS[b.who] ?? b.who;
  if (Array.isArray(b.options)) {
    b.options = (b.options as Option[]).map((o) => {
      const next = readOption(o);
      return next.to === undefined ? next : { ...next, to: rename(next.to) };
    });
  }
  return b as unknown as Beat;
}

/** Turns an authored scene, with its festival when that is a scene of its own, into the one shape the rules play. */
export function readScript(scene: SceneDef, lookup: Pick<Lookup, 'get'>, festival?: SceneDef): Script {
  const script: Script = { sceneId: scene.id, title: scene.title, regionId: scene.regionId, start: '', sections: {}, order: [] };
  const seen = new Set<Id>();
  const spliced = new Set<Id>([scene.id]);
  let ord = 0;

  /** `name` maps an authored section id to its id in the script. */
  function add(from: SceneDef, name: (id: Id) => Id): Id | undefined {
    const sections = rawSections(from);
    const own = new Set(sections.map((s) => s.id));
    const later: SceneDef[] = [];
    const rename = (to: Id): Id => {
      if (own.has(to)) return name(to);
      const other = lookup.get<SceneDef>('scene', to);
      if (other && !spliced.has(to)) {
        spliced.add(to);
        later.push(other);
      }
      return to; // a scene is spliced in under its own id; anything else is caught by the walk
    };
    for (const s of sections) {
      const id = name(s.id);
      const beats: SBeat[] = [];
      s.beats.forEach((raw, i) => {
        const beat = readBeat(raw, rename);
        const at = ord++;
        if (!beat) return;
        let beatId = beat.id ?? `${id}.${i}`;
        if (seen.has(beatId)) {
          warn(`${scene.id} has two beats called "${beatId}"`);
          let n = 2;
          while (seen.has(`${beatId}~${n}`)) n++;
          beatId = `${beatId}~${n}`;
        }
        seen.add(beatId);
        beats.push({ ...beat, id: beatId, ord: at });
      });
      script.sections[id] = beats;
      script.order.push(id);
    }
    for (const other of later) {
      const first = rawSections(other)[0]?.id;
      add(other, (id) => (id === first ? other.id : `${other.id}.${id}`));
    }
    return sections[0] ? name(sections[0].id) : undefined;
  }

  script.start = add(scene, (id) => id) ?? '';
  if (festival) {
    spliced.add(festival.id);
    const first = add(festival, (id) => `f.${id}`);
    if (first) script.festival = first;
  }
  return script;
}

export const allBeats = (script: Script): SBeat[] => script.order.flatMap((id) => script.sections[id] ?? []);
export const hasPull = (script: Script): boolean => allBeats(script).some((b) => b.k === 'pull');

/** A flag of another chapter is known on the page as `chN:name`. */
export const factKey = (cond: FlagCond, chapterId: Id): string =>
  (cond.chapterId && cond.chapterId !== chapterId ? `${cond.chapterId}:${cond.flag}` : cond.flag);

/** Every flag condition a script can ask about. */
export const conditionsOf = (script: Script): FlagCond[] =>
  allBeats(script).flatMap((b) => [...(b.if ?? []), ...(b.k === 'choice' || b.k === 'crossroads' ? b.options.flatMap((o) => o.if ?? []) : [])]);

// ----- pulls ---------------------------------------------------------------------------------------------------------

export interface Ask {
  prompt: string;
  /** Shown at the other end. */
  clue?: string;
  options: { id: Id; label: string }[]; rule: 'right' | 'no-repeat'; right?: Id; slip: string | Record<Id, string>;
}
export interface PullStepM { heave: string; table?: Record<string, string>; asks: [Ask[], Ask[]] }
export interface PullEndM { label: string; blurb?: string; npcId?: Id }
export interface PullModel {
  id: Id; title: string; intro: string; done: string; fray: string; ends: [PullEndM, PullEndM];
  /** Seat `a` always has the first end. */
  fixedSeats: boolean; steps: PullStepM[];
}

const text = (v: unknown, or: string): string => (typeof v === 'string' && v.trim() ? v : or);
const genericHeave = (i: number, n: number): string => {
  const set = i === 0 ? HEAVES.first : i === n - 1 ? HEAVES.last : HEAVES.middle;
  return set[i % set.length]!;
};

function readAsk(raw: Loose): { end: 0 | 1; ask: Ask } | null {
  const options = Array.isArray(raw.options) ? (raw.options as { id: Id; label: string }[]) : [];
  if (options.length === 0) return null;
  const right = typeof raw.right === 'string' ? raw.right : typeof raw.ok === 'string' ? raw.ok : undefined;
  const slip = (raw.wrong ?? raw.slip) as Ask['slip'] | undefined;
  return {
    end: raw.askedOf === 1 ? 1 : 0,
    ask: {
      prompt: text(raw.prompt, STRINGS.pullAsk), options, rule: raw.rule === 'no-repeat' ? 'no-repeat' : 'right',
      ...(typeof raw.clue === 'string' ? { clue: raw.clue } : {}), ...(right !== undefined ? { right } : {}), slip: slip ?? STRINGS.pullSlip,
    },
  };
}

/** Reads every authored spelling of a pull. At most five steps; without any, the generic ones. */
export function readPull(def: PullDef): PullModel {
  const raw = def as unknown as Loose & { endCards?: string[] };
  const blurbs = raw.endCards ?? [];
  const plain = Array.isArray(raw.heaves) ? (raw.heaves as string[]) : Array.isArray(raw.lines) ? (raw.lines as string[]) : [];
  const authored = Array.isArray(raw.steps) ? (raw.steps as Loose[]) : [];
  const n = Math.min(5, Math.max(1, authored.length || plain.length || Math.floor(def.beats) || 3));
  const steps = Array.from({ length: n }, (_, i): PullStepM => {
    const step = authored[i] ?? {};
    const asks: [Ask[], Ask[]] = [[], []];
    for (const p of Array.isArray(step.puzzles) ? (step.puzzles as Loose[]) : []) {
      const read = readAsk(p);
      if (read) asks[read.end].push(read.ask);
    }
    // the older spelling asks both ends the same thing, or gives one list of options per end
    if (Array.isArray(step.options)) {
      const perEnd = Array.isArray(step.options[0]) ? (step.options as unknown[]) : [step.options, step.options];
      ([0, 1] as const).forEach((end) => {
        const read = readAsk({ ...step, options: perEnd[end], askedOf: end });
        if (read) asks[end].push(read.ask);
      });
    }
    return {
      heave: text(step.heave, plain[i] ?? genericHeave(i, n)), asks,
      ...(isObject(step.table) ? { table: step.table as Record<string, string> } : {}),
    };
  });
  const end = (i: 0 | 1): PullEndM => ({ label: text(def.ends[i], STRINGS.pullEnds[i]!), ...(blurbs[i] ? { blurb: blurbs[i] } : {}) });
  return {
    id: def.id, title: text(def.title, STRINGS.pullTitle), intro: text(def.intro, text(def.prompt, STRINGS.pullIntro)),
    done: text(def.done, text(raw.outro, STRINGS.pullDone)), fray: text(def.fray, text(raw.frayLine, STRINGS.pullFray)),
    ends: [end(0), end(1)], fixedSeats: raw.fixedSeats === true || (authored.length === 0 && plain.length > 0) || raw.outro !== undefined, steps,
  };
}

/** The pull a beat names. An unknown id gives a generic one, so a tie-up can always be finished. */
export function resolvePull(lookup: Lookup, pullId: Id): PullModel {
  const def = lookup.get<PullDef>('pull', pullId)
    ?? (lookup.all('snarl') as SnarlDef[]).find((s) => s.pull?.id === pullId)?.pull;
  if (!def) warn(`no pull called "${pullId}"`);
  return readPull(def ?? { id: pullId, ends: [...STRINGS.pullEnds] as [string, string], beats: 3 });
}

/** The chapter whose rope this scene ties. */
export const tieupChapter = (lookup: Pick<Lookup, 'all'>, sceneId: Id): ChapterDef | undefined =>
  (lookup.all('chapter') as ChapterDef[]).find((c) => c.tieupSceneId === sceneId || c.festivalSceneId === sceneId);

export const hasThings = (b: Bundle | undefined): boolean =>
  Boolean(b && (b.xp || b.loot?.length || b.items?.length || Object.keys(b.mats ?? {}).length || b.codex?.length));
