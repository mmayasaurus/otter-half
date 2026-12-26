// This pack's own promises (spec 4, 5.2, 6 and 10), checked on the plain chapter data. The shared content rules and the
// balance gates are in content.test.ts.
import { beforeAll, describe, expect, it } from 'vitest';
import { ART_IDS } from '@/kits/rpg-art';
import { WORLD_ART_IDS } from '@/kits/rpg-art-world';
import { xpToNext } from '@/kits/rpg-engine';
import type { Beat, FlagCond, Id, LooseEndDef, MoveDef, NodeKind, PullDef, SceneDef } from '@/kits/rpg-engine';
import { loadCore } from '@/kits/rpg-content';
import { ch4 } from './ch4';
import { ch5 } from './ch5';
import { ch6 } from './ch6';
import lock from './ids.lock.json';
import packs from './index';
import { art, LISTED_ART } from './shared/art';
import { choice, crossroads, goto, is, knots, line, opt, puzzle, scene, type ChapterInput } from './shared/build';
import { LIMITS, printedLength, textsOf } from './shared/texts';

const CHAPTERS: ChapterInput[] = [ch4, ch5, ch6];
const each = describe.each(CHAPTERS.map((ch) => [ch.id, ch] as const));
const sceneOf = (ch: ChapterInput, id: Id): SceneDef => {
  const found = ch.scenes.find((s) => s.id === id);
  if (!found) throw new Error(`no scene ${id}`);
  return found;
};
const beatsOf = (s: SceneDef): Beat[] => s.sections.flatMap((x) => x.beats);
const kinds = (s: SceneDef): string[] => beatsOf(s).map((b) => b.k);
const allBeats = (ch: ChapterInput): Beat[] => ch.scenes.flatMap(beatsOf);

let coreEnds: LooseEndDef[] = [];
let coreMoves: MoveDef[] = [];
beforeAll(async () => {
  const core = await loadCore();
  coreEnds = core.looseEnds;
  coreMoves = core.moves;
});
const endOf = (ch: ChapterInput, id: Id): LooseEndDef => {
  const found = [...ch.looseEnds, ...coreEnds].find((l) => l.id === id);
  if (!found) throw new Error(`no Loose End ${id}`);
  return found;
};

describe('the export', () => {
  it('is chapters 4, 5 and 6 in order, with no other runtime export', async () => {
    expect(packs.map((p) => p.id)).toEqual(['ch4', 'ch5', 'ch6']);
    expect(packs.map((p) => p.chapter.index)).toEqual([4, 5, 6]);
    expect(Object.keys(await import('./index'))).toEqual(['default']);
  });

  it('gives every encounter a band and every prompt a form', () => {
    for (const p of packs) {
      for (const e of p.encounters) expect(e.band.rounds).toHaveLength(2);
      for (const k of p.prompts ?? []) expect(k.form).toBe('open');
    }
  });
});

describe('art()', () => {
  it('returns the wanted id when an art kit lists it, and the fallback otherwise', () => {
    expect(art('folk-gull-1', 'x')).toBe('folk-gull-1');
    expect(art('folk-walrus-1', 'x')).toBe('x');
  });

  it('only the spoon and the figurehead are drawn from their own id, and nothing else is off the list', () => {
    const named = CHAPTERS.flatMap((ch) => [
      ch.region.art ?? 'no art', ...ch.npcs.map((n) => n.art), ...ch.looseEnds.map((l) => l.art), ...ch.items.map((i) => i.art),
      ...ch.snarls.flatMap((s) => [s.art, s.center]),
    ]);
    expect(named.filter((id) => !LISTED_ART.has(id)).sort()).toEqual(['ch4-spoon', 'ch6-figurehead']);
  });

  it('shows what the words say: slippers, a red and a green lamp, a page', () => {
    const artOf = (id: string) => CHAPTERS.flatMap((ch) => [...ch.items, ...ch.looseEnds]).find((x) => x.id === id)?.art;
    expect(['ch6-it-slippers', 'ch6-it-lantern-port', 'ch6-it-lantern-starboard', 'ch4-le-loose-leaf'].map(artOf))
      .toEqual(['gear-slipper-coral', 'gear-lamp-red', 'gear-lamp-green', 'le-left-behinds-leaf']);
  });

  it('lists only ids the art kits really draw', () => {
    const drawn = new Set<string>([...ART_IDS, ...WORLD_ART_IDS]);
    expect([...LISTED_ART].filter((id) => !drawn.has(id))).toEqual([]);
  });
});

