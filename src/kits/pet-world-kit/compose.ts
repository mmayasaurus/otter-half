// The voyage story composer: same context in, byte-identical story out, on any phone. Pure (spec 4.6 to 4.9).
import { DESTINATIONS, destination, hasDestination } from './destinations';
import { StoryFillError, fillLine, normaliseCrew } from './fill';
import { knownItem } from './goodsCatalog';
import { NEIGHBOURS } from './neighbours';
import { satchelItem } from './satchel';
import { rng, weightedPick } from './seeded';
import type { Seeded } from './seeded';
import type {
  BlankLine, CrewMember, Destination, Discovery, DiscoveryKind, FillEnv, Light, Line, LineNeeds, Neighbour, SatchelItem,
  SlotKind, StoryBlank, StoryContext, StoryOtter, TimeOfDay, VoyageLength, VoyageStory, WorldPack,
} from './types';

export const SKELETONS: Record<VoyageLength, { id: string; slots: SlotKind[] }[]> = {
  paddle: [
    { id: 'paddle-1', slots: ['open', 'discovery', 'home'] },
    { id: 'paddle-2', slots: ['travel', 'discovery', 'home'] },
    { id: 'paddle-3', slots: ['neighbour', 'discovery', 'home'] },
  ],
  drift: [
    { id: 'drift-1', slots: ['open', 'travel', 'discovery', 'home'] },
    { id: 'drift-2', slots: ['open', 'neighbour', 'discovery', 'home'] },
    { id: 'drift-3', slots: ['travel', 'discovery', 'aside', 'home'] },
  ],
  long: [
    { id: 'long-1', slots: ['open', 'travel', 'neighbour', 'discovery', 'home'] },
    { id: 'long-2', slots: ['open', 'travel', 'discovery', 'aside', 'home'] },
    { id: 'long-3', slots: ['open', 'neighbour', 'travel', 'discovery', 'home'] },
  ],
};

const RARITY_WEIGHT = { common: 8, uncommon: 4, rare: 2, treasure: 1 } as const;

type Usage = Readonly<Record<string, number>>;
type Shape = { needs: ReadonlySet<LineNeeds> };
interface Packed { item: SatchelItem; packer: CrewMember }

interface Steers {
  kinds: Set<DiscoveryKind>;
  moods: Set<'still' | 'play'>;
  neighbour: boolean;
  extraFind: boolean;
  facts: boolean;
  about: boolean;
  rarity: boolean;
}

const used = (usage: Usage, id: string): number => {
  const n = usage[id];
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0;
};

/** Keeps only the members with the lowest use count. */
function leastUsed<T>(items: readonly T[], usage: Usage, idOf: (item: T) => string): T[] {
  const min = Math.min(...items.map((i) => used(usage, idOf(i))));
  return items.filter((i) => used(usage, idOf(i)) === min);
}

/**
 * No repeats until a pool is exhausted: only the least-used eligible lines are candidates; a line that names the
 * moment (`when`) weighs more than a general one; `steer` multiplies on top.
 */
export function pickLine<T extends { id: string; when?: Line['when'] }>(
  eligible: readonly T[], usage: Usage, r: Seeded, steer: (line: T) => number = () => 1,
): T {
  const fresh = leastUsed(eligible, usage, (l) => l.id);
  return weightedPick(fresh, fresh.map((l) => (1 + 2 * Object.keys(l.when ?? {}).length) * steer(l)), r);
}

function shapeOf(crew: readonly CrewMember[], home: StoryOtter | undefined): Shape {
  const needs = new Set<LineNeeds>();
  if (crew.length >= 2) {
    needs.add('duo');
    needs.add(crew.every((c) => c.aboard === 'paddling') ? 'two-paddlers' : 'rider');
  } else {
    needs.add('solo');
    if (home) needs.add('home');
  }
  return { needs };
}

function fits(line: Line, ctx: StoryContext, shape: Shape, destId: string): boolean {
  if (line.needs && !shape.needs.has(line.needs)) return false;
  if (line.dest && line.dest !== destId) return false;
  const w = line.when;
  if (!w) return true;
  return (w.timeOfDay === undefined || w.timeOfDay === ctx.timeOfDay)
    && (w.tide === undefined || w.tide === ctx.tide)
    && (w.season === undefined || w.season === ctx.season);
}

/** Dusk still has some sun in it and already some dark, so both kinds of text are true then. */
const lightFits = (light: Light | undefined, hour: TimeOfDay): boolean =>
  light === undefined || (light === 'sun' ? hour !== 'night' : hour === 'dusk' || hour === 'night');

