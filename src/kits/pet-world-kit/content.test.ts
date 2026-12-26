// The content lint: counts, mixes, lengths, banned words and grammar rules, over everything this kit says.
import { describe, expect, it } from 'vitest';
import { HIDDEN_COVES } from './coves';
import { DESTINATIONS } from './destinations';
import { fillLine } from './fill';
import { SHAPES } from './fixtures';
import type { ShapeName } from './fixtures';
import { NEIGHBOURS } from './neighbours';
import { factSourceHint } from './pack';
import { PACK } from './pack/content';
import { SATCHEL_ITEMS } from './satchel';
import { SEASONS } from './seasons';
import { TRAIT_ORDER, primaryTrait } from './traitRules';
import type { FillEnv, Line, LineNeeds, NeighbourLineKey } from './types';

// Every count is at the v1 target, none at the floor.
const COUNTS = {
  destinations: 8, neighbours: 16, discoveries: 64, open: 36, travel: 56, aside: 12, home: 18, rev: 6, satchel: 12,
  blankTrip: 16, blankHome: 8, blankAbout: 6, opinionEach: 6, facts: 60, seasons: 4, seasonLines: 4, coves: 13,
};
const NEIGHBOUR_LINES: Record<NeighbourLineKey, number> = { greet: 2, encounter: 5, gift: 1, farewell: 2, float: 2 };
const BANNED = /\b(streaks?|missed|fail(?:ed|s|ure)?|lapsed?|forgot(?:ten)?|overdue|lonely|sad otters?|come back|should|must|pets?|sharks?|orcas?|oil|cages?|leash(?:es)?|hunters?|hunted)\b/i;
const EATING = /\b(eat|eats|ate|eaten|eating|swallow(?:ed|s)?|devour(?:ed|s)?|lunch|dinner|bit|bite|chew(?:ed|s)?|crunch(?:ed|es)?|tasty|delicious)\b/i;
/** Lines that say an eating word and are fine: nobody with a name is on the menu. Matched by a distinctive piece. */
const EATING_OK = ['That is my lunch'];

const { discoveries, facts, lines } = PACK;
const aboutIds = new Set(lines.blank.filter((b) => b.pool === 'about').map((b) => b.id));
const poolLines: Line[] = [...lines.open, ...lines.travel, ...lines.aside, ...lines.home, ...lines.rev, ...lines.blank];
const neighbourLines = NEIGHBOURS.flatMap((n) => (Object.keys(n.lines) as NeighbourLineKey[]).flatMap((k) => n.lines[k].map((t, i) => ({ where: `${n.id}.${k}.${i + 1}`, t }))));

/** Every string a person can read, with where it came from. */
const everything: { where: string; t: string }[] = [
  ...neighbourLines,
  ...poolLines.map((l) => ({ where: l.id, t: l.t })),
  ...lines.blank.map((l) => ({ where: `${l.id} prompt`, t: l.prompt })),
  ...Object.entries(lines.opinion).flatMap(([o, ts]) => ts.map((t, i) => ({ where: `opinion.${o}.${i + 1}`, t }))),
  ...Object.entries(lines.turn).flatMap(([k, ts]) => ts.map((t) => ({ where: `turn.${k}`, t }))),
  ...Object.entries(lines.fallback).map(([k, t]) => ({ where: `fallback.${k}`, t })),
  ...discoveries.flatMap((d) => [
    { where: `${d.id} title`, t: d.title }, { where: `${d.id} inText`, t: d.inText }, { where: `${d.id} text`, t: d.text },
    { where: `${d.id} question`, t: d.question }, ...d.replies.map((r) => ({ where: `${d.id} reply ${r.id}`, t: r.text })),
  ]),
  ...facts.flatMap((f) => [{ where: `${f.id} title`, t: f.title }, { where: `${f.id} body`, t: f.body }]),
  ...DESTINATIONS.flatMap((d) => [d.name, d.inText, d.blurb, d.rumour, d.alt].map((t) => ({ where: d.id, t }))),
  ...NEIGHBOURS.flatMap((n) => [n.name, n.species, n.role, n.voice, n.alt].map((t) => ({ where: n.id, t }))),
  ...SATCHEL_ITEMS.flatMap((s) => [s.name, s.inText, s.blurb, s.steers, s.tripLine, s.homeLine].map((t) => ({ where: s.id, t }))),
  ...SEASONS.flatMap((s) => [s.name, s.blurb, ...s.lines].map((t) => ({ where: s.id, t }))),
  ...HIDDEN_COVES.flatMap((c) => [c.name, c.foundLine, c.revivedLine, c.cousin.name, c.cousin.species, c.cousin.blurb].map((t) => ({ where: c.id, t }))),
];
const offenders = (bad: (t: string, where: string) => boolean, from = everything): string[] =>
  from.filter(({ t, where }) => bad(t, where)).map(({ where, t }) => `${where}: ${t}`);
