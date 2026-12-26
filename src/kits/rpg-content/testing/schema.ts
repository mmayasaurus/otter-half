import type { ContentKind, CorePack, ChapterPack, Id } from '@/kits/rpg-engine';
import { extraLines, type PackExtras } from '../extras';
import { lintText, REVIEW_RULES, type TextKind } from './words';

export interface Issue { path: string; rule: string; message: string; severity?: 'error' | 'review' }

type Obj = Record<string, unknown>;
export const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
export const asArr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

/** What an `id(...)` field may point at. Beyond the index's own kinds there are a few that accept more than one. */
export type RefKind = ContentKind | 'heroUse' | 'poolCache' | 'speaker' | 'line' | 'lodger';
/** `rule` is what a dangling reference is reported as; most are plain `ref.missing`. */
export interface Ref { path: string; kind: RefKind; id: string; rule: string; deprecated: boolean }
export interface FlagUse { path: string; flag: string; chapterId: string; read: boolean }

/** One pass over every definition gathers what the later rules need, so shape and references are declared once. */
export class Walk {
  issues: Issue[] = [];
  refs: Ref[] = [];
  flags: FlagUse[] = [];
  arts: { id: Id; kind: string; from: string }[] = [];
  effects: { path: string; effect: Obj }[] = [];
  /** The pack being walked: 'core' or a chapter id. */
  pack = 'core';
  deprecated = false;
  constructor(private lintWords = true) {}
  add(path: string, rule: string, message: string): void {
    this.issues.push({ path, rule, message, ...(REVIEW_RULES.has(rule) ? { severity: 'review' as const } : {}) });
  }
  text(path: string, s: string, kind: TextKind, allow?: readonly string[]): void {
    if (this.lintWords) for (const rule of lintText(s, kind, allow)) this.add(path, rule, `${kind}: "${s}"`);
  }
}
export type Field = ((x: unknown, path: string, w: Walk) => void) & { optional?: true };

// ---- descriptors ------------------------------------------------------------------------------------------------

const bad = (w: Walk, path: string, want: string, x: unknown) => w.add(path, 'shape.type', `expected ${want}, found ${JSON.stringify(x)?.slice(0, 60)}`);

export const opt = (f: Field): Field => Object.assign((x: unknown, p: string, w: Walk) => f(x, p, w), { optional: true as const });
export const str: Field = (x, p, w) => { if (typeof x !== 'string' || !x) bad(w, p, 'a string', x); };
export const bool: Field = (x, p, w) => { if (typeof x !== 'boolean') bad(w, p, 'true or false', x); };
export const int = (min: number, max: number): Field => (x, p, w) => {
  if (!Number.isInteger(x) || (x as number) < min || (x as number) > max) bad(w, p, `a whole number from ${min} to ${max}`, x);
};
export const oneOf = (...list: (string | number | boolean)[]): Field => (x, p, w) => {
  if (!list.includes(x as string)) bad(w, p, `one of ${list.join(', ')}`, x);
};
/** Array items are addressed by their own id where they have one, so paths survive a reorder. */
export const arr = (f: Field, min = 0, max = 999): Field => (x, p, w) => {
  if (!Array.isArray(x)) return bad(w, p, 'a list', x);
  if (x.length < min || x.length > max) bad(w, p, `a list of ${min} to ${max}`, x);
  x.forEach((v, i) => f(v, `${p}.${isObj(v) && typeof v.id === 'string' && v.id ? v.id : i}`, w));
};
export const tuple = (...fs: Field[]): Field => (x, p, w) => {
  if (!Array.isArray(x) || x.length !== fs.length) return bad(w, p, `${fs.length} values`, x);
  fs.forEach((f, i) => f(x[i], `${p}.${i}`, w));
};
export const rec = (key: Field, value: Field): Field => (x, p, w) => {
  if (!isObj(x)) return bad(w, p, 'a map', x);
  for (const [k, v] of Object.entries(x)) {
    key(k, `${p}.${k}`, w);
    value(v, `${p}.${k}`, w);
  }
};
export const id = (kind: RefKind, rule = 'ref.missing'): Field => (x, p, w) => {
  if (typeof x !== 'string' || !x) return bad(w, p, `the id of a ${kind}`, x);
  w.refs.push({ path: p, kind, id: x, rule, deprecated: w.deprecated });
};
export const text = (kind: TextKind, ...allow: string[]): Field => (x, p, w) => {
  if (typeof x !== 'string') return bad(w, p, 'text', x);
  w.text(p, x, kind, allow);
};
export const art = (kind: string): Field => (x, p, w) => {
  if (typeof x !== 'string' || !x) return bad(w, p, 'an art id', x);
  w.arts.push({ id: x, kind, from: p });
};
const plainJson = (x: unknown): boolean =>
  x === null || typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x))
  || (Array.isArray(x) ? x.every(plainJson) : isObj(x) && Object.values(x).every(plainJson));
