import { beforeAll, describe, expect, it, vi } from 'vitest';
import { SKELETONS, composeVoyageStory, fillBlank, pickLine } from './compose';
import { DESTINATIONS, destination } from './destinations';
import { FINN, MAPLE, SHAPES, aboard, context } from './fixtures';
import { setCatalog } from './goodsCatalog';
import { allLinks } from './goodsLinks';
import { NEIGHBOURS } from './neighbours';
import { PACK } from './pack/content';
import { SATCHEL_ITEMS } from './satchel';
import { rng } from './seeded';
import type { StoryContext, VoyageStory } from './types';

// thousands of stories per test, on a machine that may be busy
vi.setConfig({ testTimeout: 30_000 });

const compose = (over: Partial<StoryContext> = {}): VoyageStory => composeVoyageStory(context(over), PACK);
const seeds = (n: number): string[] => Array.from({ length: n }, (_, i) => `s-${i}`);
const lineText = (id: string): string => [...PACK.lines.home, ...PACK.lines.open].find((l) => l.id === id)?.t ?? '';
/** What the shared usage log would hold after these stories. */
function count(usage: Record<string, number>, story: VoyageStory): void {
  for (const id of new Set(story.lineIds)) usage[id] = (usage[id] ?? 0) + 1;
}

beforeAll(() => setCatalog(Object.fromEntries(allLinks().map((l) => [l.id, true]))));