describe('builders', () => {
  const meta = { regionId: 'ledger-shoals', kind: 'node' as const, est: 1, alt: '', yarn: '' };
  it('keeps sections in order with start first', () => {
    const s = scene('x', 'X', meta, { start: [goto('b')], b: [line('fray', 'b')], c: [] });
    expect(s.sections.map((x) => x.id)).toEqual(['start', 'b', 'c']);
    expect(() => scene('x', 'X', meta, { b: [], start: [] })).toThrow(/start/);
  });
  it('wants an id on every deciding beat, unique in its scene', () => {
    expect(() => scene('x', 'X', meta, { start: [choice('', 'either', [])] })).toThrow(/no id/);
    expect(() => scene('x', 'X', meta, { start: [choice('q', 'either', [])], b: [choice('q', 'either', [])] })).toThrow(/twice/);
  });
  it('a Crossroads is always together, and an option writes its flags', () => {
    const beat = crossroads('q', [opt('a', 'A', 'end', { way: 'a', set: [['trust', 1]] })]);
    expect(beat).toMatchObject({ k: 'crossroads', together: true, options: [{ id: 'a', to: 'end', way: 'a', set: [{ flag: 'trust', n: 1 }] }] });
    expect(is('trust', 2)).toEqual([{ flag: 'trust', op: 'eq', n: 2 }]);
  });
  it('reads Knots and puzzles', () => {
    expect(knots('a:keep', 'either')).toEqual([{ by: 'a', need: 'any', pile: 'keep' }, { by: 'either', need: 'any' }]);
    expect(() => knots('c')).toThrow();
    expect(puzzle(1, 'clue', 'q', [['x', 'X'], ['y', 'Y']], 'x', 'no')).toMatchObject({ clueTo: 1, askedOf: 0, wrong: { y: 'no' } });
  });
});

/** Bytes after gzip, the way the packs travel. */
const gzipped = async (text: string): Promise<number> =>
  (await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).byteLength;

const WEIGHT = { plain: 1, bruiser: 1.6, slippery: 0.6, knotty: 2.5 } as const;
/** The tables of spec 4.4, with the rows the gates changed (README): level and Tangle weight, U1 to U8 then K1 to K3. */
const TABLE: Record<string, [level: number, weight: number][]> = {
  ch4: [[14, 2.6], [14, 2.6], [14, 2.2], [14, 2.2], [14, 2.6], [15, 2.6], [15, 3.2], [15, 2.8], [14, 3.5], [14, 4.1], [15, 4.1]],
  ch5: [[15, 2.6], [15, 2.6], [15, 2.6], [16, 2.2], [16, 2.2], [16, 2.6], [16, 2.8], [16, 3.2], [15, 3.5], [16, 4.1], [16, 3.5]],
  ch6: [[17, 2.6], [17, 2.6], [17, 3], [17, 2.2], [17, 2.6], [18, 2.2], [18, 2.8], [18, 2.8], [17, 3.5], [17, 3.5], [18, 3.7]],
};
const SNARL_LEVEL: Record<string, number> = { ch4: 15, ch5: 17, ch6: 18 };

each('%s encounters', (id, ch) => {
  const ordinary = ch.encounters.filter((e) => !e.snarl);
  const weigh = (foes: Id[]) => Math.round(foes.reduce((n, f) => n + WEIGHT[endOf(ch, f).archetype], 0) * 10) / 10;

  it('have the levels and Tangle weights of the tables', () => {
    expect(ordinary.map((e) => [e.level, weigh(e.foes)])).toEqual(TABLE[id]);
    expect(ch.encounters.at(-1)).toMatchObject({ id: `${id}-enc-snarl`, level: SNARL_LEVEL[id], foes: id === 'ch6' ? ['le-encore'] : [] });
  });

  it('keep the composition rules', () => {
    for (const e of ordinary) {
      const foes = e.foes.map((f) => endOf(ch, f));
      const count = (family: Id) => foes.filter((f) => f.family === family).length;
      const knotty = foes.filter((f) => f.tier === 4).length;
      expect(foes.length, e.id).toBeGreaterThanOrEqual(2);
      expect(foes.length, e.id).toBeLessThanOrEqual(4);
      expect(knotty, e.id).toBe(e.id.includes('-k') ? 1 : 0);
      expect(count('clingers'), e.id).toBeLessThanOrEqual(1);
      expect(count('dawdles'), e.id).toBeLessThanOrEqual(1);
      expect(count('squalls'), e.id).toBeLessThanOrEqual(1);
      expect(count('tin-things'), e.id).toBeLessThanOrEqual(3);
      expect(foes.filter((f) => f.family === 'tin-things' && f.tier > 2).length, e.id).toBeLessThanOrEqual(1);
    }
  });

  it('come in four shapes, two untanglings of each', () => {
    // Told apart by who is in them: how many, whether one is sturdy, whether something counts down, whether something slips.
    const shapes = ['swarm', 'duel', 'clock', 'chase', 'duel', 'swarm', 'clock', 'chase'];
    ordinary.slice(0, 8).forEach((e, i) => {
      const foes = e.foes.map((f) => endOf(ch, f));
      const want = shapes[i];
      const sturdy = foes.some((f) => f.archetype === 'bruiser');
      const timed = foes.some((f) => f.family === 'tin-things' || f.family === 'dawdles');
      const slips = foes.some((f) => f.archetype === 'slippery');
      if (want === 'swarm') expect(foes.length, e.id).toBeGreaterThanOrEqual(3);
      if (want === 'duel') expect([foes.length, sturdy], e.id).toEqual([2, true]);
      if (want === 'clock') expect(timed, e.id).toBe(true);
      if (want === 'chase') expect(slips, e.id).toBe(true);
    });
  });

  it('use only core moves and this chapter\'s Snarl moves', () => {
    const known = new Set([...coreMoves, ...ch.moves].map((m) => m.id));
    const used = [...ch.looseEnds.flatMap((l) => l.ai), ...ch.snarls.flatMap((s) => s.phases.flatMap((p) => p.ai))].map((o) => o.use);
    for (const s of ch.snarls) for (const p of s.phases) used.push(p.knots.effectId);
    expect(used.filter((m) => !known.has(m))).toEqual([]);
    expect(ch.moves.filter((m) => !used.includes(m.id))).toEqual([]);
  });

  it('explain every rule of a new Loose End, and end each list with a rule that always holds', () => {
    for (const l of ch.looseEnds) {
      expect(ch.extras.cards[l.id], l.id).toHaveLength(l.ai.length);
      expect(l.ai.at(-1)!.when, l.id).toEqual({ k: 'always' });
      for (const words of [ch.extras.looks, ch.extras.settleLines, ch.extras.codexLines]) expect(words[l.id], l.id).toBeTruthy();
    }
  });
});