/** An id, a flag or a list of them joined by colons: nothing a player reads. */
const CODE = /^[a-z0-9]+([-:_.][a-z0-9]+)*$/;
/** Words inside free JSON are read by players like any others, so every string that is not an id is linted as a line. */
const jsonWords = (x: unknown, p: string, w: Walk): void => {
  if (typeof x === 'string') {
    if (!CODE.test(x)) w.text(p, x, 'line', ['star', 'hero']);
  } else if (typeof x === 'object' && x !== null) for (const [k, v] of Object.entries(x)) jsonWords(v, `${p}.${k}`, w);
};
/** Extras: anything that is plain JSON. */
export const json: Field = (x, p, w) => {
  if (!plainJson(x)) return bad(w, p, 'plain JSON', x);
  jsonWords(x, p, w);
};

/** Pack fields no engine type has. Each belongs to a shape by name; their readers all have a default. */
export const PACK_EXTRAS: Record<string, readonly string[]> = {
  chapter: ['beats', 'questIds', 'festival', 'tending', 'tendingSceneIds'],
  pull: ['endCards'],
  scene: ['extras'],
  camp: ['extras'],
  option: ['extras'],
  pack: ['extras'],
};
type Shape = Record<string, Field>;
function fields(x: Obj, p: string, w: Walk, shape: Shape, name?: string): void {
  const extra = (name && PACK_EXTRAS[name]) || [];
  for (const [k, f] of Object.entries(shape)) {
    if (x[k] === undefined) {
      if (!f.optional) w.add(p, 'shape.missing', `"${k}" is missing`);
    } else f(x[k], `${p}.${k}`, w);
  }
  for (const k of Object.keys(x)) {
    if (k in shape) continue;
    if (extra.includes(k)) json(x[k], `${p}.${k}`, w);
    else w.add(`${p}.${k}`, 'shape.unknown-key', `"${k}" is not a field here`);
  }
}
export const obj = (shape: Shape, name?: string): Field => (x, p, w) => (isObj(x) ? fields(x, p, w, shape, name) : bad(w, p, 'an object', x));
/** A tagged union: `tag` picks the shape. */
const union = (tag: string, shapes: Record<string, Shape>, common: Shape = {}): Field => (x, p, w) => {
  if (!isObj(x)) return bad(w, p, 'an object', x);
  const shape = shapes[String(x[tag])];
  if (!shape) return w.add(p, 'shape.type', `${tag} "${String(x[tag])}" is not known`);
  fields(x, p, w, { [tag]: str, ...common, ...shape });
};
const lazy = (f: () => Field): Field => (x, p, w) => f()(x, p, w);

const chapterOf = (flag: string, w: Walk, chapterId?: unknown): [chapter: string, flag: string] => {
  const m = /^([a-z0-9]+):(.+)$/.exec(flag);
  return m ? [m[1]!, m[2]!] : [typeof chapterId === 'string' ? chapterId : w.pack, flag];
};
const flagUse = (read: boolean): Field => (x, p, w) => {
  if (typeof x !== 'string' || !x) return bad(w, p, 'a flag name', x);
  const [chapterId, flag] = chapterOf(x, w);
  w.flags.push({ path: p, flag, chapterId, read });
};

// ---- the shared small shapes ------------------------------------------------------------------------------------

const MARK = oneOf('soaked', 'warmed', 'snagged', 'dizzy', 'listening', 'lit');
const MARK_ANY = oneOf('soaked', 'warmed', 'snagged', 'dizzy', 'listening', 'lit', 'any');
const TRAIT = oneOf('brawn', 'finesse', 'wits', 'heart');
const TRAIT_ANY = oneOf('brawn', 'finesse', 'wits', 'heart', 'any');
const SPEED = oneOf('swift', 'steady', 'slow');
const STAT = oneOf('poise', 'power', 'ward');
const SLOT = oneOf('tool', 'garb', 'charm', 'memento');
const TARGET = oneOf('mostTangled', 'leastTangled', 'threatening', 'markedForMe', 'self', 'partner', 'sameAsPartner', 'mostFocus');
const TO = opt(oneOf('self', 'partner', 'party'));
const KIND = oneOf('untangle', 'knotty', 'scene', 'camp', 'trader', 'cache', 'snarl', 'tieup');
const pct = int(-100, 400);
const levelRange = tuple(int(1, 30), int(1, 30));