describe('composeVoyageStory', () => {
  it('gives the same story for the same voyage, and another for another', () => {
    expect(compose()).toEqual(compose());
    const base = compose({ seed: 'zero' }).beats.join();
    expect(seeds(100).filter((seed) => compose({ seed }).beats.join() !== base).length).toBeGreaterThanOrEqual(95);
  });

  it('is well formed for every place, length and crew', () => {
    const skeletons = new Set<string>();
    for (const d of DESTINATIONS) {
      for (const length of d.lengths) {
        for (const [name, shape] of Object.entries(SHAPES)) {
          for (const seed of seeds(12)) {
            const s = compose({ seed, destinationId: d.id, length, ...shape });
            const where = `${d.id} ${length} ${name} ${seed}`;
            skeletons.add(s.skeletonId);
            const ok = (good: boolean, what: string): void => { if (!good) throw new Error(`${what} (${where})\n${JSON.stringify(s, null, 1)}`); };
            const bones = SKELETONS[length].find((k) => k.id === s.skeletonId)!;
            ok(s.beatKinds.join() === bones.slots.join() && s.beats.length === bones.slots.length, 'the beats follow the skeleton');
            ok(!/[{}]|undefined/.test(s.beats.join('')), 'no leftover token');
            ok(s.beats.every((b) => b.length <= 360), 'a beat is too long');
            ok(s.beats.join('\n').length <= 1100, 'the story is too long');
            ok(JSON.stringify(s).length < 2600, 'the document is too big');
            ok(new Set(s.lineIds).size === s.lineIds.length, 'a line id appears twice');
            ok(s.blanks.length === shape.crew.length + (shape.home ? 1 : 0), 'one blank each');
            ok(new Set(s.blanks.map((b) => b.stem)).size === s.blanks.length, 'two blanks share a stem');
            ok(s.blanks.every((b) => b.stem.split('____').length === 2 && /^Finish the line for \w+$/.test(b.prompt)), 'a blank is malformed');
            ok(d.discoveries.includes(s.discoveryId), 'found in the wrong place');
          }
        }
      }
    }
    expect([...skeletons].sort()).toEqual(Object.values(SKELETONS).flat().map((k) => k.id).sort());
  });

  it('finds all eight things in eight voyages, then revisits', () => {
    for (const d of DESTINATIONS) {
      const seen: string[] = [];
      for (let i = 0; i < 8; i++) {
        const s = compose({ seed: `v${i}`, destinationId: d.id, seen: [...seen, 'something-unknown'] });
        expect(s.isRevisit).toBe(false);
        expect(s.beats[s.beatKinds.indexOf('discovery')]!.length).toBeGreaterThan(40);
        seen.push(s.discoveryId);
      }
      expect([...seen].sort()).toEqual([...d.discoveries].sort());
      const again = compose({ seed: 'v9', destinationId: d.id, seen });
      expect(again.isRevisit).toBe(true);
      expect(again.keepsakeItemId).toBeUndefined();
      expect(again.lineIds.some((id) => id.startsWith('rev:'))).toBe(true);
    }
  });

  it('never puts the sun in the night or the stars in the day', () => {
    const lightOf = new Map([...PACK.lines.open, ...PACK.lines.travel, ...PACK.lines.aside, ...PACK.lines.home].map((l) => [l.id, l.light]));
    const fits = (light: string | undefined, hour: string): boolean => !light || (light === 'sun' ? hour !== 'night' : /dusk|night/.test(hour));
    const turned = { sun: 0, dark: 0 };
    for (const d of DESTINATIONS) {
      for (const timeOfDay of ['dawn', 'day', 'dusk', 'night'] as const) {
        for (const shape of [SHAPES['solo she'], SHAPES['two paddlers'], SHAPES['paddler and rider']]) {
          const seen: string[] = [];
          let waited = false;
          for (let i = 0; i < 16; i++) {
            const s = compose({ seed: `l${i}`, destinationId: d.id, length: d.lengths.at(-1)!, timeOfDay, seen, season: 'gathering', crew: shape!.crew });
            const where = `${d.id} ${timeOfDay} ${s.beats.join(' / ')}`;
            const found = PACK.discoveries.find((x) => x.id === s.discoveryId)!;
            const at = s.beatKinds.indexOf('discovery');
            // the sentence that lets time pass is there exactly when it is needed
            const turns = Object.values(PACK.lines.turn).flat().map((t) => t.replace('{crew}', '').replace(/\{they\}.*/, '').trim());
            const turn = turns.some((t) => s.beats[at]!.includes(t));
            expect(turn, where).toBe(!fits(found.light, timeOfDay));
            if (turn) turned[found.light!]++;
            // finds that suit the hour come first
            if (i < 8) {
              if (waited) expect(turn, where).toBe(true);
              waited = turn;
              seen.push(s.discoveryId);
            }
            // before the find it is the launch hour, after it whatever the find made of it, and no line disagrees
            const told = s.lineIds.filter((id) => lightOf.get(id));
            for (const id of told) {
              const light = lightOf.get(id)!;
              const before = !/^(aside|home):/.test(id);
              if (before) expect(fits(light, timeOfDay) && !(timeOfDay === 'dusk' && light === 'dark' && found.light === 'sun'), where).toBe(true);
              else expect(light === 'sun' ? found.light !== 'dark' && (timeOfDay !== 'night' || found.light === 'sun') : found.light !== 'sun', where).toBe(true);
            }
          }
          expect(new Set(seen).size, `${d.id} ${timeOfDay}`).toBe(8);
        }
      }
    }
    expect(turned.sun).toBeGreaterThan(0);
    expect(turned.dark).toBeGreaterThan(0);
  });

  it('revisits the least visited thing first', () => {
    const d = destination('tall-green');
    const usage: Record<string, number> = {};
    for (let i = 0; i < 16; i++) {
      const s = compose({ seed: `r${i}`, seen: d.discoveries, usage });
      count(usage, s);
      if (i === 7) expect(d.discoveries.map((id) => usage[`d:${id}`])).toEqual(d.discoveries.map(() => 1));
    }
    expect(d.discoveries.map((id) => usage[`d:${id}`])).toEqual(d.discoveries.map(() => 2));
  });

  it('repeats no opening until every eligible one has been used', () => {
    const usage: Record<string, number> = {};
    const eligible = PACK.lines.open.filter((l) => !l.when?.timeOfDay || l.when.timeOfDay === 'dusk')
      .filter((l) => !l.when?.tide || l.when.tide === 'high').filter((l) => !l.when?.season || l.when.season === 'gathering');
    expect(eligible.length).toBe(9);
    const openings: string[] = [];
    for (let i = 0; openings.length < 9 && i < 200; i++) {
      const s = compose({ seed: `o${i}`, length: 'long', timeOfDay: 'dusk', tide: 'high', season: 'gathering', usage });
      count(usage, s);
      const id = s.lineIds.find((x) => x.startsWith('open:'));
      if (id) openings.push(id);
    }
    expect([...openings].sort()).toEqual(eligible.map((l) => l.id).sort());
  });

  it('uses every line of the pack sooner or later', () => {
    const usage: Record<string, number> = {};
    const r = rng('coverage');
    for (let i = 0; i < 1500; i++) {
      const d = r.pick(DESTINATIONS);
      const shape = r.pick(Object.values(SHAPES));
      const crew = shape.crew.map((c) => (r.next() < 0.3 ? { ...c, packed: r.pick(SATCHEL_ITEMS).id } : c));
      count(usage, compose({
        seed: `c${i}`, destinationId: d.id, length: r.pick(d.lengths), crew, home: shape.home, usage,
        timeOfDay: r.pick(['dawn', 'day', 'dusk', 'night'] as const), tide: r.pick(['low-low', 'low', 'mid', 'high'] as const),
        season: r.pick(['stormlight', 'welling', 'longlight', 'gathering'] as const), seen: r.next() < 0.3 ? d.discoveries : [],
      }));
    }
    const all = [
      ...[...PACK.lines.open, ...PACK.lines.travel, ...PACK.lines.aside, ...PACK.lines.home, ...PACK.lines.rev, ...PACK.lines.blank].map((l) => l.id),
      ...NEIGHBOURS.flatMap((n) => n.lines.encounter.map((_, i) => `nbline:${n.id}-${i + 1}`)), ...PACK.discoveries.map((d) => `d:${d.id}`),
      ...SATCHEL_ITEMS.map((s) => `item:${s.id}`),
    ];
    expect(all.filter((id) => !usage[id])).toEqual([]);
  });
});