describe('the three Snarls', () => {
  const owners = (ch: ChapterInput) => ch.snarls[0]!.phases.map((p) => p.knots.knots!.map((k) => (k.pile ? `${k.by}:${k.pile}` : k.by)));
  it('own their Knots exactly as the table in spec 4.5 says', () => {
    expect(owners(ch4)).toEqual([['a:keep', 'b:use'], ['a:use', 'a:use', 'b:keep', 'b:keep'], ['a:keep', 'b:use', 'either:misc']]);
    expect(owners(ch5)).toEqual([['a:east', 'b:west'], ['a:east', 'a:east', 'b:west', 'b:west'], ['a:east', 'b:west']]);
    expect(owners(ch6)).toEqual([['either', 'either'], ['a', 'b', 'either'], ['a', 'b']]);
  });
  it('can be untied by every Calling, and ask for the same round only at the end of the Cold Shoulder', () => {
    for (const ch of CHAPTERS) {
      ch.snarls[0]!.phases.forEach((p, i) => {
        expect(p.knots.knots!.every((k) => k.need === 'any')).toBe(true);
        expect(Boolean(p.knots.sameRound)).toBe(ch.id === 'ch5' && i === 2);
      });
    }
  });
  it('keep the clock of the table', () => {
    const clock = (ch: ChapterInput) => ch.snarls[0]!.phases.map((p) => [p.belowPct, p.knots.firstAt, p.knots.every, p.knots.rounds]);
    expect(clock(ch4)).toEqual([[100, 2, 4, 3], [66, undefined, 4, 3], [33, undefined, 3, 2]]);
    expect(clock(ch5)).toEqual([[100, 2, 3, 2], [66, undefined, 4, 3], [33, undefined, 3, 2]]);
    expect(clock(ch6)).toEqual([[100, 3, 4, 3], [66, undefined, 4, 3], [33, undefined, 3, 2]]);
  });
});

describe('the three pulls', () => {
  const all = CHAPTERS.map((ch) => ch.pulls[0]!);
  const asked = (p: PullDef, end: 0 | 1) => p.steps!.flatMap((s) => s.puzzles!.filter((z) => z.askedOf === end));
  it('ask each end one thing per step, with the clue at the other end', () => {
    for (const p of all) {
      expect(p.beats).toBe(p.steps!.length);
      for (const s of p.steps!) {
        expect(s.puzzles!.map((z) => z.askedOf).sort()).toEqual([0, 1]);
        for (const z of s.puzzles!) expect(z.clueTo, z.clue).not.toBe(z.askedOf);
      }
    }
  });
  it('have one right answer each and a line for every other', () => {
    for (const z of all.flatMap((p) => p.steps!.flatMap((s) => s.puzzles!))) {
      const ids = z.options.map((o) => o.id);
      expect(ids).toContain(z.right);
      expect(Object.keys(z.wrong).sort()).toEqual(ids.filter((id) => id !== z.right).sort());
    }
  });
  it('Same Rate wants the same from both valves; Out of Step uses every step once at each end, never the same twice', () => {
    expect(asked(all[1]!, 0).map((z) => z.right)).toEqual(['little', 'little', 'leave', 'lot']);
    expect(asked(all[1]!, 1).map((z) => z.right)).toEqual(['little', 'little', 'leave', 'lot']);
    const [inside, outside] = [asked(all[2]!, 0).map((z) => z.right), asked(all[2]!, 1).map((z) => z.right)];
    expect(inside).toEqual(['ease', 'heave', 'sidestep']);
    expect(outside).toEqual(['heave', 'sidestep', 'ease']);
  });
});

// ---- scenes ----------------------------------------------------------------------------------------------------------
type Flags = Record<Id, number>;
const holds = (cond: FlagCond[] | undefined, flags: Flags): boolean => (cond ?? []).every((c) => {
  const n = flags[c.flag] ?? 0;
  if (c.op === 'set') return n > 0;
  if (c.op === 'unset') return n === 0;
  if (c.op === 'eq') return n === c.n;
  return n >= (c.n ?? 0);
});