const cond = union('k', {
  always: {}, selfPoiseBelow: { pct: int(1, 100) }, partnerPoiseBelow: { pct: int(1, 100) }, partnerFrazzled: {}, foeHasMark: { mark: MARK },
  foeCountAtLeast: { n: int(1, 4) }, focusAtLeast: { n: int(1, 3) }, tetherAtLeast: { n: int(1, 5) }, knotsShowing: {},
  partnerSignal: { signal: oneOf('setting-up', 'cover-me', 'going-big', 'your-call', 'untying', 'saving-up') },
});
const order = (use: RefKind, rule?: string) => obj({ when: cond, use: id(use, rule), target: TARGET });

const effectShape = union('op', {
  hit: { power: int(1, 400), hits: opt(int(1, 6)) }, steady: { power: int(1, 400), to: TO }, cover: { power: int(1, 400), turns: int(1, 9), to: TO },
  mark: { mark: MARK, turns: int(1, 9) }, cash: { mark: MARK, bonusPct: int(0, 200), then: opt(lazy(() => effects)) },
  status: { id: id('status'), turns: int(1, 99), to: TO }, cleanse: { tag: oneOf('bother', 'boon', 'marks', 'weather', 'all'), to: TO },
  focus: { amount: int(-3, 3), to: TO }, tether: { amount: int(1, 5) }, untie: { n: int(1, 5) }, redirect: {}, decoy: {}, delay: { rounds: oneOf(1) },
  rally: { pct: int(1, 100) }, weather: { id: id('weather'), turns: int(1, 99) }, if: { cond, then: lazy(() => effects), else: opt(lazy(() => effects)) },
});
const effect: Field = (x, p, w) => {
  effectShape(x, p, w);
  if (isObj(x)) w.effects.push({ path: p, effect: x });
};
const effects: Field = arr(effect, 1, 6);

const mod = union('k', {
  statPct: { stat: STAT, pct }, markTurns: { mark: MARK_ANY, plus: int(1, 3) }, cashBonusPct: { mark: MARK_ANY, pct },
  onCash: { mark: MARK_ANY, effects, perRound: opt(oneOf(1)), perUntangling: opt(oneOf(1)), partnerMark: opt(oneOf(true)) },
  startFocus: { n: int(1, 3) }, startTether: { n: int(1, 5) }, startCover: { power: int(1, 300) }, startStatus: { id: id('status'), turns: int(1, 99) },
  onGuard: { effects, to: oneOf('self', 'partner') }, afterGuardHitPct: { pct }, rallyPct: { pct: int(1, 100) }, lastStand: {},
  speedUp: { from: oneOf('slow'), to: oneOf('steady', 'swift'), uses: int(1, 9) }, untiePlus: { n: int(1, 3) },
  checkPlus: { trait: TRAIT_ANY, n: int(1, 3), withPaw: opt(oneOf(true)) }, paws: { plus: int(1, 3) }, spliceCost: { minus: int(1, 3), uses: int(1, 9) },
  noWeather: {}, steadyPct: { pct }, firstHitPct: { pct }, startCoverPct: { pct },
});
const mods = arr(mod, 1, 4);

const itemSeed = obj({ baseId: id('item'), ilvl: int(1, 60), rarity: int(0, 3), plus: int(0, 5), stat: obj({ id: STAT, value: int(1, 99) }), traitId: opt(id('trait')), twinKey: opt(str) });
const bundle = obj({
  xp: opt(int(1, 500)), loot: opt(arr(obj({ tableId: id('lootTable'), level: int(1, 30) }), 1)), items: opt(arr(itemSeed, 1)),
  mats: opt(rec(id('material'), int(1, 99))), flags: opt(rec(flagUse(false), int(0, 999))), codex: opt(arr(obj({ kind: str, id: str }), 1)),
});
const flagCond: Field = (x, p, w) => {
  obj({ flag: str, op: oneOf('set', 'unset', 'eq', 'gte', 'lt'), n: opt(int(0, 999)), chapterId: opt(str) })(x, p, w);
  if (!isObj(x) || typeof x.flag !== 'string') return;
  const [chapterId, flag] = chapterOf(x.flag, w, x.chapterId);
  w.flags.push({ path: p, flag, chapterId, read: true });
};
const ifs = opt(arr(flagCond, 1));
const setFlag = obj({ flag: flagUse(false), n: opt(int(0, 999)) });
const dropSpec = union('k', {
  nothing: {}, material: { id: id('material'), min: int(1, 99), max: int(1, 99) }, item: { slot: opt(SLOT), tag: opt(str), rarityFloor: opt(int(0, 2)) },
  twin: { id: opt(id('twin')) }, table: { id: id('lootTable') },
});
const costs = opt(rec(id('material', 'recipe.cost'), json));