const tally = <T extends string>(items: T[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const i of items) out[i] = (out[i] ?? 0) + 1;
  return out;
};
const duplicates = (ids: string[]): string[] => ids.filter((id, i) => ids.indexOf(id) !== i);

describe('quantities', () => {
  it('has every piece the spec asks for', () => {
    expect({
      destinations: DESTINATIONS.length, neighbours: NEIGHBOURS.length, discoveries: discoveries.length,
      open: lines.open.length, travel: lines.travel.length, aside: lines.aside.length, home: lines.home.length,
      rev: lines.rev.length, satchel: SATCHEL_ITEMS.length,
      blankTrip: lines.blank.filter((b) => b.pool === 'trip').length, blankHome: lines.blank.filter((b) => b.pool === 'home').length,
      blankAbout: lines.blank.filter((b) => b.pool === 'about').length,
      opinionEach: Math.min(...Object.values(lines.opinion).map((o) => o.length)), facts: facts.length,
      seasons: SEASONS.length, seasonLines: Math.min(...SEASONS.map((s) => s.lines.length)), coves: HIDDEN_COVES.length,
    }).toEqual(COUNTS);
    for (const n of NEIGHBOURS) {
      expect(Object.fromEntries(Object.entries(n.lines).map(([k, v]) => [k, v.length])), n.id).toEqual(NEIGHBOUR_LINES);
    }
  });

  it('has the right mix of openings, travel lines, asides and homecomings', () => {
    expect(tally(lines.open.map((l) => `${l.when?.timeOfDay ?? l.when?.tide ?? l.when?.season}`))).toEqual({
      dawn: 4, day: 4, dusk: 4, night: 4, 'low-low': 2, low: 2, mid: 2, high: 2, stormlight: 3, welling: 3, longlight: 3, gathering: 3,
    });
    for (const d of DESTINATIONS) {
      const own = lines.travel.filter((l) => l.dest === d.id);
      expect(own.length, d.id).toBe(6);
      expect(own.some((l) => l.mood === 'still') && own.some((l) => l.mood === 'play') && own.some((l) => l.needs === 'rider'), d.id).toBe(true);
      const dives = own.filter((l) => l.dive).length;
      if (d.id === 'cove-edge') expect(dives).toBe(0); else expect(dives, d.id).toBeGreaterThanOrEqual(2);
      // whoever is aboard, a travel slot always has a choice of lines
      for (const shape of ['solo', 'two-paddlers'] as const) {
        expect(own.filter((l) => !l.needs || l.needs === shape || (shape === 'two-paddlers' && l.needs === 'duo')).length, `${d.id} ${shape}`).toBeGreaterThanOrEqual(2);
      }
    }
    expect(lines.travel.filter((l) => !l.dest)).toHaveLength(8);
    expect(tally(lines.aside.map((l) => `${l.needs}`))).toEqual({ solo: 6, duo: 6 });
    expect(tally(lines.home.map((l) => `${l.needs}`))).toEqual({ solo: 3, home: 3, 'two-paddlers': 6, rider: 6 });
  });

  it('keeps every id unique', () => {
    expect(duplicates([...poolLines.map((l) => l.id)])).toEqual([]);
    expect(duplicates([...discoveries, ...facts, ...DESTINATIONS, ...NEIGHBOURS, ...SATCHEL_ITEMS, ...SEASONS, ...HIDDEN_COVES].map((x) => x.id))).toEqual([]);
    for (const l of poolLines) expect(l.id).toMatch(/^(open|travel|aside|home|rev|blank):[a-z0-9-]+$/);
    expect(duplicates(poolLines.map((l) => l.t))).toEqual([]);
    expect(duplicates(neighbourLines.map((l) => l.t))).toEqual([]);
    expect(duplicates(discoveries.map((d) => d.question))).toEqual([]);
  });
});