/** Walks a scene through every option and every band, with an option's flags set from there on. Returns the sections that can be reached. */
function walk(s: SceneDef, before: Flags): Set<Id> {
  const reached = new Set<Id>();
  let ends = 0;
  const go = (id: Id, depth: number, flags: Flags) => {
    if (depth > 12) throw new Error(`${s.id}: goes round and round at ${id}`);
    const at = s.sections.find((x) => x.id === id);
    if (!at) throw new Error(`${s.id}: no section ${id}`);
    reached.add(id);
    for (const [i, b] of at.beats.entries()) {
      if (!holds(b.if, flags)) continue;
      const next: { to?: Id | undefined; flags: Flags }[] = b.k === 'goto' ? [{ to: b.to, flags }]
        : b.k === 'check' ? [b.setback, b.mixed, b.clean, b.flourish].map((to) => ({ to, flags }))
          : b.k === 'choice' || b.k === 'crossroads'
            ? b.options.filter((o) => holds(o.if, flags)).map((o) => ({ to: o.to, flags: { ...flags, ...Object.fromEntries((o.set ?? []).map((x) => [x.flag, x.n ?? 1])) } }))
            : [];
      if (b.k === 'choice' || b.k === 'crossroads') {
        expect(b.options.filter((o) => !o.if && !o.needs).length, `${s.id}: ${b.id} is open to everybody`).toBeGreaterThanOrEqual(2);
      }
      if (next.length > 0) {
        expect(b.if ? i : at.beats.length - 1, `${s.id}.${id}: nothing after the beat that leaves`).toBe(i);
        next.forEach((n) => n.to && go(n.to, depth + 1, n.flags));
        return;
      }
    }
    ends++;
  };
  go('start', 0, before);
  expect(ends, s.id).toBeGreaterThan(0);
  return reached;
}

const NODE_CHECKS: Record<string, [string, number][]> = {
  ch4: [['wits', 1], ['brawn', 1], ['finesse', 2], ['finesse', 1], ['wits', 0], ['heart', 2], ['brawn', 2], ['heart', 1]],
  ch5: [['heart', 1], ['finesse', 2], ['heart', 0], ['wits', 1], ['brawn', 1], ['wits', 2], ['brawn', 2], ['finesse', 1]],
  ch6: [['heart', 1], ['wits', 0], ['brawn', 1], ['wits', 2], ['finesse', 2], ['brawn', 2], ['heart', 1], ['finesse', 1]],
};
const PLACES: Record<string, { a: Id; b: Id; good: Id; plain: Id }> = {
  ch4: { a: 'weathered-plank', b: 'tumbled-glass', good: 'tumbled-glass', plain: 'weathered-plank' },
  ch5: { a: 'tumbled-glass', b: 'spare-line', good: 'tumbled-glass', plain: 'spare-line' },
  ch6: { a: 'spare-line', b: 'weathered-plank', good: 'spare-line', plain: 'weathered-plank' },
};