// ---- definitions, one per kind ----------------------------------------------------------------------------------

const retire: Shape = { deprecated: opt(oneOf(true)), replacedBy: opt(str) };
const def = (shape: Shape, name?: string): Field => {
  const f = obj({ id: str, ...shape, ...retire }, name);
  return (x, p, w) => {
    w.deprecated = isObj(x) && x.deprecated === true;
    f(x, p, w);
    w.deprecated = false;
  };
};
const orders = obj({ stance: oneOf('bold', 'steady', 'careful'), rules: arr(order('heroUse'), 1, 4) });

const calling = def({
  name: text('name'), blurb: text('desc'), mods: obj({ poisePct: int(50, 150), powerPct: int(50, 150), wardPct: int(50, 150) }),
  keyTrait: TRAIT, secondTrait: TRAIT, traitPct: int(0, 20), applies: tuple(MARK, MARK), cashes: tuple(MARK, MARK), protectSkillId: id('skill'),
  pathIds: tuple(str, str), paths: arr(obj({ id: str, name: text('name'), blurb: text('desc') }), 2, 2), spliceOpenId: id('spliceHalf'),
  spliceFinishId: id('spliceHalf'), loadoutPriority: arr(id('skill')), defaultOrders: arr(obj({ from: int(1, 30), orders }), 1), crest: art('crest'),
  voice: tuple(str, str, str),
});
const skill = def({
  name: text('name'), desc: text('desc'), icon: art('skill'), calling: id('calling'), unlock: int(1, 30), path: opt(str), cost: int(0, 3), speed: SPEED,
  target: oneOf('foe', 'allFoes', 'partner', 'self', 'party'), effects, lineIds: opt(arr(id('line'))),
});
// The engine itself carries out some signature moves, so a move may list no effects of its own.
const moveDef = def({
  name: text('name'), speed: SPEED, target: oneOf('hero', 'heroes', 'self', 'kin'), effects: arr(effect, 0, 6), card: text('card'), cost: opt(int(0, 3)), drivenBy: opt(str),
});
const status = def({
  name: text('name'), desc: text('desc'), tag: oneOf('boon', 'bother'), maxStacks: int(1, 1), charges: opt(int(1, 9)), icon: art('status'),
  mods: opt(obj({ powerPct: opt(pct), wardPct: opt(pct), hitTakenPct: opt(pct), hitDealtPct: opt(pct), focusGain: opt(int(-3, 3)), speedShift: opt(oneOf(-1, 1, 2)) })),
  roundEnd: opt(effects), special: opt(oneOf('repeat-last', 'avoid-next-hit', 'halve-next-hit', 'cannot-target-source')),
});
const weather = def({ name: text('name'), desc: text('desc'), rules: arr(union('k', {
  markNoFade: { mark: MARK }, markTurns: { mark: MARK, plus: int(-3, 3) }, heroSpeed: { from: oneOf('swift'), to: oneOf('steady') }, steadyPct: { pct },
  roundEndMark: { mark: MARK, turns: int(1, 9) }, heroHitTakenPct: { pct },
}), 1) });
const behavior = oneOf('repeat-lock', 'flees-unless-cornered', 'mimic', 'weather', 'cling', 'dawdle', 'adapts', 'fuse');
const looseEnd = def({
  name: text('name'), family: id('family'), tier: int(1, 4), archetype: oneOf('plain', 'bruiser', 'slippery', 'knotty'), behaviors: arr(behavior),
  ai: arr(order('move', 'ai.shape')), becomes: id('keep'), lootTableId: id('lootTable'), art: art('looseEnd'),
  params: opt(obj({ weatherId: opt(id('weather')), fuseMoveId: opt(id('move')) })),
});
const knotPattern = obj({
  count: opt(int(1, 4)), knots: opt(arr(obj({ by: oneOf('a', 'b', 'either'), need: opt(MARK_ANY), pick: opt(oneOf(0, 1)), pile: opt(str) }), 1, 5)),
  rounds: int(1, 5), every: int(1, 12), effectId: id('move'), firstAt: opt(int(1, 12)), onEnter: opt(oneOf(true)), sameRound: opt(oneOf(true)),
});
const pull = def({
  prompt: opt(text('line')), ends: tuple(text('title'), text('title')), beats: int(1, 6), title: opt(text('title')), intro: opt(text('line')),
  done: opt(text('line')), fray: opt(text('line')), helpers: opt(arr(id('npc'))), besides: opt(tuple(id('npc'), id('npc'))),
  steps: opt(arr(obj({ heave: text('line'), puzzles: opt(arr(obj({
    clueTo: oneOf(0, 1), clue: text('line'), askedOf: oneOf(0, 1), prompt: text('line'), options: arr(obj({ id: str, label: text('card') }), 2, 4),
    right: str, wrong: rec(str, text('line')),
  }))) }), 1)),
}, 'pull');
const snarl = def({
  name: text('name'), chapterId: id('chapter'), art: art('snarl'), center: art('center'), pull, staggerLineId: opt(id('line')), settleLineId: opt(id('line')),
  phases: arr(obj({ belowPct: int(1, 100), ai: arr(order('move', 'ai.shape')), knots: knotPattern, sayLineId: opt(id('line')) }), 1, 5),
  scale: opt(obj({ tanglePct: int(20, 300), hitPct: int(20, 300) })), twist: opt(json),
});
const encounter = def({
  level: int(1, 30), foes: arr(id('looseEnd')), snarl: opt(id('snarl')), lootTableId: opt(id('lootTable')),
  band: opt(obj({ settledPct: tuple(int(0, 100), int(0, 100)), rounds: tuple(int(1, 30), int(1, 30)) })),
});
const condition = def({
  name: text('name'), desc: text('desc'), icon: opt(art('condition')), kind: opt(oneOf('buff', 'region', 'far-line')), scope: opt(oneOf('untangling', 'check')),
  charges: opt(int(1, 9)), mods: opt(mods), foePct: opt(obj({ tangle: opt(pct), power: opt(pct) })), foeHitPct: opt(int(1, 200)), weather: opt(id('weather')),
  perks: opt(obj({ startFocus: opt(int(1, 3)), startCoverPct: opt(pct), markTurns: opt(rec(MARK, int(1, 3))), cashBonusPct: opt(pct), rallyPct: opt(pct),
    guardFocus: opt(int(1, 3)), steadyPct: opt(pct), firstHitPct: opt(pct) })),
  notInSnarl: opt(oneOf(true)), rules: opt(arr(union('k', {
    signalsPerPlan: { value: int(0, 6) }, reverseOrderEvery: { n: int(1, 9) }, markTurns: { delta: int(-3, 3) }, foeLevel: { delta: oneOf(1) },
    onPartnerCash: { who: oneOf('self', 'both'), focus: oneOf(1), once: oneOf('round', 'battle') }, restUp: { pct }, start: { focus: opt(int(-3, 3)), tether: opt(int(-5, 5)) },
  }), 1)),
});
const item = def({
  name: text('item'), text: text('desc'), slot: SLOT, stat: STAT, minIlvl: int(1, 60), weight: int(0, 100), callings: opt(arr(id('calling'), 1)), tags: opt(arr(str)),
  traits: arr(id('trait', 'item.traits')), fixedTrait: opt(id('trait', 'item.traits')), twin: opt(obj({ id: id('twin'), half: oneOf('a', 'b') })), keep: opt(oneOf(true)),
  storied: opt(oneOf(true)), art: art('item'),
});
const twin = def({ name: text('name'), halves: tuple(id('item'), id('item')), mods, line: text('desc') });
const lootTable = def({ rolls: int(1, 9), entries: arr(obj({ weight: json, drop: dropSpec })) });
const recipe = def({
  kind: oneOf('upgrade', 'craft'), name: opt(text('item')), toPlus: opt(int(1, 5)), resultBaseId: opt(id('item')), resultRarity: opt(int(0, 3)), cost: costs, each: costs,
  station: oneOf('workbench', 'galley'), stationLevel: int(1, 5), requires: opt(obj({ flag: flagUse(true) })),
});
const errand = def({ name: text('title'), hours: oneOf(2, 4, 8), lootTableId: id('lootTable'), rolls: int(1, 12), docket: arr(text('line'), 1), sendOffLines: arr(text('line'), 1) });
const oddJob = def({
  title: text('title'), text: text('desc'), pair: bool, weight: int(1, 100), minChapter: int(0, 9), n: int(1, 9), goal: union('k', {
    settle: { family: opt(id('family')) }, cash: { partners: opt(oneOf(true)) }, untie: {}, splice: {}, node: { kind: KIND },
    check: { band: opt(oneOf('setback', 'mixed', 'clean', 'flourish')) }, kettle: {}, gift: {}, waymark: {}, errand: {}, upgrade: {}, craft: {}, insync: {}, fish: {}, cook: {},
  }),
});
const npc = def({ name: text('name'), species: opt(text('name')), role: text('desc'), regionId: opt(id('region')), art: art('npc') });
const banterSet = def({ exchanges: arr(obj({ a: opt(id('temperament')), b: opt(id('temperament')), lines: arr(tuple(oneOf('a', 'b'), text('line')), 1, 6) }), 1) });

