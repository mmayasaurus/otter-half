/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import lock from './art-ids.lock.json';
import {
  describeBackdrop, describeCamp, describeFray, describeLooseEnd, describeMooring, describeNpc, describeRopewalk, describeSnarl, describeSnarlCenter, describeWorldMap,
} from './describe';
import {
  MAIN_LINES, REGION_IDS, SAG_SLACK, SAG_SNUG, WORLD_LAYOUT, blobPath, formatPath, isRegion, knotStage, lerpPath, lineCurve, parsePath, pointOnCubic, scatter, starSlot,
} from './geom';
import { FAMILY_ART } from './families';
import {
  CAST_IDS, CENTER_OF, FAMILY_IDS, FOLK_IDS, SNARL_IDS, STATION_IDS, WEATHER_IDS, WORLD_ART_IDS, WORLD_ART_PLANNED, hasWorldArt, resolveFamily, resolveNpc, resolveRegion,
  resolveSnarl, resolveVariant, resolveWeather,
} from './ids';
import { AMBER, FAMILY_COLORS, INK, PAPER, REGION_PALETTES, islandFill, luma, mix, regionPalette, stageColor } from './palette';
import { BATTLE_CLEAR, motifSpots } from './RegionBackdrop';
import { HORIZONS, LANDMARKS, MOTIFS, REGION_ART } from './regions';
import { TOP_KNOT } from './rig';
import { snarlLayout } from './SnarlFigure';
import { halfPath, sagOf } from './MooringKnot';
import type { FrayMood, LooseEndMood, NpcExpression } from './types';

const nums = (d: string): number[] => parsePath(d).nums;

describe('colours', () => {
  it('mixes and weighs with integers only', () => {
    expect(mix('#000000', '#FFFFFF', 50)).toBe('#7F7F7F');
    expect(mix('#D9B77E', INK, 22)).toBe('#B1996F');
    expect(mix(INK, PAPER, 0)).toBe(INK);
    expect(mix(INK, PAPER, 100)).toBe(PAPER);
    expect(luma('#FFFFFF')).toBe(255);
    expect(luma('#000000')).toBe(0);
    expect(luma('#26323B')).toBe(47);
  });

  it('has the ten region palettes exactly as specified', () => {
    const rows = Object.entries(REGION_PALETTES).map(([id, p]) => `${id} ${p.a} ${p.b} ${p.c} ${p.motif}`);
    expect(rows).toEqual([
      'pebble-harbor #E9D6AE #3E9C98 #B5533C pebbles', 'greenhush #2F6B4F #1F3F66 #E8C860 fronds', 'the-mutterings #4C5870 #B9A6D9 #F0E27A reeds',
      'tin-whistle-cliffs #8CC6E8 #F4F1E8 #D2463C bunting', 'ledger-shoals #C9A77C #2D3F73 #EE7F6B shelves', 'emberglass-springs #2E2A2B #45C2B8 #E8763A steam',
      'the-becalm #F3C6C4 #FAF7F2 #A9B4BD ripples', 'winterline #1D2C54 #A8E3CF #F29AC2 floes', 'belowdecks #15131C #C2377F #4FD8E6 lamps',
      'the-first-mooring #0F4A50 #EFE8D8 #D98A1F roots',
    ]);
    for (const p of Object.values(REGION_PALETTES)) expect(p.amber).toBe(AMBER);
    expect(new Set(Object.values(REGION_PALETTES).map((p) => p.motif)).size).toBe(10);
  });

  it('fills an island with the lightest of its three colours', () => {
    expect(islandFill('pebble-harbor')).toBe('#E9D6AE');
    expect(islandFill('greenhush')).toBe('#E8C860');
    expect(islandFill('the-first-mooring')).toBe('#EFE8D8');
    expect(regionPalette('nowhere')).toEqual(REGION_PALETTES['pebble-harbor']);
  });

  it('keeps the stage band clearly apart from every field', () => {
    for (const { a } of Object.values(REGION_PALETTES)) {
      expect(stageColor(a)).toBe(luma(a) < 110 ? mix(a, PAPER, 35) : mix(a, INK, 12));
      expect(Math.abs(luma(stageColor(a)) - luma(a))).toBeGreaterThanOrEqual(14);
    }
  });

  it('darkens every family tier by tier, never close to ink', () => {
    for (const f of FAMILY_IDS) {
      const l = FAMILY_COLORS[f].bodies.map(luma);
      for (let i = 1; i < 4; i++) expect(l[i]!, f).toBeLessThan(l[i - 1]!);
      for (const v of l) expect(Math.abs(v - luma(INK)), f).toBeGreaterThanOrEqual(24);
    }
  });
});