describe('what was packed', () => {
  it('is always mentioned on the way home', () => {
    for (const item of SATCHEL_ITEMS) {
      for (const seed of seeds(10)) {
        const s = compose({ seed, crew: [aboard(MAPLE, 'paddling', item.id)] });
        expect(s.lineIds, item.id).toContain(`item:${item.id}`);
        const tail = item.homeLine.split('}').pop()!.trim().slice(-14);
        expect(s.beats.at(-1), item.id).toContain(tail);
      }
    }
  });

  it('mentions both things when two were packed and there is an aside', () => {
    const crew = [aboard(MAPLE, 'paddling', 'good-stick'), aboard(FINN, 'paddling', 'moss-pad')];
    const s = seeds(40).map((seed) => compose({ seed, crew })).find((x) => x.beatKinds.includes('aside'))!;
    expect(s.lineIds).toEqual(expect.arrayContaining(['item:good-stick', 'item:moss-pad']));
  });

  it('brings a neighbour when there is a snack', () => {
    for (const d of DESTINATIONS) {
      for (const length of d.lengths) {
        const s = compose({ destinationId: d.id, length, crew: [aboard(MAPLE, 'paddling', 'shared-snack')] });
        expect(s.beatKinds).toContain('neighbour');
        expect(s.flags.neighbourGift).toBe(true);
        const n = NEIGHBOURS.find((x) => x.id === s.neighbourId)!;
        expect(s.beats[s.beatKinds.indexOf('neighbour')]).toContain(n.lines.gift[0]);
      }
    }
    expect(compose().flags).toEqual({});
  });

  it('steers what turns up', () => {
    const kindOf = (id: string): string => PACK.discoveries.find((d) => d.id === id)!.kind;
    const share = (packed: string | undefined, hit: (s: VoyageStory) => boolean, over: Partial<StoryContext> = {}): number =>
      seeds(300).filter((seed) => hit(compose({ seed, crew: [aboard(MAPLE, 'paddling', packed)], ...over }))).length / 300;
    const kinds = { 'spare-pebble': 'object', 'bulb-lantern': 'place', 'reed-whistle': 'sound', 'moss-pad': 'creature', 'weather-feather': 'weather' };
    for (const [item, kind] of Object.entries(kinds)) {
      const hit = (s: VoyageStory): boolean => kindOf(s.discoveryId) === kind;
      expect(share(item, hit), item).toBeGreaterThan(share(undefined, hit) * 1.35);
    }
    const rare = (s: VoyageStory): boolean => /rare|treasure/.test(PACK.discoveries.find((d) => d.id === s.discoveryId)!.rarity);
    expect(share('lucky-limpet', rare)).toBeGreaterThan(share(undefined, rare) * 1.3);
    expect(share('net-pouch', (s) => s.sideFinds.length === 2)).toBe(1);
    const playful = (s: VoyageStory): boolean => s.lineIds.some((id) => PACK.lines.travel.some((l) => l.id === id && l.mood === 'play'));
    expect(share('good-stick', playful, { length: 'long' })).toBeGreaterThan(share(undefined, playful, { length: 'long' }) * 1.4);
  });

  it('turns the blanks toward each other with the folded note', () => {
    const about = new Set(PACK.lines.blank.filter((b) => b.pool === 'about').map((b) => b.id));
    const s = compose({ crew: [aboard(MAPLE, 'paddling', 'folded-note'), aboard(FINN)] });
    expect(s.blanks.every((b) => about.has(b.id))).toBe(true);
    expect(s.blanks[0]!.stem).toContain('Finn');
    const alone = compose({ crew: [aboard(MAPLE, 'paddling', 'folded-note')] });
    expect(alone.blanks.map((b) => about.has(b.id))).toEqual([false]);
  });
});