each('%s scenes', (id, ch) => {
  const nodes = ch.scenes.filter((s) => s.kind === 'node');

  it('can each be walked to the end through every option and band, whatever was decided before', () => {
    const states: Flags[] = [{}, ...[1, 2, 3].map((n) => ({
      arrived: 1, trust: n, logbook: n, spoon: n, told: n, blanket: n, stayed: n, pace: n, 'heard-sorrel': n, 'fourth-song': 1,
      'short-glue': 1, 'short-string': 1, 'short-towels': 1, 'short-kindling': 1, 'short-oar': 1, 'short-jar': 1, 'see-also': Math.min(n, 2), 'half-recipe': Math.min(n, 2), 'half-story': Math.min(n, 2),
    }))];
    // Every state gets to an end; the states together see every section.
    for (const s of ch.scenes) {
      expect([...new Set(states.flatMap((flags) => [...walk(s, flags)]))].sort(), s.id).toEqual(s.sections.map((x) => x.id).sort());
    }
  });

  it('put the beats where spec 4.7 wants them', () => {
    for (const n of [1, 2, 3, 4]) {
      const s = sceneOf(ch, `${id}-b${n}`);
      const count = (k: Beat['k']) => kinds(s).filter((x) => x === k).length;
      const own = beatsOf(s).filter((b) => !(b.if ?? []).some((c) => c.flag.startsWith('barnaby-')));
      expect(own.length, s.id).toBeGreaterThanOrEqual(14);
      expect(count('banter'), s.id).toBe(1);
      expect(count('choice'), s.id).toBeLessThanOrEqual(1);
      expect(count('crossroads'), s.id).toBe(n === 2 || n === (id === 'ch6' ? 4 : 3) ? 1 : 0);
      expect(count('pull'), s.id).toBe(n === 4 ? 1 : 0);
      expect(beatsOf(s).some((b) => b.k === 'line' && b.who === 'fray' && /^\(.*\)$/.test(b.text)), `${s.id}: Fray`).toBe(true);
    }
    const fest = sceneOf(ch, `${id}-fest`);
    expect(kinds(fest).filter((k) => k !== 'line')).toEqual(['toast', 'name', 'pick']);
    expect(fest.sections).toHaveLength(1);
    expect(beatsOf(sceneOf(ch, `${id}-v3`)).filter((b) => !b.if).length).toBeGreaterThanOrEqual(4);
  });

  it('give both heroes something to say in every beat scene', () => {
    for (const s of ch.scenes.filter((x) => /-b[1-4]$/.test(x.id))) {
      // A banter exchange always has lines for both seats.
      expect(kinds(s), s.id).toContain('banter');
    }
    for (const x of ch.banter[0]!.exchanges) expect(new Set(x.lines.map(([seat]) => seat)).size).toBe(2);
    expect(ch.banter[0]!.exchanges.some((x) => !x.a && !x.b)).toBe(true);
  });

  it('give both heroes a part in every scene of eight beats or more: something to say, or something to do by name', () => {
    // The two halves of a pair errand are the exception: there a Tender is on an errand of their own.
    const alone = new Set(ch.quests.flatMap((q) => q.steps.flatMap((x) => (x.goal.k === 'both' ? [x.goal.act] : []))));
    const quiet = ch.scenes.filter((s) => {
      const beats = beatsOf(s).filter((b) => b.k !== 'goto' && b.k !== 'give' && !(b.if ?? []).some((c) => c.flag.startsWith('barnaby-')));
      if (alone.has(s.id) || beats.length < 8 || beats.some((b) => b.k === 'banter')) return false;
      // What only one result of a check says does not count: most evenings nobody sees it.
      const results = new Set(beats.flatMap((b) => (b.k === 'check' ? [b.setback, b.mixed, b.clean, b.flourish] : [])));
      const sure = s.sections.filter((x) => !results.has(x.id)).flatMap((x) => x.beats);
      const has = (seat: 'a' | 'b') => sure.some((b) => b.k === 'line' && (b.who === 'both' || b.who === `hero-${seat}` || b.text.includes(`{${seat}}`)));
      return !has('a') || !has('b');
    });
    expect(quiet.map((s) => s.id)).toEqual([]);
  });

  it('give the second Tender of a pair errand the half that is left', () => {
    const acts = ch.quests.flatMap((q) => q.steps.flatMap((x) => (x.goal.k === 'both' ? [x.goal.act] : [])));
    expect(acts).toHaveLength(1);
    for (const act of acts) {
      const s = sceneOf(ch, act);
      const [pickOne] = beatsOf(s).flatMap((b) => (b.k === 'choice' ? [b] : []));
      const halves = pickOne!.options.map((o) => o.to!);
      expect(halves).toHaveLength(2);
      expect([...walk(s, {})].filter((x) => halves.includes(x)).sort(), act).toEqual([...halves].sort());
      for (const o of pickOne!.options) {
        const then = walk(s, Object.fromEntries((o.set ?? []).map((x) => [x.flag, x.n ?? 1])));
        expect(halves.filter((h) => then.has(h)), `${act}, after ${o.id}`).toEqual(halves.filter((h) => h !== o.to));
      }
    }
  });

  it('split the node checks by Trait and difficulty, and fail forward', () => {
    expect(nodes.map((s) => s.id)).toEqual(ch.chapter.expeditions.flatMap((e, i) => (i === 0 ? e.pools.scene!.slice(0, 4) : i === 3 ? e.pools.scene!.slice(2) : [])));
    const checks = nodes.map((s) => beatsOf(s).filter((b) => b.k === 'check'));
    expect(checks.map((c) => c.length)).toEqual(Array(8).fill(1));
    expect(checks.map(([c]) => [c!.trait, c!.difficulty])).toEqual(NODE_CHECKS[id]);

    const { good, plain } = PLACES[id]!;
    for (const [i, s] of nodes.entries()) {
      const c = checks[i]![0]!;
      const last = s.sections.at(-1)!.id;
      const bundleAt = (to: Id) => {
        const beats = s.sections.find((x) => x.id === to)!.beats;
        expect(beats.at(-1), `${s.id}.${to}`).toEqual({ k: 'goto', to: last });
        const g = beats.find((b) => b.k === 'give')!;
        expect(g, `${s.id}.${to}`).toBeDefined();
        return g.k === 'give' ? g.bundle : {};
      };
      const amount = (to: Id) => Object.values(bundleAt(to).mats ?? {}).reduce((x, n) => x + n, 0);
      const flourish = c.flourish ?? 'no flourish';
      expect([c.setback, c.mixed, c.clean, flourish].map(amount), s.id).toEqual([1, 1, 2, 2]);
      expect(bundleAt(c.setback).mats, s.id).toEqual({ [plain]: 1 });
      expect(bundleAt(c.clean).mats, s.id).toEqual({ [good]: 2 });
      const extra = bundleAt(flourish);
      expect(Boolean(extra.loot?.length) !== Boolean(extra.codex?.length), `${s.id}: one extra on a flourish`).toBe(true);
      // A cost is a flag that brings Barnaby, or a line about something that stays on one of the heroes for a while.
      const mixed = s.sections.find((x) => x.id === c.mixed)!.beats;
      const flagged = Object.keys(bundleAt(c.mixed).flags ?? {}).some((f) => f.startsWith('short-'));
      expect(flagged || mixed.some((b) => b.k === 'line' && /\{[ab]\}/.test(b.text)), `${s.id}: mixed`).toBe(true);
      expect(Object.keys(bundleAt(c.mixed))).not.toContain('items');
    }
    const costs = ch.scenes.flatMap((s) => beatsOf(s).flatMap((b) => (b.k === 'check' ? s.sections.find((x) => x.id === b.mixed)!.beats : [])));
    // The same cost in the same words wears thin: at least four of the ten or eleven are something running out, and the rest vary.
    expect(costs.filter((b) => b.k === 'give' && Object.keys(b.bundle.flags ?? {}).some((f) => f.startsWith('short-'))).length).toBeGreaterThanOrEqual(4);
    expect(costs.filter((b) => b.k === 'line' && b.text.includes('until the next stop')).length).toBeLessThanOrEqual(2);
  });

  it('give an errand scene a choice or a check, never both, and a Tending scene 2 materials', () => {
    for (const s of ch.scenes.filter((x) => x.kind === 'errand')) {
      expect(kinds(s).filter((k) => k === 'choice' || k === 'check'), s.id).toHaveLength(1);
    }
    for (const t of ch.tending) {
      const gives = beatsOf(sceneOf(ch, t.sceneId)).filter((b) => b.k === 'give' && !b.if);
      const n = gives.reduce((sum, b) => sum + (b.k === 'give' ? Object.values(b.bundle.mats ?? {}).reduce((x, y) => x + y, 0) : 0), 0);
      expect(n, t.id).toBe(2);
    }
  });

  it('shape every Crossroads alike: two ways, a plain and a Trait option each', () => {
    const all = allBeats(ch).filter((b) => b.k === 'crossroads');
    expect(all.map((b) => b.id)).toEqual([`${id}-c1`, `${id}-c2`]);
    for (const b of all) {
      expect(ch.lines[`${b.id}-insync`], b.id).toBeTruthy();
      expect(ch.lines[`${b.id}-split`], b.id).toBeTruthy();
      if (b.id === 'ch6-c2') {
        expect(b.options.map((o) => [o.set, o.way, o.needs])).toEqual([1, 2, 3].map((n) => [[{ flag: 'pace', n }], undefined, undefined]));
        continue;
      }
      expect(b.options.map((o) => o.way)).toEqual(['a', 'b', 'a', 'b']);
      expect(b.options.slice(0, 2).every((o) => !o.needs)).toBe(true);
      expect(b.options.slice(2).map((o) => o.needs)).toEqual(b.options.slice(2).map((o) => ({ trait: o.id, atLeast: 2 })));
      for (const o of b.options) expect(o.set, `${b.id}.${o.id}`).toEqual([{ flag: b.options[0]!.set![0]!.flag, n: o.way === 'a' ? 1 : 2 }]);
    }
  });

  it('bring Barnaby once for each thing that ran short, at the three places that open a later run', () => {
    const meets = (sid: Id) => sceneOf(ch, sid).sections[0]!.beats.slice(0, 6);
    for (const sid of [`${id}-v3`, `${id}-b3`, `${id}-tend-1`]) {
      const six = meets(sid);
      expect(six.map((b) => b.k), sid).toEqual(['line', 'line', 'give', 'line', 'line', 'give']);
      expect(six.every((b) => b.if?.length === 2 && b.if[0]!.op === 'set' && b.if[1]!.op === 'unset'), sid).toBe(true);
    }
    expect(ch.scenes.filter((s) => beatsOf(s).some((b) => (b.if ?? []).some((c) => c.flag.startsWith('short-')))).map((s) => s.id).sort())
      .toEqual([`${id}-b3`, `${id}-tend-1`, `${id}-v3`]);
    const gift = meets(`${id}-v3`)[2]!;
    expect(gift.k === 'give' && gift.bundle.mats).toEqual({ [PLACES[id]!.a]: 2 });
  });

  it('are small enough to load in one breath', async () => {
    for (const s of ch.scenes) {
      // The Barnaby lines are the same twelve sentences in three places; the 3 KB are for a scene's own words.
      const own = { ...s, sections: s.sections.map((x) => ({ ...x, beats: x.beats.filter((b) => !(b.if ?? []).some((c) => c.flag.startsWith('barnaby-'))) })) };
      expect(JSON.stringify(own).length, s.id).toBeLessThanOrEqual(3 * 1024);
    }
    expect(await gzipped(JSON.stringify(packs.find((p) => p.id === id)))).toBeLessThanOrEqual(40_000);
  });
});