export function neighbourIsAbout(n: Neighbour, ctx: Pick<StoryContext, 'season' | 'tide'>): boolean {
  return (!n.when?.season || n.when.season.includes(ctx.season)) && (n.when?.tide !== 'low-low' || ctx.tide === 'low-low');
}

function steersOf(packed: readonly Packed[]): Steers {
  const s: Steers = {
    kinds: new Set(), moods: new Set(), neighbour: false, extraFind: false, facts: false, about: false, rarity: false,
  };
  for (const { item: { steer } } of packed) {
    if ('kind' in steer) s.kinds.add(steer.kind);
    else if ('mood' in steer) s.moods.add(steer.mood);
    else if ('neighbour' in steer) s.neighbour = true;
    else if ('sideFind' in steer) s.extraFind = true;
    else if ('facts' in steer) s.facts = true;
    else if ('blanks' in steer) s.about = true;
    else s.rarity = true;
  }
  return s;
}

function whenMatches(d: Discovery, ctx: StoryContext): boolean {
  const w = d.when;
  if (!w || Object.keys(w).length === 0) return false;
  return (w.season === undefined || w.season === ctx.season)
    && (w.timeOfDay === undefined || w.timeOfDay === ctx.timeOfDay)
    && (w.tide === undefined || w.tide === ctx.tide);
}

/** The weight of one candidate discovery: base x length x steer x when (spec 4.6). */
export function discoveryWeight(
  d: Discovery, length: VoyageLength, ctx: StoryContext, steers: Pick<Steers, 'kinds' | 'facts' | 'rarity'>,
): number {
  let w: number = RARITY_WEIGHT[d.rarity];
  const special = d.rarity === 'rare' || d.rarity === 'treasure';
  if (length === 'long' && special) w *= 2;
  if (length === 'paddle' && d.rarity === 'treasure') w *= 0.5;
  if (steers.kinds.has(d.kind)) w *= 3;
  if (steers.rarity && special) w *= 2;
  if (steers.facts && d.factId) w *= 2;
  if (whenMatches(d, ctx)) w *= 3;
  return w;
}

/** Fill the first candidate that can be filled; a line that cannot is dropped and another picked. */
function fillPick<T extends { id: string; when?: Line['when'] }>(
  pool: readonly T[], textOf: (l: T) => string, env: FillEnv, usage: Usage, r: Seeded, steer?: (l: T) => number,
): { line: T; text: string } | undefined {
  let left = pool.slice();
  while (left.length > 0) {
    const line = pickLine(left, usage, r, steer);
    const text = tryFill(textOf(line), env);
    if (text !== undefined) return { line, text };
    left = left.filter((l) => l !== line);
  }
  return undefined;
}

function tryFill(template: string, env: FillEnv): string | undefined {
  try {
    return fillLine(template, env);
  } catch (e) {
    if (e instanceof StoryFillError) return undefined;
    throw e;
  }
}

/**
 * Compose one voyage story. Throws only when there is nobody in the crew. An unknown destination falls back to
 * the starter place, a length the place does not offer to its first length, unknown packed items are ignored.
 */