const option = obj({
  id: str, label: text('button'), tag: opt(str), to: opt(str), if: ifs, way: opt(oneOf('a', 'b')), set: opt(arr(setFlag, 1)), give: opt(bundle),
  needs: opt(obj({ calling: opt(id('calling')), topTrait: opt(TRAIT), trait: opt(TRAIT), atLeast: opt(int(1, 9)), origin: opt(id('origin')) })),
}, 'option');
const beat = union('k', {
  line: { who: id('speaker'), text: text('line') }, banter: { setId: id('banter') }, choice: { lead: oneOf('alternate', 'either'), options: arr(option, 2, 4) },
  crossroads: { options: arr(option), together: bool }, spotlight: { trait: TRAIT, atLeast: int(1, 4), text: text('line', 'hero') }, pull: { pullId: id('pull') }, toast: {},
  check: { trait: TRAIT, difficulty: json, setback: opt(str), mixed: opt(str), clean: opt(str), flourish: opt(str), sealed: opt(bool) },
  name: { what: oneOf('star', 'legend', 'guest-room') }, pick: { listId: id('pickList') }, unsaid: {}, give: { bundle }, goto: { to: str },
}, { id: opt(str), if: ifs });
const scene = def({
  title: text('title'), regionId: id('region'), kind: str, together: opt(bool), tags: opt(arr(str)), alt: opt(text('line')), est: opt(int(10, 600)), yarn: opt(text('line')),
  sections: arr(obj({ id: str, beats: arr(beat) })),
}, 'scene');
const pin = obj({ row: int(0, 8), lanes: opt(arr(oneOf(0, 1, 2), 1, 3)), kind: KIND, defId: str, together: opt(bool), then: opt(obj({ kind: KIND, defId: str })) });
const poolOf = (kind: RefKind) => opt(arr(id(kind, 'chapter.shape')));
const pools = { untangle: poolOf('encounter'), knotty: poolOf('encounter'), scene: poolOf('scene'), cache: poolOf('poolCache'), trader: poolOf('trader') };
const freeKinds = (f: Field) => obj({ untangle: opt(f), knotty: opt(f), scene: opt(f), cache: opt(f), trader: opt(f) });
const chapter = def({
  index: int(0, 99), title: text('title'), regionId: id('region'), levels: levelRange, snarlId: opt(id('snarl')), tieupSceneId: opt(id('scene')),
  festivalSceneId: opt(id('scene')), prologueSceneId: opt(id('scene')), tendingIds: opt(arr(id('tending'))), unlocks: opt(arr(str)), lessons: opt(rec(str, arr(id('lesson')))),
  expeditions: arr(obj({ index: int(0, 9), kind: oneOf('story', 'short'), title: text('title'), level: int(1, 30), rows: oneOf(5, 9), pins: arr(pin), pools: obj(pools), fixedMap: opt(id('map')) })),
  regroup: opt(obj({ lines: arr(text('line')), hints: rec(id('encounter'), arr(text('line'))) })), together: opt(rec(str, text('line'))),
  feed: opt(rec(str, text('line', 'star'))), recap: opt(arr(text('line'))),
  unsaid: opt(obj({ later: id('scene') })), finale: opt(obj({ latePaw: id('scene') })),
}, 'chapter');
const perRow = tuple(oneOf(2, 3), oneOf(2, 3));
const region = def({
  name: text('name'), blurb: text('line'), conditionId: opt(id('condition')), art: opt(art('region')), rules: obj({
    weights: freeKinds(int(0, 100)), min: opt(freeKinds(int(0, 20))), max: opt(freeKinds(int(0, 20))), noRepeat: opt(arr(oneOf('untangle', 'knotty', 'scene', 'cache', 'trader'))),
    nodesPerRow: opt((x, p, w) => (Array.isArray(x) ? perRow(x, p, w) : obj({ early: perRow, late: perRow })(x, p, w))),
    fightsPerRoute: opt(tuple(int(0, 9), int(0, 9))), laneTags: opt(tuple(str, str, str)), fallbacks: opt(arr(arr(str, 5, 9))), far: opt(obj({ ...pools, campId: opt(id('camp')) })),
  }),
});
const camp = def({
  regionId: id('region'), banterSetId: opt(id('banter')), promptIds: opt(arr(id('prompt'))), actionIds: opt(arr(id('campAction'))), sceneId: opt(id('scene')),
  vignettes: arr(obj({ id: str, text: text('line'), if: ifs, withGuest: opt(id('lodger')) })),
}, 'camp');
const quest = def({
  chapterId: id('chapter'), title: text('title'), giver: opt(id('npc')), blurb: opt(text('line')), requires: arr(flagCond), give: bundle, steps: arr(obj({
    id: str, text: text('line'), onDone: opt(bundle), by: opt(oneOf('either', 'each', 'a', 'b')), goal: union('k', {
      run: { kind: KIND, defId: str }, flag: { cond: flagCond }, settle: { looseEndId: id('looseEnd'), n: int(1, 20) }, collect: { materialId: id('material'), n: int(1, 50) }, both: { act: str },
    }),
  }), 1),
});
const trader = def({ npcId: id('npc'), shell: text('line'), greetings: arr(text('line'), 1), stock: arr(obj({
  baseId: opt(id('item')), materialId: opt(id('material')), n: opt(int(1, 20)), price: oneOf('small', 'medium', 'large'), limit: int(1, 9),
}), 1) });
const mapNode = obj({ id: str, row: int(0, 8), lane: oneOf(0, 1, 2), kind: KIND, defId: opt(str), next: arr(str), tags: opt(arr(str)) });