describe('moments the story counts on', () => {
  const said = (ch: ChapterInput, sid: Id, who: Id) => beatsOf(sceneOf(ch, sid)).filter((b) => b.k === 'line' && b.who === who);
  it('Marigold thaws a little at every opening', () => {
    for (const ch of CHAPTERS) expect(said(ch, `${ch.id}-b1`, 'marigold-bilge').length, ch.id).toBeGreaterThanOrEqual(2);
  });
  it('Sorrel tells it plainly, a little warmer to somebody who listened', () => {
    const lines = said(ch5, 'ch5-b3', 'sorrel-quay');
    expect(lines.filter((b) => !b.if)).toHaveLength(3);
    expect(lines.filter((b) => b.if).map((b) => b.if)).toEqual([is('heard-sorrel', 1), is('heard-sorrel', 1)]);
  });
  it('four lines come round again at the Becalm, word for word', () => {
    const lines = (sid: Id) => beatsOf(sceneOf(ch6, sid)).flatMap((b) => (b.k === 'line' ? [`${b.who}: ${b.text}`] : []));
    const first = new Set(lines('ch6-b1'));
    expect(lines('ch6-b2').filter((l) => first.has(l))).toHaveLength(4);
  });
  it('the logbook has seven pages, each given somewhere nobody can miss it', () => {
    const pages = CHAPTERS.flatMap((ch) => Object.keys(ch.lines).filter((k) => k.includes('-hh-')));
    expect(pages).toEqual(['ch4-hh-1', 'ch4-hh-2', 'ch4-hh-3', 'ch5-hh-4', 'ch5-hh-5', 'ch6-hh-6', 'ch6-hh-7']);
    const given = (s: SceneDef) => beatsOf(s).flatMap((b) => (b.k === 'give' ? (b.bundle.codex ?? []).map((c) => c.id) : []));
    const sure = CHAPTERS.flatMap((ch) => [`${ch.id}-b3`, `${ch.id}-b4`].flatMap((sid) => given(sceneOf(ch, sid))));
    expect(pages.filter((p) => !sure.includes(p))).toEqual([]);
    expect(ch5.scenes.filter((s) => s.kind === 'node' && given(s).length).map((s) => s.id)).toEqual(['ch5-n-blown-glass', 'ch5-n-the-queue']);
    expect(ch6.scenes.filter((s) => s.kind === 'node' && given(s).length).map((s) => s.id)).toEqual(['ch6-n-one-way-wheel', 'ch6-n-figurehead']);
  });
});

