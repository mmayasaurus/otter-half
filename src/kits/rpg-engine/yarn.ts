import type { Id, MemberId, RecapOpts, YarnEntry } from './types';
import { hash32 } from './rng';
import { arr, byCode, int } from './util';

type Template = { one: string[]; many?: string[]; weight: number };

/** Dabble's sentences. The last `one` line of every kind uses no key, so there is always something to say. */
export const YARN_TEMPLATES: Record<Id, Template> = {
  'hero.sworn': {
    weight: 30,
    one: [
      '{name} is a Tender now. The form was signed in the wrong box, and it still counts.',
      'Somebody took the Tender oath. I held the inkwell, which is also a job.',
    ],
    many: ['{n} oaths, one inkwell. I am still finding ink.'],
  },
  'expedition.set-out': {
    weight: 5,
    one: [
      '{by} pointed at a map and said "that way". It was that way.',
      'An expedition set out. I waved until my arm asked me to stop.',
    ],
    many: ['{n} expeditions set out. I have run out of clean handkerchiefs to wave.'],
  },
  'run.untangle': {
    weight: 20,
    one: [
      '{by} settled a small something and will not stop mentioning the knot.',
      'A tangle was untangled. I kept a bit of the string, for the archive.',
      'Something was in a twist, and now it is in a drawer.',
    ],
    many: [
      '{n} tangles, all of them settled. I have drawn the best one. It looks like a potato.',
      '{n} small troubles sorted. I put them in order of fluffiness.',
    ],
  },
  'run.knotty': {
    weight: 45,
    one: [
      '{by} met a proper knot, very politely.',
      'A knotty one came undone. It made a noise like a sigh in a teapot.',
    ],
    many: ['{n} knotty ones. I ran out of names for knots and called the last one Gerald.'],
  },
  'run.snarl': {
    weight: 90,
    one: [
      'The big Snarl let go. It took two of you, one rope and a great deal of nodding.',
      'A Snarl was settled. I measured it first, but I was holding the ruler backward.',
    ],
    many: ['{n} Snarls settled. The chart has started to look relaxed.'],
  },
  'run.scene': {
    weight: 40,
    one: [
      '{by} stopped to talk to somebody. I wrote down everything except the important part.',
      'There was a conversation. Somebody gestured with a biscuit.',
    ],
    many: ['{n} conversations. I have mixed up who said what, and it reads better.'],
  },
  'run.camp': {
    weight: 15,
    one: [
      '{by} sat by the Kettle. The Kettle was pleased and pretended not to be.',
      'There was a stop at the Kettle. The good mug was used.',
    ],
    many: ['{n} stops at the Kettle. The good mug has been promoted.'],
  },
  'run.tieup': {
    weight: 30,
    one: [
      'Two ends, two pairs of paws, one very large bow. I was asked not to call it a bow.',
      'A tie-up was tied up. I checked it by leaning on it.',
    ],
  },
  'run.trader': {
    weight: 4,
    one: [
      '{by} looked at everything on the stall, and then at the price, and then at the view.',
      'A trader was visited. I asked what the smallest thing cost. It was the button I had just dropped.',
    ],
    many: ['{n} stops at a stall. I have been told that asking the price of the stall is not done.'],
  },
  'run.cache': {
    weight: 6,
    one: [
      '{by} opened a box that was not locked, only shy.',
      'There was a box, and then there was an open box. I have kept the hinge squeak in my notes.',
    ],
    many: ['{n} boxes opened. I sat in the biggest one for a bit, to see what it is like.'],
  },
  'run.regroup': {
    weight: 50,
    one: [
      'There was a sit-down. It was a very good sit-down, with a rock.',
      'The plan was put back in its envelope for another go. The envelope is lovely.',
    ],
    many: ['{n} sit-downs. I have started a list of the best rocks.'],
  },
  'line.tied': {
    weight: 100,
    one: [
      'An island is tied on again. It looks exactly the same, only less likely to leave.',
      'A line was tied. I tugged it to be sure, and the island tugged me.',
    ],
    many: ['{n} islands tied on. The sea has fewer loose bits in it.'],
  },
  'star.named': {
    weight: 85,
    one: [
      'There is a star called {name}. It has been told.',
      'A star got its name. It twinkled, but I think it does that anyway.',
    ],
    many: ['{n} stars have names now. The rest are being very patient.'],
  },
  'gift.given': {
    weight: 70,
    one: [
      "{by} left something in a kitbag that was not {by}'s kitbag. On purpose, I am told.",
      'A present changed kitbags. The wrapping was mostly knot.',
    ],
    many: ['{n} presents changed kitbags. The kitbags are confused and happy.'],
  },
  'twokey.made': {
    weight: 65,
    one: [
      'Half of a thing met the other half of a thing. Now it is a thing.',
      'Something was made that took both of you to make. The Workbench hummed.',
    ],
    many: ['{n} things made by two pairs of paws. I counted the paws.'],
  },
  'level.up': {
    weight: 55,
    one: [
      'Level {to}. I looked for the extra bit and could not find it, but I am sure it is there.',
      'You are both slightly more Tender than you were. It shows in the elbows.',
    ],
    many: ['Up a level, and up again. I have had to sharpen the pencil.'],
  },
  'fray.held': {
    weight: 25,
    one: [
      "Fray held the other end and would like the word 'heroically' put somewhere in this sentence.",
      'Fray stood in and stood very straight.',
    ],
    many: ['Fray held the other end, {n} times. Heroically, heroically, and so on.'],
  },
  'splice.first': {
    weight: 80,
    one: [
      'Two of you did one thing. I have checked, and it was one thing.',
      'There was a Splice nobody had done before. I clapped at the wrong moment.',
    ],
    many: ['{n} brand new Splices. I ran out of arrows for the diagram.'],
  },
  'kettle.answered': {
    weight: 60,
    one: [
      'The Kettle asked something, and it was answered. The rest stays with the Kettle.',
      'Words were said by the Kettle. I looked at the ceiling, politely.',
    ],
    many: ['{n} answers at the Kettle. I only wrote down the steam.'],
  },
  'waymark.left': {
    weight: 35,
    one: [
      'Somebody pinned a note to the map. I read it. Then I remembered it was not for me.',
      'There is a new pin in the map. It is straighter than mine.',
    ],
    many: ['{n} notes pinned to the map. It rustles now.'],
  },
  'station.built': {
    weight: 30,
    one: [
      'The Ropewalk has a new bit. It smells of sawdust and good intentions.',
      'Something was built. There is one screw left over, and nobody is discussing it.',
    ],
    many: ['{n} new bits on the Ropewalk. The leftover screws have a jar.'],
  },
  'errand.back': {
    weight: 10,
    one: [
      'The errand came home damp and pleased, with its pockets full.',
      'An errand got back. It says the ferry was exactly where it was left.',
    ],
    many: ['{n} errands came home. The doormat has asked for a word.'],
  },
  errand: {
    weight: 20,
    one: [
      '"{title}" is crossed off the Slate. I crossed it off twice, for neatness.',
      'Something was crossed off the Slate. The chalk is very small now.',
    ],
    many: ['{n} jobs off the Slate. There is a nice clean corner to draw in.'],
  },
  'fish.first': {
    weight: 25,
    one: [
      '{by} landed a {fish}. It was asked to sign the book, and did.',
      'A new fish was introduced to everybody and then went home.',
    ],
    many: ['{n} new fish in the book. Their handwriting is dreadful.'],
  },
  'galley.page': {
    weight: 15,
    one: [
      '{by} wrote a new page for the galley. There is flour on this one too.',
      'The galley book grew a page. It sticks to the next one, deliciously.',
    ],
    many: ['{n} new pages for the galley. The book no longer closes.'],
  },
  'path.taken': {
    weight: 50,
    one: [
      '{by} picked a Path. I asked where it goes, and the answer was "along".',
      'A Path was chosen. I drew it straight, and was told it is not.',
    ],
    many: ['{n} Paths picked. They run side by side, if I hold the map up to the light.'],
  },
  'knack.picked': {
    weight: 50,
    one: [
      'The two of them have a new habit in common. I am told it is a good one.',
      'A Knack was picked. I tried it at home and knocked over the lamp.',
    ],
    many: ['{n} new Knacks. I have knocked over {n} lamps.'],
  },
};