/** List key → the definition it holds and the kind its ids belong to. */
type ListSpec = Record<string, readonly [kind: ContentKind, def: Field]>;
const SHARED: ListSpec = {
  looseEnds: ['looseEnd', looseEnd], moves: ['move', moveDef], items: ['item', item], twins: ['twin', twin], lootTables: ['lootTable', lootTable], recipes: ['recipe', recipe],
  npcs: ['npc', npc], banter: ['banter', banterSet], errands: ['errand', errand], oddJobs: ['oddJob', oddJob], conditions: ['condition', condition],
};
export const CORE_LISTS: ListSpec = {
  callings: ['calling', calling], skills: ['skill', skill],
  spliceHalves: ['spliceHalf', def({ calling: id('calling'), half: oneOf('open', 'finish'), nameFragment: text('name'), effects, target: opt(oneOf('foe', 'allFoes')) })],
  marks: ['mark', def({ name: text('name'), desc: text('desc'), shape: text('desc'), appliedBy: tuple(id('calling'), id('calling')), cashedBy: tuple(id('calling'), id('calling')), fadeLine: text('toast') })],
  statuses: ['status', status], weathers: ['weather', weather],
  families: ['family', def({ name: text('name'), behavior, blurb: text('desc'), shape: str, keepId: id('keep'), homeChapters: opt(arr(str)) })],
  keeps: ['keep', def({ name: text('name'), line: text('desc'), dropId: id('material') })],
  materials: ['material', def({ name: text('name'), desc: text('desc'), class: oneOf('material', 'ingredient', 'supply'), buffId: opt(id('condition')), icon: art('material') })],
  buffs: ['condition', condition],
  stations: ['station', def({ name: text('name'), desc: text('desc'), gives: tuple(...Array.from({ length: 5 }, () => text('desc'))), levels: arr(obj({ shells: int(1, 9999), mats: rec(id('material'), int(1, 99)) }), 4, 4) })],
  campActions: ['campAction', def({ name: text('name'), desc: text('desc'), trait: opt(TRAIT), give: opt(bundle), combos: arr(obj({ with: id('campAction'), name: text('name'), give: bundle })) })],
  traits: ['trait', def({ name: text('name'), desc: text('desc'), mods, minRarity: opt(int(0, 3)) })],
  knacks: ['knack', def({ name: text('name'), desc: text('desc'), tier: int(1, 3), tag: oneOf('breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger', 'open'), mods })],
  origins: ['origin', def({ name: text('title'), blurb: text('desc'), leanTrait: TRAIT_ANY, mementoId: id('item'), flag: str })],
  temperaments: ['temperament', def({ name: text('name'), blurb: text('desc') })],
  ...SHARED,
};
export const PACK_LISTS: ListSpec = {
  ...SHARED, snarls: ['snarl', snarl], encounters: ['encounter', encounter], pulls: ['pull', pull], scenes: ['scene', scene], camps: ['camp', camp], quests: ['quest', quest],
  prompts: ['prompt', def({ depth: oneOf('sparks', 'embers', 'deep-coals'), form: str, text: text('prompt'), tags: opt(arr(str)) })],
  tending: ['tending', def({ chapterId: id('chapter'), sceneId: id('scene'), weight: int(1, 100), once: opt(bool), requires: opt(arr(flagCond)) })],
  traders: ['trader', trader], caches: ['cache', def({ lootTableId: id('lootTable'), finds: arr(text('line'), 1) })],
  pickLists: ['pickList', def({ title: text('title'), options: arr(obj({ id: str, label: text('title'), blurb: text('line') }), 2) })],
  lessons: ['lesson', def({ title: text('title'), body: text('line'), by: id('npc'), trigger: str })],
  fallbackMaps: ['map', def({ genV: int(1, 99), nodes: arr(mapNode, 5), start: arr(str, 1), finale: str, fallback: opt(oneOf(true)) })],
};