export function composeVoyageStory(ctx: StoryContext, pack: WorldPack): VoyageStory {
  const crew = normaliseCrew(ctx.crew);
  if (crew.length === 0) throw new Error('pet-world-kit: a voyage story needs at least one otter aboard');
  const dest: Destination = hasDestination(ctx.destinationId) ? destination(ctx.destinationId) : DESTINATIONS[0]!;
  const length = dest.lengths.includes(ctx.length) ? ctx.length : dest.lengths[0]!;
  const home = crew.length === 1 && ctx.home && ctx.home.memberId !== crew[0]!.memberId ? ctx.home : undefined;
  const usage: Usage = ctx.usage ?? {};
  const owned = new Set(ctx.owned ?? []);
  const shape = shapeOf(crew, home);
  const root = rng(ctx.seed);

  const packed: Packed[] = crew.flatMap((packer) => {
    const item = satchelItem(packer.packed);
    return item ? [{ item, packer }] : [];
  });
  const steers = steersOf(packed);

  // skeleton
  const about = NEIGHBOURS.filter((n) => dest.neighbours.includes(n.id) && neighbourIsAbout(n, ctx));
  let bones = SKELETONS[length].filter((s) => about.length > 0 || !s.slots.includes('neighbour'));
  if (steers.neighbour) {
    const social = bones.filter((s) => s.slots.includes('neighbour'));
    if (social.length > 0) bones = social;
  }
  const skeleton = pickLine(bones.map((s) => ({ ...s, key: s.id, id: `sk:${s.id}` })), usage, root.fork('skeleton'));

  // discovery
  const here = dest.discoveries.flatMap((id) => pack.discoveries.filter((d) => d.id === id));
  const seen = new Set(ctx.seen);
  const unseen = here.filter((d) => !seen.has(d.id));
  const isRevisit = unseen.length === 0;
  const open = isRevisit ? leastUsed(here, usage, (d) => `d:${d.id}`) : unseen;
  // a find that fits the hour goes first; the others wait, and get a `turn` sentence when only they are left
  const timely = open.filter((d) => lightFits(d.light, ctx.timeOfDay));
  const candidates = timely.length > 0 ? timely : open;
  const found = weightedPick(candidates, candidates.map((d) => discoveryWeight(d, length, ctx, steers)), root.fork('discovery'));

  const env: FillEnv = { crew, destination: dest, find: found };
  if (home) env.home = home;

  const lineIds: string[] = [skeleton.id];
  const inStory = new Set<string>();
  const use = (id: string): void => {
    if (inStory.has(id)) return;
    inStory.add(id);
    lineIds.push(id);
  };
  const flags: VoyageStory['flags'] = {};
  let neighbourId: string | undefined;
  let asideItem: Packed | undefined;

  // the story's own clock: it starts at the launch hour (a dusk with a sunny find in it is still day) and moves on
  // when something is told that needs the dark, or the sun
  let hour: TimeOfDay = ctx.timeOfDay === 'dusk' && found.light === 'sun' ? 'day' : ctx.timeOfDay;
  const eligible = (pool: readonly Line[]): Line[] =>
    pool.filter((l) => !inStory.has(l.id) && fits(l, ctx, shape, dest.id) && lightFits(l.light, hour));

  const leastPacked = (r: Seeded, from: readonly Packed[]): Packed => {
    const low = leastUsed(from, usage, (p) => `item:${p.item.id}`);
    return r.pick(low);
  };

  const fromPool = (pool: readonly Line[], r: Seeded, slot: SlotKind, steer?: (l: Line) => number): string => {
    const got = fillPick(eligible(pool), (l) => l.t, env, usage, r, steer);
    if (!got) return pack.lines.fallback[slot];
    use(got.line.id);
    if (got.line.light === 'dark') hour = 'night';
    return got.text;
  };

  const neighbourBeat = (r: Seeded): string => {
    const n = r.pick(leastUsed(about, usage, (x) => `nb:${x.id}`));
    neighbourId = n.id;
    env.neighbour = n;
    const lines = n.lines.encounter.map((t, i) => ({ id: `nbline:${n.id}-${i + 1}`, t }));
    let beat: string;
    const next = n.ordered ? leastUsed(lines, usage, (l) => l.id)[0]! : undefined;
    const got = (next && tryFill(next.t, env) !== undefined ? { line: next, text: fillLine(next.t, env) } : undefined)
      ?? fillPick(lines, (l) => l.t, env, usage, r);
    if (got) {
      use(got.line.id);
      beat = got.text;
    } else beat = pack.lines.fallback.neighbour;
    use(`nb:${n.id}`);
    if (steers.neighbour) {
      const gift = n.lines.gift[0];
      const text = gift === undefined ? undefined : tryFill(gift, env);
      if (text !== undefined) beat = `${beat} ${text}`;
      flags.neighbourGift = true;
    }
    return beat;
  };

  const slotBeat = (slot: SlotKind, index: number): string => {
    const r = root.fork(`slot:${index}:${slot}`);
    switch (slot) {
      case 'open':
        return fromPool(pack.lines.open, r, slot);
      case 'travel':
        return fromPool(pack.lines.travel, r, slot, (l) => (l.mood && steers.moods.has(l.mood) ? 4 : 1));
      case 'neighbour':
        return neighbourBeat(root.fork('neighbour'));
      case 'aside': {
        if (packed.length > 0) {
          const p = leastPacked(r, packed);
          const text = tryFill(p.item.tripLine, { ...env, item: p.item, packer: p.packer });
          if (text !== undefined) {
            asideItem = p;
            use(`item:${p.item.id}`);
            return text;
          }
        }
        return fromPool(pack.lines.aside, r, slot);
      }
      case 'discovery': {
        const turn = found.light && !lightFits(found.light, hour) ? tryFill(r.fork('turn').pick(pack.lines.turn[found.light]), env) : undefined;
        if (found.light === 'dark') hour = 'night';
        else if (found.light === 'sun' && hour === 'night') hour = 'day';
        const beat = isRevisit ? fromPool(pack.lines.rev, r, slot) : tryFill(found.text, env) ?? pack.lines.fallback.discovery;
        return turn === undefined ? beat : `${turn} ${beat}`;
      }
      case 'home': {
        let beat = fromPool(pack.lines.home, r, slot);
        if (packed.length > 0) {
          const rest = packed.filter((p) => p !== asideItem);
          const p = rest.length > 0 ? leastPacked(r, rest) : packed[0]!;
          const text = tryFill(p.item.homeLine, { ...env, item: p.item, packer: p.packer });
          if (text !== undefined) {
            use(`item:${p.item.id}`);
            beat = `${beat} ${text}`;
          }
        }
        return beat;
      }
    }
  };
  const beats = skeleton.slots.map(slotBeat);
  use(`d:${found.id}`);

  // blanks: one each, aboard or not; never the same stem twice in one story
  const blankRng = root.fork('blanks');
  const writers: { otter: StoryOtter; other?: StoryOtter; pool: BlankLine['pool'] }[] = crew.map((c, i) => ({
    otter: c, other: crew[1 - i] ?? home, pool: 'trip',
  }));
  if (home) writers.push({ otter: home, other: crew[0], pool: 'home' });
  const blanks: StoryBlank[] = [];
  for (const w of writers) {
    const pool = steers.about && w.other ? 'about' : w.pool;
    const blankEnv: FillEnv = { ...env, me: w.otter };
    if (w.other) blankEnv.other = w.other;
    const lines = pack.lines.blank.filter((b) => b.pool === pool && !inStory.has(b.id) && fits(b, ctx, shape, dest.id));
    const got = fillPick(lines, (b) => b.t, blankEnv, usage, blankRng);
    if (!got) continue;
    use(got.line.id);
    blanks.push({
      memberId: w.otter.memberId, id: got.line.id, prompt: fillLine(got.line.prompt, blankEnv), stem: got.text,
    });
  }

  // goods
  const keepsake = !isRevisit && knownItem(found.keepsakeItemId) && !owned.has(found.keepsakeItemId) ? found.keepsakeItemId : undefined;
  const finds = root.fork('finds');
  const base = length === 'paddle' ? (finds.next() < 0.5 ? 1 : 0) : length === 'drift' ? 1 : 2;
  const count = Math.min(3, base + (steers.extraFind ? 1 : 0));
  const sideFinds = finds.shuffle(dest.sideFinds)
    .filter((id) => knownItem(id) && !owned.has(id) && id !== found.keepsakeItemId)
    .slice(0, count);

  const story: VoyageStory = {
    v: 1, skeletonId: skeleton.key, beats, beatKinds: [...skeleton.slots], lineIds, discoveryId: found.id, isRevisit,
    sideFinds, blanks, flags,
  };
  if (neighbourId !== undefined) story.neighbourId = neighbourId;
  if (keepsake) story.keepsakeItemId = keepsake;
  return story;
}