export const YARN_KINDS: readonly Id[] = /*#__PURE__*/ Object.keys(YARN_TEMPLATES);

type AnyTemplate = { one: string[]; many?: string[]; weight?: number };

const templateOf = (kind: Id, o?: RecapOpts): AnyTemplate | undefined => {
  const t = o?.templates && Object.hasOwn(o.templates, kind) ? o.templates[kind] : undefined;
  const own = Object.hasOwn(YARN_TEMPLATES, kind) ? YARN_TEMPLATES[kind] : undefined;
  const found = t ?? own;
  return found && found.one.length ? found : undefined;
};

function whoIs(by: YarnEntry['by'], forMember: MemberId | undefined, o?: RecapOpts): string {
  if (by === 'both') return 'Both of you';
  if (by === 'fray') return 'Fray';
  const name = o?.names && Object.hasOwn(o.names, by) ? o.names[by] : undefined;
  return name ?? (by === forMember ? 'You' : 'Your partner');
}

/** `fs-pocket-eel`, `undertow`, `run.scene`: small letters and digits only, the way content writes its ids. */
const ID_LIKE = /^(?=.*[a-z])[a-z0-9]+(?:[-._:][a-z0-9]+)*$/;
/** A name is typed by a person and printed as typed, small letters and hyphens included. */
const isRawId = (key: string, v: string): boolean => key !== 'name' && (key.endsWith('Id') || ID_LIKE.test(v));