describe('who was there', () => {
  it('gives a rider a rider homecoming, and the diving to the paddler', () => {
    const riders = new Set(PACK.lines.home.filter((l) => l.needs === 'rider').map((l) => l.id));
    const dives = PACK.lines.travel.filter((l) => l.dive).map((l) => l.id);
    for (const seed of seeds(60)) {
      const s = compose({ seed, length: 'long', ...SHAPES['paddler and rider'] });
      expect(s.lineIds.some((id) => riders.has(id))).toBe(true);
      if (s.lineIds.some((id) => dives.includes(id))) expect(s.beats[s.beatKinds.indexOf('travel')]).toMatch(/Maple (went|dived|slipped|found|followed)/);
    }
  });

  it('works for a couple of one so far', () => {
    for (const seed of seeds(20)) {
      const s = compose({ seed, crew: [aboard(MAPLE)] });
      expect(s.blanks).toHaveLength(1);
      expect(s.lineIds.some((id) => PACK.lines.home.some((l) => l.id === id && l.needs === 'home'))).toBe(false);
      expect(s.beats.join(' ')).not.toContain('Finn');
    }
  });

  it('gives the otter at home a line of its own', () => {
    const s = compose(SHAPES['solo, one at home']);
    expect(s.blanks.map((b) => b.memberId)).toEqual(['m_a', 'm_b']);
    expect(PACK.lines.blank.find((b) => b.id === s.blanks[1]!.id)!.pool).toBe('home');
    const mentions = seeds(60).filter((seed) => compose({ seed, ...SHAPES['solo, one at home'] }).lineIds.some((id) => /\{home/.test(lineText(id))));
    expect(mentions.length).toBeGreaterThan(10);
  });

  it('only meets neighbours who are about', () => {
    for (const d of DESTINATIONS) {
      const met = new Set(seeds(80).flatMap((seed) => compose({ seed, destinationId: d.id, length: d.lengths[1] ?? 'drift', season: 'longlight', tide: 'mid', crew: [aboard(MAPLE, 'paddling', 'shared-snack')] }).neighbourId ?? []));
      expect(met.has('travelers') || met.has('fizz')).toBe(false);
      expect(met.size, d.id).toBeGreaterThanOrEqual(2);
      expect([...met].every((id) => d.neighbours.includes(id))).toBe(true);
    }
  });

  it('tells Old Sunny\'s story in order', () => {
    const usage: Record<string, number> = {};
    const heard: string[] = [];
    for (let i = 0; heard.length < 5 && i < 200; i++) {
      const s = compose({ seed: `y${i}`, usage, crew: [aboard(MAPLE, 'paddling', 'shared-snack')] });
      count(usage, s);
      const line = s.lineIds.find((id) => id.startsWith('nbline:old-sunny'));
      if (line) heard.push(line);
    }
    expect(heard).toEqual([1, 2, 3, 4, 5].map((n) => `nbline:old-sunny-${n}`));
  });
});

describe('things brought home', () => {
  it('never brings home something already owned, the keepsake twice, or more than three', () => {
    for (const d of DESTINATIONS) {
      const owned = d.sideFinds.slice(0, 1);
      for (const seed of seeds(30)) {
        const s = compose({ seed, destinationId: d.id, length: 'long', owned, crew: [aboard(MAPLE, 'paddling', 'net-pouch')] });
        expect(s.sideFinds.length).toBeLessThanOrEqual(3);
        expect(s.sideFinds.some((id) => owned.includes(id) || id === s.keepsakeItemId)).toBe(false);
        expect(new Set(s.sideFinds).size).toBe(s.sideFinds.length);
      }
    }
    const everything = allLinks().map((l) => l.id);
    const s = compose({ owned: everything });
    expect(s.sideFinds).toEqual([]);
    expect(s.keepsakeItemId).toBeUndefined();
  });

  it('gives the right number for the length', () => {
    const n = (length: StoryContext['length']): number[] => seeds(200).map((seed) => compose({ seed, length }).sideFinds.length);
    expect(new Set(n('drift'))).toEqual(new Set([1]));
    expect(new Set(n('long'))).toEqual(new Set([2]));
    const paddle = n('paddle').filter((x) => x === 1).length;
    expect(paddle).toBeGreaterThan(70);
    expect(paddle).toBeLessThan(130);
  });

  it('drops links the goods catalog does not have', () => {
    setCatalog({ nothing: true });
    const s = compose({ length: 'long' });
    expect(s.sideFinds).toEqual([]);
    setCatalog(Object.fromEntries(allLinks().map((l) => [l.id, true])));
  });
});

describe('odd input', () => {
  it('copes', () => {
    expect(compose({ destinationId: 'nowhere' }).beats.length).toBeGreaterThanOrEqual(3);
    expect(compose({ destinationId: 'clam-shallows', length: 'long' }).skeletonId).toMatch(/^paddle/);
    expect(compose({ crew: [aboard(MAPLE, 'paddling', 'unknown-thing')] }).lineIds.some((id) => id.startsWith('item:'))).toBe(false);
    expect(compose({ usage: { 'sk:drift-1': Number.NaN, 'open:day-plain': -4 } }).beats.length).toBeGreaterThanOrEqual(3);
    expect(() => compose({ crew: [] })).toThrow(/at least one otter/);
    const hollow = { ...PACK, lines: { ...PACK.lines, open: [], travel: [], home: [] } };
    expect(composeVoyageStory(context(), hollow).beats).toContain(PACK.lines.fallback.home);
  });
});

describe('pickLine and fillBlank', () => {
  it('prefers the least used, then the lines about this moment', () => {
    const lines = [{ id: 'a' }, { id: 'b', when: { timeOfDay: 'day' as const } }, { id: 'c' }];
    expect(pickLine(lines, { a: 1, b: 1 }, rng('x')).id).toBe('c');
    const hits = seeds(1000).filter((s) => pickLine(lines, {}, rng(s)).id === 'b').length;
    expect(hits).toBeGreaterThan(530);
    expect(hits).toBeLessThan(670);
  });

  it('puts one short line into the gap', () => {
    expect(fillBlank('It was ____.', '  very\n wet  ')).toBe('It was very wet.');
    expect(fillBlank('It was ____.', 'wet.')).toBe('It was wet.');
    expect(fillBlank('It was ____.', '   ')).toBe('It was ____.');
    expect(fillBlank('It was ____.', 'x'.repeat(90))).toBe(`It was ${'x'.repeat(60)}.`);
    expect(fillBlank('It said "____".', '$& hi')).toBe('It said "$& hi".');
  });

  it('ends the sentence once, however the answer ends', () => {
    expect(fillBlank('It was ____.', 'wow!')).toBe('It was wow!');
    expect(fillBlank('It was ____.', 'why?')).toBe('It was why?');
    expect(fillBlank('It was ____.', 'so...')).toBe('It was so...');
    expect(fillBlank('It was ____.', 'so\u2026')).toBe('It was so\u2026');
    expect(fillBlank('It was ____.', '"ready?"')).toBe('It was "ready?"');
    expect(fillBlank('It was ____.', 'cold, ')).toBe('It was cold.');
    expect(fillBlank('It was ____.', 'cold (very)')).toBe('It was cold (very).');
    expect(fillBlank('It is called "____".', 'Oh kelp.')).toBe('It is called "Oh kelp".');
    expect(fillBlank('It is called "____".', '"Oh kelp"')).toBe('It is called "Oh kelp".');
    expect(fillBlank('It said "____".', 'hush!')).toBe('It said "hush!".');
    expect(fillBlank('It was ____.', '.')).toBe('It was .');
  });

  it('never cuts a joined emoji or an accent in half', () => {
    const family = '\u{1F469}\u200D\u{1F469}\u200D\u{1F467}';
    expect(fillBlank('It was ____.', 'x'.repeat(58) + family)).toBe(`It was ${'x'.repeat(58)}.`);
    expect(fillBlank('It was ____.', 'x'.repeat(55) + family)).toBe(`It was ${'x'.repeat(55)}${family}.`);
    expect(fillBlank('It was ____.', 'x'.repeat(59) + 'e\u0301')).toBe(`It was ${'x'.repeat(59)}.`);
    expect(Array.from(fillBlank('____', 'e' + '\u0301'.repeat(80)))).toHaveLength(60);
  });
});