const ANSWER_MAX = 60;
/** An answer that brings its own full stop, question or exclamation mark, perhaps inside a closing quote or bracket. */
const ENDS_ITSELF = /[.!?\u2026\u3002\uff01\uff1f]["'\u2019\u201d)\]]*$/u;

/** At most `max` characters, never through the middle of one that is built from several (a family emoji, an accent). */
function clip(text: string, max: number): string {
  let out = '';
  let n = 0;
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) {
    n += Array.from(segment).length;
    if (n > max) break;
    out += segment;
  }
  // one endless pile of accents is not worth keeping whole
  return (out || Array.from(text).slice(0, max).join('')).trim();
}

/**
 * Put an answer into a stem: one line, trimmed, at most 60 characters. An empty answer leaves the blank open.
 * The sentence ends once: an answer with its own ending keeps it and the stem gives up its full stop.
 */
export function fillBlank(stem: string, answer: string): string {
  const at = stem.indexOf('____');
  let text = clip(answer.replace(/\s+/gu, ' ').trim(), ANSWER_MAX).replace(/[,;]+$/u, '').trimEnd();
  if (at < 0 || !text) return stem;
  const before = stem.slice(0, at);
  let after = stem.slice(at + 4);
  const quoted = before.endsWith('"') && after.startsWith('"');
  if (quoted) {
    // the stem has the quotes already
    text = text.replace(/^["\u201c](.+)["\u201d]$/u, '$1');
    if (/[^.]\.$/u.test(text)) text = text.slice(0, -1);
  } else if (after.startsWith('.')) {
    if (/[^.]\.$/u.test(text)) text = text.slice(0, -1);
    else if (ENDS_ITSELF.test(text)) after = after.slice(1);
  }
  return before + text + after;
}