// ---- flags -------------------------------------------------------------------------------------------------------------
/** The complete list of spec 5.2, with every value, and one more in each chapter: which half of the pair errand is taken. */
const FLAGS: Record<string, Record<Id, number[]>> = {
  ch4: { arrived: [1], trust: [1, 2], logbook: [1, 2], spoon: [1, 2], 'see-also': [1, 2], 'short-glue': [1], 'short-string': [1], 'barnaby-glue': [1], 'barnaby-string': [1] },
  ch5: { arrived: [1], 'heard-sorrel': [1, 2], told: [1, 2], blanket: [1, 2, 3], 'half-recipe': [1, 2], 'short-towels': [1], 'short-kindling': [1], 'barnaby-towels': [1], 'barnaby-kindling': [1] },
  ch6: { arrived: [1], stayed: [1, 2], pace: [1, 2, 3], 'fourth-song': [1], 'half-story': [1, 2], 'short-oar': [1], 'short-jar': [1], 'barnaby-oar': [1], 'barnaby-jar': [1] },
};
each('%s flags', (id, ch) => {
  it('are the ones in the table, all written and all read', () => {
    const wrote: Record<Id, Set<number>> = {};
    const note = (flag: Id, n: number) => (wrote[flag] ??= new Set()).add(n);
    for (const b of allBeats(ch)) {
      if (b.k === 'give') for (const [f, n] of Object.entries(b.bundle.flags ?? {})) note(f, n);
      if (b.k === 'choice' || b.k === 'crossroads') for (const o of b.options) for (const s of o.set ?? []) note(s.flag, s.n ?? 1);
    }
    expect(Object.fromEntries(Object.entries(wrote).map(([f, ns]) => [f, [...ns].sort()]))).toEqual(FLAGS[id]);
    const conds = [
      ...allBeats(ch).map((b) => b.if), ...ch.quests.map((q) => q.requires), ...ch.camps.flatMap((c) => c.vignettes.map((v) => v.if)),
    ].flatMap((c) => c ?? []);
    expect([...new Set(conds.map((c) => c.flag))].sort()).toEqual(Object.keys(FLAGS[id]!).sort());
  });
});