const WORD_MAPS: Record<string, TextKind> = { cards: 'card', looks: 'desc', settleLines: 'desc', codexLines: 'desc' };
const wordMaps = (x: unknown, p: string, w: Walk) => {
  if (!isObj(x)) return bad(w, p, 'an object', x);
  for (const [k, v] of Object.entries(x)) {
    const kind = WORD_MAPS[k];
    if (kind) rec(str, k === 'cards' ? arr(text(kind)) : text(kind))(v, `${p}.${k}`, w);
    else if (k === 'basicNames') rec(id('calling'), text('name'))(v, `${p}.${k}`, w);
    else if (k === 'markShapes') rec(id('mark'), text('desc'))(v, `${p}.${k}`, w);
    else w.add(`${p}.${k}`, 'shape.unknown-key', `"${k}" is not a field here`);
  }
};
const LINE_KIND: Record<string, TextKind> = { look: 'desc', settle: 'desc', codex: 'desc', card: 'card' };
/** `definePack` copies `extras` into the lines. Those were linted where they were written; everything else is linted here. */
const linesField = (extras: unknown): Field => (x, p, w) => {
  if (!isObj(x)) return bad(w, p, 'a map', x);
  const copied = extraLines(isObj(extras) ? (extras as PackExtras) : undefined);
  for (const [k, v] of Object.entries(x)) if (!Object.hasOwn(copied, k) || copied[k] !== v) text(LINE_KIND[k.split('-')[0]!] ?? 'line')(v, `${p}.${k}`, w);
};