/** Fills `{keys}`; null when the entry lacks one of them, or has only an id that nobody can put a name to. */
function fill(line: string, e: YarnEntry, n: number, forMember: MemberId | undefined, o?: RecapOpts): string | null {
  let whole = true;
  const text = line.replace(/\{([\w.-]+)\}/g, (_m, key: string) => {
    if (key === 'by') return whoIs(e.by, forMember, o);
    if (key === 'n') return String(n);
    const v = e.data && Object.hasOwn(e.data, key) ? e.data[key] : undefined;
    if (typeof v === 'number') return String(v);
    const text = v && (o?.label?.(v) ?? (isRawId(key, v) ? '' : v));
    if (!text) whole = false;
    return text ?? '';
  });
  return whole ? text.replace(/\bYou's\b/g, 'your').replace(/\bBoth of you's\b/g, 'your') : null;
}

function sentence(e: YarnEntry, n: number, forMember: MemberId | undefined, o?: RecapOpts): string {
  const t = templateOf(e.kind, o);
  if (!t) return '';
  const list = n > 1 && t.many?.length ? t.many : t.one;
  const picked = fill(list[hash32(e.id) % list.length]!, e, n, forMember, o);
  return picked ?? fill(t.one[t.one.length - 1]!, e, n, forMember, o) ?? '';
}

/** One entry as Dabble would put it; an empty string for a kind nobody has words for. */
export function yarnLine(e: YarnEntry, forMember?: MemberId, o?: RecapOpts): string {
  return sentence(e, 1, forMember, o);
}

export function recap(
  entries: YarnEntry[], since: number, forMember: MemberId, o?: RecapOpts,
): { lines: string[]; highlights: YarnEntry[] } {
  const older = (a: YarnEntry, b: YarnEntry): number => a.at - b.at || byCode(a.id, b.id);
  const groups = new Map<Id, { weight: number; list: YarnEntry[] }>();
  for (const e of arr(entries).slice().sort(older)) {
    if (!(e.at > since) || (o?.include !== 'all' && e.by === forMember)) continue;
    const t = templateOf(e.kind, o);
    if (!t) continue;
    const g = groups.get(e.kind);
    if (g) g.list.push(e);
    else groups.set(e.kind, { weight: int(t.weight, 20), list: [e] });
  }
  const newest = (g: { list: YarnEntry[] }): YarnEntry => g.list[g.list.length - 1]!;
  const top = Array.from(groups.values())
    .sort((a, b) => b.weight - a.weight || older(newest(b), newest(a)))
    .slice(0, Math.max(0, int(o?.max, 3)))
    .sort((a, b) => older(newest(a), newest(b)));
  const lines: string[] = [];
  const highlights: YarnEntry[] = [];
  for (const g of top) {
    const line = sentence(newest(g), g.list.length, forMember, o);
    if (!line) continue;
    lines.push(line);
    highlights.push(newest(g));
  }
  return { lines, highlights };
}