describe('places', () => {
  it('has consistent links both ways', () => {
    for (const d of DESTINATIONS) {
      expect(d.discoveries.length, d.id).toBe(8);
      expect(discoveries.filter((x) => x.destinationId === d.id).map((x) => x.id).sort()).toEqual([...d.discoveries].sort());
      expect(d.neighbours.length).toBeGreaterThanOrEqual(3);
      const here = NEIGHBOURS.filter((n) => d.neighbours.includes(n.id));
      expect(here.length, d.id).toBe(d.neighbours.length);
      expect(here.filter((n) => !n.when).length, `${d.id} always has somebody about`).toBeGreaterThanOrEqual(2);
      expect(NEIGHBOURS.filter((n) => n.homes.includes(d.id)).map((n) => n.id).sort()).toEqual([...d.neighbours].sort());
    }
  });

  it('has the exact kind and rarity mix in every place', () => {
    for (const d of DESTINATIONS) {
      const own = discoveries.filter((x) => x.destinationId === d.id);
      expect(tally(own.map((x) => x.kind)), d.id).toEqual({ creature: 2, object: 2, place: 2, weather: 1, sound: 1 });
      expect(tally(own.map((x) => x.rarity)), d.id).toEqual({ common: 4, uncommon: 2, rare: 1, treasure: 1 });
    }
    expect(tally(discoveries.map((d) => d.otterOpinion))).toEqual({ loves: 16, likes: 28, unsure: 12, 'not-for-me': 8 });
  });
});

describe('replies', () => {
  it('obeys the trait rules', () => {
    const primaries: string[] = [];
    for (const d of discoveries) {
      expect(d.replies.map((r) => r.id)).toEqual(['a', 'b', 'c']);
      for (const r of d.replies) {
        const deltas = Object.values(r.traits);
        expect(deltas.length, d.id).toBeGreaterThanOrEqual(1);
        expect(deltas.length, d.id).toBeLessThanOrEqual(2);
        expect(deltas.every((n) => n === 1 || n === 2), d.id).toBe(true);
        expect(deltas.reduce((a, b) => a + b, 0), d.id).toBeLessThanOrEqual(3);
      }
      const p = d.replies.map((r) => primaryTrait(r.traits));
      expect(new Set(p).size, d.id).toBe(3);
      primaries.push(...p);
    }
    const counts = tally(primaries);
    for (const t of TRAIT_ORDER) {
      expect(counts[t], `${t} in ${JSON.stringify(counts)}`).toBeGreaterThanOrEqual(32);
      expect(counts[t], `${t} in ${JSON.stringify(counts)}`).toBeLessThanOrEqual(45);
    }
  });
});

describe('fact cards', () => {
  it('covers every topic, with honest hedges', () => {
    expect(tally(facts.map((f) => f.topic))).toEqual({ fur: 8, paws: 6, food: 8, tools: 6, rest: 6, pups: 6, kelp: 7, pools: 6, cousins: 5, comeback: 2 });
    const hedges = tally(facts.map((f) => f.hedge));
    expect(hedges['popular-but-overstated']).toBeGreaterThanOrEqual(6);
    expect(hedges.sometimes).toBeGreaterThanOrEqual(14);
  });

  it('gives every card exactly one source and a hint', () => {
    const sources = [
      ...discoveries.flatMap((d) => (d.factId ? [d.factId] : [])),
      ...NEIGHBOURS.flatMap((n) => (n.factId ? [n.factId] : [])),
      ...DESTINATIONS.flatMap((d) => (d.factId ? [d.factId] : [])),
    ];
    expect(duplicates(sources)).toEqual([]);
    expect([...sources].sort()).toEqual(facts.map((f) => f.id).sort());
    for (const f of facts) expect(factSourceHint(f.id, PACK), f.id).toMatch(/^(Turns up at|Comes with a first trip to|Somebody at) /);
    for (const d of DESTINATIONS) {
      const n = discoveries.filter((x) => x.destinationId === d.id && x.factId).length + (d.factId ? 1 : 0);
      expect(n, d.id).toBeGreaterThanOrEqual(3);
    }
  });
});

/** Words that put the sun, or the dark, in the scene; a text with one of them has to say so, or be listed here. */
const LIT = /\b(sun|sunny|sunlight|sunbeams?|moonlight|stars|shadows?|daylight|morning|evening|night|tonight|midnight|glow(?:ed|ing)?|lit|moon|gold)\b/i;
const LIT_OK: Record<string, string> = {
  'home:thanks-lift': 'talks about tomorrow',
  'gb-glow-comb': 'a crumb of glimmer lights an ear at any hour',
  'gb-moon-jelly': 'the name of the jelly', 'gb-night-heron': 'the name of the bird',
};