describe('paths and places', () => {
  it('reads the knot stage off the Tangle left', () => {
    expect([-5, 0, 0.5, 1, 33, 34, 66, 67, 100, 400, Number.NaN].map(knotStage)).toEqual([0, 0, 1, 1, 1, 2, 2, 3, 3, 3, 3]);
  });

  it('parses, prints and blends paths', () => {
    const d = 'M2 10 C4 4 12 4 11 8 C10 10 7 9 8 7';
    expect(formatPath(parsePath(d))).toBe(d);
    expect(nums('M-1.500-2L.5 3')).toEqual([-1.5, -2, 0.5, 3]);
    expect(lerpPath(TOP_KNOT[0], TOP_KNOT[3], 0)).toBe(TOP_KNOT[0]);
    expect(lerpPath(TOP_KNOT[0], TOP_KNOT[3], 1)).toBe(TOP_KNOT[3]);
    expect(lerpPath('M0 0 L10 10', 'M10 0 L20 30', 0.5)).toBe('M5 0 L15 20');
    expect(() => lerpPath('M0 0 L1 1', 'M0 0 C1 1 1 1 1 1', 0.5)).toThrow();
    expect(new Set(TOP_KNOT.map((k) => parsePath(k).cmds.join())).size).toBe(1);
    expect(pointOnCubic('M0 0 C0 0 10 10 10 10', 1)).toEqual([10, 10]);
  });

  it('scatters the same way every time, spaced out and clear of the middle', () => {
    const o = { key: 't', count: 20, area: { x: 0, y: 0, w: 300, h: 200 }, avoid: [{ x: 50, y: 50, w: 100, h: 60 }] };
    const spots = scatter(o);
    expect(spots).toEqual(scatter(o));
    expect(spots).not.toEqual(scatter({ ...o, key: 'u' }));
    expect(spots).toHaveLength(20);
    spots.forEach((p, i) => {
      expect(p.x > 50 && p.x < 150 && p.y > 50 && p.y < 110).toBe(false);
      for (const q of spots.slice(i + 1)) expect((p.x - q.x) ** 2 + (p.y - q.y) ** 2).toBeGreaterThanOrEqual(18 * 18);
    });
  });

  it('gives every region its motifs, and keeps the battle stage clear', () => {
    for (const r of REGION_IDS) {
      expect(motifSpots(r, 'map')).toHaveLength(28);
      expect(motifSpots(r, 'scene')).toHaveLength(14);
      const battle = motifSpots(r, 'battle');
      expect(battle).toHaveLength(10);
      const { x, y, w, h } = BATTLE_CLEAR;
      for (const p of battle) expect(p.x > x && p.x < x + w && p.y > y && p.y < y + h).toBe(false);
      expect(MOTIFS[regionPalette(r).motif as keyof typeof MOTIFS]).toBeDefined();
      expect(HORIZONS[REGION_ART[r].horizon](140).length).toBeGreaterThan(1);
    }
    expect(Object.keys(LANDMARKS)).toEqual(REGION_IDS.slice(0, 4));
  });

  it('lays ten islands out with room for each', () => {
    expect(Object.keys(WORLD_LAYOUT)).toHaveLength(10);
    REGION_IDS.forEach((a, i) => {
      const p = WORLD_LAYOUT[a];
      expect(p.y - p.r).toBeGreaterThanOrEqual(110);
      expect(p.y + p.r).toBeLessThanOrEqual(460);
      for (const b of REGION_IDS.slice(i + 1)) {
        const q = WORLD_LAYOUT[b];
        expect(Math.hypot(p.x - q.x, p.y - q.y), `${a} to ${b}`).toBeGreaterThanOrEqual(78);
      }
    });
    expect(isRegion('toString')).toBe(false);
  });

  it('draws the same island twice, and different islands differently', () => {
    expect(blobPath('greenhush', 100, 100, 22)).toBe(blobPath('greenhush', 100, 100, 22));
    expect(blobPath('greenhush', 100, 100, 22)).not.toBe(blobPath('winterline', 100, 100, 22));
  });

  it('chains nine lines from edge to edge, slack ones hanging lower', () => {
    expect(MAIN_LINES).toHaveLength(9);
    MAIN_LINES.forEach((l, i) => {
      expect([l.index, l.from, l.to]).toEqual([i, REGION_IDS[i], REGION_IDS[i + 1]]);
      const [from, to] = [WORLD_LAYOUT[l.from], WORLD_LAYOUT[l.to]];
      const slack = nums(lineCurve(from, to, SAG_SLACK));
      const snug = nums(lineCurve(from, to, SAG_SNUG));
      expect(Math.hypot(slack[0]! - from.x, slack[1]! - from.y)).toBeCloseTo(from.r, 0);
      expect(Math.hypot(slack[4]! - to.x, slack[5]! - to.y)).toBeCloseTo(to.r, 0);
      expect(slack[3]! - snug[3]!).toBeCloseTo(9, 0);
    });
  });

  it('has ten star slots in the sky, going round for more', () => {
    const slots = Array.from({ length: 10 }, (_, i) => starSlot(i));
    expect(new Set(slots.map((s) => `${s.x},${s.y}`)).size).toBe(10);
    for (const s of slots) expect(s.x >= 8 && s.x <= 352 && s.y >= 8 && s.y <= 96).toBe(true);
    expect(starSlot(10)).toEqual(starSlot(0));
    expect(starSlot(-1)).toEqual(starSlot(9));
    expect(starSlot(Number.NaN)).toEqual(starSlot(0));
  });

  it('packs a Snarl the same way on both phones', () => {
    const a = snarlLayout('rumor');
    expect(a).toHaveLength(12);
    expect(new Set(a.map((p) => p.rank)).size).toBe(12);
    expect(a).not.toEqual(snarlLayout('overgrowth'));
  });

  it('pulls the mooring from 22 units of slack to 2', () => {
    expect([0, 50, 100, -10, 300, Number.NaN].map(sagOf)).toEqual([22, 12, 2, 22, 2, 22]);
    expect(Math.max(...nums(halfPath(0, 56, 55)).filter((_, i) => i % 2))).toBe(78);
    expect(Math.max(...nums(halfPath(100, 72, 56)).filter((_, i) => i % 2))).toBe(58);
  });
});