// ---- quantities ----------------------------------------------------------------------------------------------------------
each('%s quantities', (id, ch) => {
  it('match spec 6.1', () => {
    const count = (k: SceneDef['kind']) => ch.scenes.filter((s) => s.kind === k).length;
    expect({
      ends: ch.looseEnds.length, snarls: ch.snarls.length, moves: ch.moves.length, pulls: ch.pulls.length, encounters: ch.encounters.length,
      beats: count('beat') + count('tieup'), trailheads: count('vignette'), festivals: count('festival'), nodes: count('node'),
      errands: ch.quests.length, tending: count('tending'), banter: ch.banter[0]!.exchanges.length, items: ch.items.length, twins: ch.twins.length,
      tables: ch.lootTables.length, prompts: ch.prompts.length, regroup: ch.chapter.regroup.lines.length,
      hints: ch.chapter.regroup.hints?.[`${id}-enc-snarl`]?.length, recap: ch.chapter.recap.length,
      vignettes: ch.camps[0]!.vignettes.filter((v) => !v.withGuest).length, lodgers: ch.camps[0]!.vignettes.filter((v) => v.withGuest).length,
      cast: ch.npcs.length, greetings: ch.traders[0]!.greetings?.length, stock: ch.traders[0]!.stock.length,
    }).toEqual({
      ends: 2, snarls: 1, moves: id === 'ch6' ? 2 : 3, pulls: 1, encounters: 12, beats: 4, trailheads: 1, festivals: 1, nodes: 8,
      errands: 5, tending: 3, banter: 8, items: 8, twins: 1, tables: 3, prompts: 3, regroup: 4, hints: 3, recap: 3,
      vignettes: id === 'ch6' ? 7 : 6, lodgers: 3, cast: id === 'ch4' ? 5 : 4, greetings: 4, stock: 3,
    });
    const errandScenes = count('errand');
    expect(errandScenes).toBeGreaterThanOrEqual(5);
    expect(errandScenes).toBeLessThanOrEqual(7);
    expect(ch.prompts.map((p) => p.depth).sort()).toEqual(['embers', 'sparks', 'sparks']);
  });

  it('every id starts with the chapter, is kebab-case, short and used once', () => {
    const ids = [ch.looseEnds, ch.moves, ch.snarls, ch.encounters, ch.scenes, ch.camps, ch.prompts, ch.lootTables, ch.items, ch.npcs, ch.banter,
      ch.twins, ch.conditions, ch.pulls, ch.traders, ch.pickLists].flatMap((list) => list.map((x) => x.id));
    expect(ids.filter((x) => !new RegExp(`^${id}-[a-z0-9]+(-[a-z0-9]+)*$`).test(x) || x.length > 40)).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('pays errands and hides the Twins from the loot', () => {
    for (const q of ch.quests) {
      expect(q.give?.xp, q.id).toBe(q.steps.some((s) => s.goal.k === 'both') ? 30 : q.steps.length > 1 ? 20 : 15);
      expect(q.giver === 'barnaby-crank' || q.giver === 'sorrel-quay' || ch.npcs.some((n) => n.id === q.giver), q.id).toBe(true);
      for (const s of q.steps) if (s.goal.k === 'run') expect(ch.scenes.some((x) => s.goal.k === 'run' && x.id === s.goal.defId), q.id).toBe(true);
    }
    const halves = ch.items.filter((i) => i.twin);
    expect(halves.map((i) => i.id)).toEqual(ch.twins[0]!.halves);
    expect(halves.every((i) => i.keep)).toBe(true);
    expect(ch.items.filter((i) => !i.twin).every((i) => i.traits.length === 2 && !i.keep)).toBe(true);
  });

  it('offers three lodgers, each with a line of its own by the fire', () => {
    const list = ch.pickLists[0]!;
    expect(list.id).toBe(`${id}-bunk`);
    expect(ch.camps[0]!.vignettes.flatMap((v) => v.withGuest ?? []).sort()).toEqual(list.options.map((o) => o.id).sort());
  });
});

// ---- words ------------------------------------------------------------------------------------------------------------------
const NEVER = new RegExp(`\\b(${[
  'kill\\w*', 'slay\\w*', 'destroy\\w*', 'defeat\\w*', 'die[sd]?', 'dying', 'dead', 'attack\\w*', 'weapon\\w*', 'damag\\w*', 'enem(y|ies)', 'boss\\w*', 'fight\\w*', 'fought',
  'streaks?', 'missed', 'failed', 'lapsed', 'forgot', 'overdue', 'waiting on you', 'should', 'must', 'hosts?', 'guests?', 'carr(y|ies|ied|ying)', 'sidekicks?', 'behind', 'catch(ing)? up',
  'he', 'she', 'him', 'her', 'his', 'hers', 'himself', 'herself', 'husband', 'wife', 'spouse', 'boyfriend', 'girlfriend', 'pearls?',
  'labell\\w+', 'catalogu\\w+', 'grey', 'colou?rs?(?<!colors?)', 'travell\\w+', 'harbour\\w*',
].join('|')})\\b`, 'i');
const RETIRED = /\b(Long Current|the Float|the Holt|holdfast|Duet|Winded|Kindled|Dazed|Exposed|satchel|rafting up|The Mumbles|Wrack)\b/;

each('%s words', (_id, ch) => {
  const texts = textsOf(ch);
  it('stay within their limits', () => {
    expect(texts.filter((t) => printedLength(t.text) > LIMITS[t.kind]).map((t) => `${t.at} (${printedLength(t.text)}): ${t.text}`)).toEqual([]);
  });
  it('are kind, plain and in our own spelling', () => {
    expect(texts.filter((t) => NEVER.test(t.text) || RETIRED.test(t.text)).map((t) => `${t.at}: ${t.text}`)).toEqual([]);
    expect(texts.filter((t) => /[^\x20-\x7e]|--|\.\.\.\.|\bTODO\b/.test(t.text)).map((t) => t.at)).toEqual([]);
  });
  it('name nobody with an apostrophe, and use only the placeholders their place allows', () => {
    expect(texts.filter((t) => t.kind === 'name' && t.text.includes('\'')).map((t) => t.at)).toEqual([]);
    const spotlights = new Set(allBeats(ch).flatMap((b) => (b.k === 'spotlight' ? [b.text] : [])));
    for (const t of texts) {
      const used = [...t.text.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]!);
      const allowed = spotlights.has(t.text) ? ['hero'] : t.at.includes('.feed') ? ['a', 'b', 'star'] : ['a', 'b'];
      expect(used.filter((u) => !allowed.includes(u)), t.at).toEqual([]);
    }
    for (const text of spotlights) expect(text).toContain('{hero}');
  });
});

// ---- the way there -----------------------------------------------------------------------------------------------------------
describe('the XP walk', () => {
  // The least one couple can meet: only the pins, four untanglings and one scene on each expedition, always one phone at a time.
  const XP: Partial<Record<NodeKind, number>> = { untangle: 10, knotty: 20, scene: 8, camp: 5, snarl: 60, tieup: 8 };
  it('reaches every Snarl at most two levels under it, from party level 13', () => {
    let level = 13;
    let into = 0;
    const gain = (xp: number) => {
      into += xp;
      for (; into >= xpToNext(level); level++) into -= xpToNext(level);
    };
    const met: number[] = [];
    for (const ch of CHAPTERS) {
      for (const plan of ch.chapter.expeditions) {
        gain(4 * XP.untangle! + XP.scene!);
        for (const pin of plan.pins) {
          if (pin.kind === 'snarl') met.push(level);
          gain(XP[pin.kind] ?? 0);
          if (pin.then) gain(XP[pin.then.kind] ?? 0);
        }
      }
    }
    met.forEach((l, i) => expect(l, CHAPTERS[i]!.id).toBeGreaterThanOrEqual(SNARL_LEVEL[CHAPTERS[i]!.id]! - 2));
    expect(level).toBeGreaterThanOrEqual(16);
  });
});

describe('ids.lock.json', () => {
  it('is on file', () => {
    expect(lock.v).toBe(1);
  });
});