describe('light', () => {
  it('is declared by every text that shows the sun or the dark', () => {
    const named = [
      ...[...lines.open, ...lines.travel, ...lines.aside, ...lines.home, ...lines.rev].filter((l) => !l.light && !l.when?.timeOfDay).map((l) => ({ where: l.id, t: l.t })),
      ...discoveries.filter((d) => !d.light).map((d) => ({ where: d.id, t: d.text })),
      ...SATCHEL_ITEMS.flatMap((s) => [{ where: s.id, t: s.tripLine }, { where: s.id, t: s.homeLine }]),
    ];
    expect(offenders((t, where) => LIT.test(t) && !LIT_OK[where], named)).toEqual([]);
    expect(tally(discoveries.map((d) => d.light ?? 'any'))).toEqual({ any: 57, sun: 4, dark: 3 });
    expect(lines.turn.sun).toHaveLength(3);
    expect(lines.turn.dark).toHaveLength(3);
  });

  it('leaves every place finds, and every slot lines, at every hour', () => {
    for (const d of DESTINATIONS) {
      expect(discoveries.filter((x) => x.destinationId === d.id && !x.light).length, d.id).toBeGreaterThanOrEqual(5);
      expect(lines.travel.filter((l) => l.dest === d.id && !l.needs && !l.light).length, d.id).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('lengths', () => {
  it('keeps every sentence under 25 words', () => {
    const long = everything.flatMap(({ where, t }) => t.split(/(?<=[.!?]"?)\s+/).map((s) => ({ where, t: s, n: s.split(/\s+/).filter((w) => /[\p{L}\p{N}{]/u.test(w)).length })));
    expect(long.filter((s) => s.n >= 25).map((s) => `${s.n} ${s.where}: ${s.t}`)).toEqual([]);
  });

  it('fits the cards', () => {
    const over = (max: number, items: { where: string; t: string }[]): string[] => items.filter((x) => x.t.length > max).map((x) => `${x.t.length} ${x.where}: ${x.t}`);
    expect(over(240, discoveries.map((d) => ({ where: d.id, t: d.text })))).toEqual([]);
    expect(over(110, discoveries.map((d) => ({ where: d.id, t: d.question })))).toEqual([]);
    expect(over(60, discoveries.flatMap((d) => d.replies.map((r) => ({ where: `${d.id} ${r.id}`, t: r.text }))))).toEqual([]);
    expect(over(32, [...discoveries, ...facts].map((d) => ({ where: d.id, t: d.title })))).toEqual([]);
    expect(over(240, facts.map((f) => ({ where: f.id, t: f.body })))).toEqual([]);
    expect(over(240, poolLines.map((l) => ({ where: l.id, t: l.t })))).toEqual([]);
    expect(over(240, neighbourLines)).toEqual([]);
    expect(over(110, NEIGHBOURS.map((n) => ({ where: n.id, t: n.lines.gift[0]! })))).toEqual([]);
    expect(over(110, SATCHEL_ITEMS.flatMap((s) => [s.tripLine, s.homeLine].map((t) => ({ where: s.id, t }))))).toEqual([]);
  });
});

describe('words', () => {
  it('uses none of the banned words', () => {
    expect(offenders((t) => BANNED.test(t))).toEqual([]);
  });

  it('has no leftovers, double spaces, dashes used as punctuation, or stray quotes', () => {
    expect(offenders((t) => t.trim() !== t || t === '' || / {2}|\u2014|\u2013|\bTODO\b|lorem|undefined/i.test(t))).toEqual([]);
    expect(offenders((t) => (t.match(/"/g) ?? []).length % 2 === 1)).toEqual([]);
  });

  it('never puts a named neighbour next to an eating word', () => {
    const names = new RegExp(`\\b(${NEIGHBOURS.map((n) => n.name.replace(/^The /, '')).join('|')}|\\{nb\\})\\b`);
    const inScope = [...neighbourLines, ...discoveries.map((d) => ({ where: d.id, t: d.text })), ...facts.map((f) => ({ where: f.id, t: f.body }))];
    expect(offenders((t) => names.test(t) && EATING.test(t) && !EATING_OK.some((ok) => t.includes(ok)), inScope)).toEqual([]);
  });

  it('keeps to past tense and to forms every otter has', () => {
    const templates = [
      ...poolLines.filter((l) => !l.id.startsWith('blank')).map((l) => ({ where: l.id, t: l.t })), ...neighbourLines,
      ...Object.values(lines.turn).flat().map((t) => ({ where: 'turn', t })), ...discoveries.map((d) => ({ where: d.id, t: d.text })), ...SATCHEL_ITEMS.flatMap((s) => [{ where: s.id, t: s.tripLine }, { where: s.id, t: s.homeLine }]),
    ];
    // "was" straight after a crew pronoun has to be {was}, so singular they reads right
    expect(offenders((t) => /\{(?:(?:a|b|home|me|other)\.)?[tT]hey\} (?:is|are|has|have|was|were|does|do)\b/.test(t), templates)).toEqual([]);
    expect(offenders((t) => /\{crew\} (?:is|are|has|have|was|were|does|do)\b/.test(t), templates)).toEqual([]);
    expect(offenders((t) => /\{[\w.]+\}(?:self|selves)|\{(?:\w+\.)?[tT]heirs\}/.test(t), templates)).toEqual([]);
    expect(offenders((t) => /\b(herself|himself|themselves|themself|hers|theirs)\b/.test(t) && /\{(crew|a|b|they|them)\}/.test(t), templates)).toEqual([]);
  });

  it('declares what a line needs, and gives the diving to the first otter', () => {
    const uses = (t: string, token: string): boolean => new RegExp(`\\{${token}(?:\\.\\w+)?\\}`, 'i').test(t);
    const pair: (LineNeeds | undefined)[] = ['duo', 'rider', 'two-paddlers'];
    expect(poolLines.filter((l) => uses(l.t, 'b') && !pair.includes(l.needs)).map((l) => l.id)).toEqual([]);
    expect(poolLines.filter((l) => uses(l.t, 'home') && l.needs !== 'home').map((l) => l.id)).toEqual([]);
    expect(discoveries.filter((d) => uses(d.text, 'b') || uses(d.text, 'home')).map((d) => d.id)).toEqual([]);
    expect(neighbourLines.filter((l) => uses(l.t, 'b') || uses(l.t, 'home')).map((l) => l.where)).toEqual([]);
    expect(offenders((t) => /\{(crew|b)\} (dived|dove|swam down)/.test(t))).toEqual([]);
  });
});

describe('every template fills for every crew', () => {
  const allowed: Record<ShapeName, LineNeeds[]> = {
    'solo she': ['solo'], 'solo they': ['solo'], 'solo custom': ['solo'], 'solo, name only': ['solo'], 'solo, one at home': ['solo', 'home'],
    'two paddlers': ['duo', 'two-paddlers'], 'paddler and rider': ['duo', 'rider'],
  };
  for (const [name, shape] of Object.entries(SHAPES) as [ShapeName, Pick<FillEnv, 'crew' | 'home'>][]) {
    it(name, () => {
      const env: FillEnv = {
        ...shape, destination: DESTINATIONS[1]!, neighbour: NEIGHBOURS[0]!, item: SATCHEL_ITEMS[0]!, packer: shape.crew[0]!,
        find: discoveries[0]!, me: shape.crew[0]!,
      };
      const other = shape.crew[1] ?? shape.home;
      if (other) env.other = other;
      const templates = [
        ...poolLines.filter((l) => (!l.needs || allowed[name].includes(l.needs)) && (other || !aboutIds.has(l.id))).map((l) => [l.id, l.t] as const),
        ...Object.values(lines.turn).flat().map((t) => ['turn', t] as const), ...neighbourLines.map((l) => [l.where, l.t] as const), ...discoveries.map((d) => [d.id, d.text] as const),
        ...SATCHEL_ITEMS.flatMap((s) => [[s.id, s.tripLine] as const, [s.id, s.homeLine] as const]),
      ];
      for (const [where, t] of templates) {
        const text = fillLine(t, env);
        expect(text, where).not.toMatch(/[{}]|undefined/);
        if (name === 'solo, name only') expect(fillLine(t, { ...env, crew: [{ ...env.crew[0]!, pronouns: { subject: 'zey', object: 'zem', possessive: 'zeir', nameOnly: true } }] }), where).not.toMatch(/\bz(ey|em|eir)\b/i);
        expect(text.length, `${where}: ${text}`).toBeLessThanOrEqual(360);
        expect(text.charAt(0), `${where}: ${text}`).not.toMatch(/[a-z]/);
      }
      for (const b of lines.blank.filter((x) => (!x.needs || allowed[name].includes(x.needs)) && (x.pool !== 'about' || other))) {
        expect(fillLine(b.t, env).split('____'), b.id).toHaveLength(2);
        expect(fillLine(b.prompt, env), b.id).not.toMatch(/[{}]/);
      }
    });
  }

  it('has fallbacks without any token', () => {
    expect(Object.values(lines.fallback).filter((t) => /[{}]/.test(t))).toEqual([]);
    expect(Object.keys(lines.fallback).sort()).toEqual(['aside', 'discovery', 'home', 'neighbour', 'open', 'travel']);
  });
});