function lists(pack: Obj, spec: ListSpec, w: Walk, required: boolean): void {
  for (const [key, [kind, f]] of Object.entries(spec)) {
    if (pack[key] === undefined) {
      if (required && key !== 'conditions' && key !== 'campActions') w.add(`${w.pack}.${key}`, 'shape.missing', `"${key}" is missing`);
    } else {
      arr(f)(pack[key], `${w.pack}.${key}`, w);
      for (const d of asArr(pack[key]))
        if (isObj(d) && typeof d.replacedBy === 'string') w.refs.push({ path: `${w.pack}.${key}.${String(d.id)}.replacedBy`, kind, id: d.replacedBy, rule: 'ref.missing', deprecated: true });
    }
  }
}
function rest(pack: Obj, known: string[], w: Walk, name: string): void {
  for (const k of Object.keys(pack)) if (!known.includes(k)) w.add(`${w.pack}.${k}`, 'shape.unknown-key', `"${k}" is not a field of a ${name}`);
}

/** Walks the core and every chapter once: shapes, words, references, flags, art and effects come out of this. */
export function walk(core: CorePack, chapters: readonly ChapterPack[], words = true): Walk {
  const w = new Walk(words);
  const c = core as unknown as Obj;
  int(1, 9999)(c.contentV, 'core.contentV', w);
  lists(c, CORE_LISTS, w, true);
  if (c.actions !== undefined) arr(obj({ id: oneOf('basic', 'guard', 'rally'), name: text('name'), desc: text('desc'), icon: art('skill') }), 3, 3)(c.actions, 'core.actions', w);
  if (c.extras !== undefined) wordMaps(c.extras, 'core.extras', w);
  linesField(c.extras)(c.lines, 'core.lines', w);
  if (c.tuning !== undefined) json(c.tuning, 'core.tuning', w);
  rest(c, [...Object.keys(CORE_LISTS), 'contentV', 'actions', 'extras', 'lines', 'tuning'], w, 'core pack');
  for (const pack of chapters as unknown as Obj[]) {
    w.pack = typeof pack.id === 'string' ? pack.id : 'pack';
    int(1, 9999)(pack.contentV, `${w.pack}.contentV`, w);
    if (pack.chapter === undefined) w.add(w.pack, 'shape.missing', '"chapter" is missing');
    else chapter(pack.chapter, `${w.pack}.chapter`, w);
    if (pack.region === undefined) w.add(w.pack, 'shape.missing', '"region" is missing');
    else region(pack.region, `${w.pack}.region`, w);
    lists(pack, PACK_LISTS, w, false);
    if (pack.lines !== undefined) linesField(pack.extras)(pack.lines, `${w.pack}.lines`, w);
    if (pack.extras !== undefined) wordMaps(pack.extras, `${w.pack}.extras`, w);
    rest(pack, [...Object.keys(PACK_LISTS), 'id', 'contentV', 'chapter', 'region', 'lines', 'extras'], w, 'chapter pack');
  }
  return w;
}