describe('art ids', () => {
  it('ships 108 drawings, sorted, unique and kebab-case', () => {
    expect(WORLD_ART_IDS).toHaveLength(108);
    expect(new Set([...WORLD_ART_IDS, ...WORLD_ART_PLANNED]).size).toBe(108 + WORLD_ART_PLANNED.length);
    expect([...WORLD_ART_IDS].sort()).toEqual([...WORLD_ART_IDS]);
    for (const id of [...WORLD_ART_IDS, ...WORLD_ART_PLANNED]) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('never drops or renames a shipped id', () => {
    // Append new ids to the lock file; an id that is in it stays forever.
    for (const id of lock) expect(hasWorldArt(id), id).toBe(true);
    expect([...lock].sort()).toEqual([...WORLD_ART_IDS]);
  });

  it('has a drawing for every Snarl, centre, named person and species, and nothing left on the planned list', () => {
    expect(WORLD_ART_PLANNED).toEqual([]);
    expect(Object.keys(CENTER_OF).sort()).toEqual([...SNARL_IDS].sort());
    for (const id of ['misfile', 'cold-shoulder', 'rut', 'long-quiet', 'unsaid']) expect([hasWorldArt(`snarl-${id}`), resolveSnarl(`snarl-${id}`)], id).toEqual([true, id]);
    for (const id of ['hale-oarlock', 'hartley-splice']) expect(resolveNpc(`npc-${id}`)).toEqual({ kind: 'cast', id });
    for (const species of ['newt', 'seal', 'angler', 'turtle']) expect(resolveNpc(`folk-${species}-4`)).toEqual({ kind: 'folk', species, n: 4 });
    expect(hasWorldArt('le-frays')).toBe(false);
  });

  it('resolves every documented form of an id, and falls back for the rest', () => {
    expect(['ravels', 'le-ravels', 'frays', 'le-frays'].map(resolveFamily)).toEqual(['ravels', 'ravels', 'ravels', 'ravels']);
    expect(resolveFamily('le-somethings')).toBeNull();
    const objects = ['sock', 'mitten'];
    expect(resolveVariant('left-behinds', objects, 'le-left-behinds-mitten', 'x')).toBe('mitten');
    expect(resolveVariant('left-behinds', objects, 'le-left-behinds-umbrella', 'x')).toBeNull();
    expect(resolveVariant('left-behinds', objects, undefined, 'lone-mitten')).toBe('mitten');
    expect(['rumor', 'snarl-rumor', 'center-true-words'].map(resolveSnarl)).toEqual(['rumor', 'rumor', 'rumor']);
    expect(['snarl-rut', 'center-two-mugs'].map(resolveSnarl)).toEqual(['rut', 'rut']);
    expect(['snarl-somebody', 'center-nothing', ''].map(resolveSnarl)).toEqual([null, null, null]);
    // Named in the packs without an `art` of their own shape: the definition says which object it is.
    const things = Object.keys(FAMILY_ART['left-behinds'].variants);
    expect(resolveVariant('left-behinds', things, 'le-left-behinds', 'ch4-le-loose-leaf')).toBe('leaf');
    expect(resolveVariant('left-behinds', things, 'le-left-behinds', 'ch8-le-unclaimed-trunk')).toBe('trunk');
    expect(resolveNpc('dabble')).toEqual({ kind: 'cast', id: 'dabble' });
    expect(resolveNpc('npc-dabble')).toEqual({ kind: 'cast', id: 'dabble' });
    expect(resolveNpc('folk-frog-3')).toEqual({ kind: 'folk', species: 'frog', n: 3 });
    expect(resolveNpc('npc-fray')).toEqual({ kind: 'fray' });
    for (const id of ['folk-frog-9', 'folk-heron-1', 'npc-somebody', 'nobody']) {
      expect(resolveNpc(id).kind, id).toBe('islander');
      expect(resolveNpc(id)).toEqual(resolveNpc(id));
    }
    expect([resolveRegion('region-winterline'), resolveRegion('winterline'), resolveRegion('atlantis')]).toEqual(['winterline', 'winterline', null]);
    expect([resolveWeather('weather-fog'), resolveWeather('fog'), resolveWeather('hail'), resolveWeather(undefined)]).toEqual(['fog', 'fog', null, null]);
  });
});

describe('descriptions', () => {
  it('match the twelve written examples', () => {
    expect(describeLooseEnd({ family: 'left-behinds', mood: 'wary', name: 'Odd Sock', marks: ['soaked'] })).toBe('Odd Sock, a Left-Behind, keeping a wary eye on you. Marks: Soaked.');
    expect(describeLooseEnd({ family: 'squalls', mood: 'winding-up' })).toBe('A Squall, winding up for something.');
    expect(describeLooseEnd({ family: 'clingers', mood: 'settled', name: 'Old Habit' })).toBe('Old Habit, a Clinger, settled and content.');
    expect(describeSnarl({ snarlId: 'harbor-knot', knots: [{ need: 'soaked', untied: false }, { need: 'lit', untied: true }, { need: 'any', untied: false }] }))
      .toBe('The Harbor Knot: a ball of mooring rope with a ferry funnel poking out, wound around a borrowed ladder. Knots: Soaked, tied. Lit, untied. Any mark, tied.');
    expect(describeSnarl({ snarlId: 'rumor', knots: [], staggered: true })).toBe('The Rumor is off balance and has gone slack.');
    expect(describeNpc({ npcId: 'marigold-bilge', expression: 'huffy' })).toBe('Marigold Bilge, a heron with a dented ladle, looking huffy.');
    expect(describeBackdrop({ regionId: 'greenhush', weather: 'drizzle' })).toBe('Greenhush: tall kelp in bottle green with gold light coming down. Drizzle.');
    expect(describeWorldMap({
      islands: REGION_IDS.map((regionId, i) => ({ regionId, state: i < 3 ? 'tied' : i === 3 ? 'current' : 'far', flag: i === 1 })),
      lines: MAIN_LINES.map((l) => ({ from: l.from, to: l.to, tied: l.index < 3 })), stars: [{ name: 'Biscuit', x: 0, y: 0 }, { name: 'Second Attempt', x: 0, y: 0 }],
    })).toBe('The Gentle Latitudes at night. 3 of 9 lines are lit. You are at Tin Whistle Cliffs. Tied: Pebble Harbor, Greenhush, The Mutterings. Greenhush has a flag up. Stars: Biscuit, Second Attempt.');
    expect(describeCamp({ regionId: 'the-mutterings', kettle: 'whistling', aName: 'Wren', bName: 'Mo', hasB: true, guests: ['dabble'] }))
      .toBe('Kettle stop at The Mutterings. Wren and Mo sit by the fire with their bedrolls tied together. The kettle is whistling. Dabble is visiting.');
    expect(describeCamp({ regionId: 'greenhush', kettle: 'warming', aName: 'Wren', bName: 'Mo', hasB: true, frayHolds: true }))
      .toBe('Kettle stop at Greenhush. Wren sits by the fire. Fray is keeping Mo\'s bedroll warm. The kettle is warming.');
    expect(describeRopewalk({ stations: { workbench: 2, bunkroom: 3, hearth: 2 }, guests: ['dabble', 'oona-tack'] }))
      .toBe('The Ropewalk. Workbench level 2, Galley level 1, Chart Table level 1, Glasshouse level 1, Bunkroom level 3, Hearth level 2. Staying over: Dabble, Oona Tack.');
    expect(describeFray('asleep')).toBe('Fray, a small rope-end, curled up asleep.');
  });

  it('list everything the art has to shorten', () => {
    const marks = ['soaked', 'warmed', 'snagged', 'dizzy', 'listening', 'lit'] as const;
    expect(describeLooseEnd({ family: 'ravels', mood: 'tangled', marks: [...marks] })).toContain('Soaked, Warmed, Snagged, Dizzy, Listening, Lit');
    expect(describeCamp({ regionId: 'greenhush', kettle: 'cold', hasB: true, guests: ['dabble', 'oona-tack', 'barnaby-crank', 'sorrel-quay', 'dabble'] }))
      .toContain('Dabble, Oona Tack, Barnaby Crank and Sorrel Quay are visiting.');
  });

  it('never use a banned word, in any combination', () => {
    const banned = /\b(streak|miss(ed|ing)?|fail(ed|ure)?|laps(e|ed)|forg[oe]t|forgotten|overdue|waiting on you|should|must|host|guests?|carry|sidekick|behind|catch up|kill|attack|defeat(ed)?|damage|hurt|away|alone)\b/i;
    const moods: LooseEndMood[] = ['tangled', 'wary', 'winding-up', 'settling', 'settled'];
    const faces: NpcExpression[] = ['plain', 'pleased', 'huffy', 'moved'];
    const frays: FrayMood[] = ['bouncy', 'holding', 'tangled', 'proud', 'asleep'];
    const people = [...CAST_IDS, 'fray', 'nobody', ...FOLK_IDS.flatMap((f) => [1, 2, 3, 4].map((n) => `folk-${f}-${n}`))];
    const all = [
      // "Left-Behind" is a family's name; the word itself stays out of everything else.
      ...[...FAMILY_IDS, 'nothing'].flatMap((family) => moods.map((mood) => describeLooseEnd({ family, mood }).replace('Left-Behind', ''))),
      ...[...SNARL_IDS, 'nothing'].flatMap((snarlId) => [
        ...[true, false].flatMap((staggered) => [true, false].map((settled) => describeSnarl({ snarlId, staggered, settled, knots: [{ need: 'any', untied: true }] }))), describeSnarlCenter(snarlId)]),
      ...people.flatMap((npcId) => faces.map((expression) => describeNpc({ npcId, expression }))),
      ...[...REGION_IDS, 'nowhere'].flatMap((regionId) => [
        ...[...WEATHER_IDS, 'none'].map((weather) => describeBackdrop({ regionId, weather })),
        ...['cold', 'warming', 'whistling'].flatMap((kettle) => [true, false].flatMap((hasB) => [true, false].flatMap((frayHolds) => (['a', 'b'] as const).map((frayHoldsSeat) =>
          describeCamp({ regionId, kettle, hasB, frayHolds, frayHoldsSeat, guests: people.slice(0, 2) }))))),
        ...[0, 20, 50, 80, 100].flatMap((a) => [true, false].map((lit) => describeMooring({ regionId, ends: { a, b: 100 - a }, lit }))),
      ]),
      ...frays.map(describeFray),
      describeRopewalk({ stations: Object.fromEntries(STATION_IDS.map((s) => [s, 9])), guests: people }),
      describeWorldMap({ islands: REGION_IDS.map((regionId) => ({ regionId, state: 'tied', flag: true })), lines: [], stars: [] }),
    ];
    for (const line of all) {
      expect(line).not.toMatch(banned);
      expect(line).toMatch(/^[A-Z].*\.$/);
      expect(line).not.toMatch(/undefined|NaN|\s{2}/);
    }
  });
});

describe('the source', () => {
  const dir = fileURLToPath(new URL('.', import.meta.url));
  const files = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'));
  it('has no dice, no clock and nothing but flat shapes', () => {
    for (const f of files) {
      const code = readFileSync(dir + f, 'utf8').replace(/\/\/.*$/gm, '');
      expect(code, f).not.toMatch(/Math\.random|Date\.now|new Date|<(filter|mask|image|foreignObject|linearGradient|radialGradient)\b/);
    }
  });
  it('animates nothing outside a live picture, short fades aside', () => {
    const css = readFileSync(`${dir}world.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '');
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /animation(-name)?: (?!none)/.test(m[2]!));
    expect(rules.length).toBeGreaterThan(30);
    for (const [, selector] of rules) for (const one of selector!.split(',')) expect(one.trim()).toMatch(/^\.rw-(live|fade)/);
  });
});
