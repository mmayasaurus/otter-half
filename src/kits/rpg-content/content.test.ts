/// <reference types="node" />
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildIndex, spliceOf } from '@/kits/rpg-engine';
import type { CallingId } from '@/kits/rpg-engine';
import core from './core';
import fixture from './fixture';
import { CORE_IDS } from './ids';
import { loadingLine } from './loading-lines';
import { testingLeaks, validateAll, type IdLock, type LintAllow } from './testing';
import { readRecord } from './testing/files';

const here = fileURLToPath(new URL('.', import.meta.url));
const src = fileURLToPath(new URL('../../', import.meta.url));

describe('the core pack', () => {
  it('has everything v1 promises', () => {
    const count = (list: readonly unknown[] | undefined) => list?.length;
    expect({
      callings: count(core.callings), skills: count(core.skills), spliceHalves: count(core.spliceHalves), marks: count(core.marks), statuses: count(core.statuses),
      weathers: count(core.weathers), families: count(core.families), looseEnds: count(core.looseEnds), moves: count(core.moves), materials: count(core.materials),
      buffs: count(core.buffs), stations: count(core.stations), items: count(core.items), traits: count(core.traits), twins: count(core.twins), knacks: count(core.knacks),
      origins: count(core.origins), temperaments: count(core.temperaments), errands: count(core.errands), oddJobs: count(core.oddJobs), npcs: count(core.npcs),
      recipes: count(core.recipes), lootTables: count(core.lootTables), banter: count(core.banter), keeps: count(core.keeps), actions: count(core.actions),
    }).toEqual({
      callings: 6, skills: 72, spliceHalves: 12, marks: 6, statuses: 14, weathers: 4, families: 8, looseEnds: 32, moves: 19, materials: 28, buffs: 17, stations: 6,
      items: 60, traits: 26, twins: 8, knacks: 30, origins: 6, temperaments: 8, errands: 6, oddJobs: 42, npcs: 10, recipes: 17, lootTables: 28, banter: 4, keeps: 8, actions: 3,
    });
    expect(core.oddJobs.filter((j) => j.pair)).toHaveLength(12);
    // the Galley opens once chapter 2 is tied, so its jobs wait for chapter 3
    expect(core.oddJobs.filter((j) => j.goal.k === 'cook').map((j) => j.minChapter)).toEqual([3, 3]);
  });
  it('is clean by its own rules, together with the practice chapter', () => {
    const issues = validateAll({ core, chapters: [fixture], lock: readRecord<IdLock>('ids.lock.json')!, allow: readRecord<LintAllow>('lint-allow.json')! });
    expect(issues.map((i) => `${i.rule} ${i.path}: ${i.message}`)).toEqual([]);
  });
  it('has 36 different Splice names of at most 22 characters', () => {
    const c = buildIndex(core, []);
    const ids = CORE_IDS.callings as readonly CallingId[];
    const names = ids.flatMap((a) => ids.map((b) => spliceOf(a, b, c).name));
    expect(new Set(names).size).toBe(36);
    expect(Math.max(...names.map((n) => n.length))).toBeLessThanOrEqual(22);
  });
  it('has a line for every moment and Temperament, and the engine\'s own line', () => {
    for (const m of ['cash', 'rally', 'sit', 'settled']) for (const t of CORE_IDS.temperaments) for (const n of [1, 2]) {
      const line = core.lines[`say-${m}-${t}-${n}`];
      expect(line, `say-${m}-${t}-${n}`).toBeTruthy();
      expect(line!.length).toBeLessThanOrEqual(90);
    }
    expect(core.lines['fray-long-one']).toBeTruthy();
  });
  it('gives every banter set an exchange that suits anybody', () => {
    for (const set of core.banter) {
      expect(set.exchanges).toHaveLength(9);
      expect(set.exchanges.some((x) => !x.a && !x.b), set.id).toBe(true);
    }
  });
  it('says nothing twice, apart from the shared habit cards', () => {
    const texts = [...core.skills.map((s) => s.desc), ...core.items.map((i) => i.text), ...core.oddJobs.map((j) => j.text), ...core.errands.flatMap((e) => [...e.docket, ...e.sendOffLines]), ...Object.entries(core.lines).flatMap(([id, t]) => (id.startsWith('card-') ? [] : [t]))];
    expect(texts.filter((t, i) => texts.indexOf(t) !== i)).toEqual([]);
    const names = [...core.skills, ...core.items, ...core.looseEnds, ...core.knacks, ...core.traits].map((d) => d.name);
    expect(names.filter((t, i) => names.indexOf(t) !== i)).toEqual([]);
  });
});

describe('the practice chapter', () => {
  it('has the parts other modules test with', () => {
    expect(fixture.encounters.map((e) => [e.id, e.level])).toEqual([['fx0-two-threads', 1], ['fx0-sock-and-sulk', 3], ['fx0-granny', 5], ['fx0-the-muddle', 5]]);
    expect(fixture.scenes?.map((s) => s.id)).toEqual(['fx0-hello', 'fx0-fork', 'fx0-vote', 'fx0-tie-up']);
    expect(fixture.oddJobs).toHaveLength(2);
    expect(fixture.prompts).toHaveLength(3);
  });
});

describe('what ships', () => {
  it('keeps the core out of the eager entry', () => {
    const eager = readdirSync(here).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'testing.ts');
    for (const f of eager) expect(readFileSync(here + f, 'utf8'), f).not.toMatch(/from\s+['"]\.\/(core|fixture|testing)/);
  });
  it('stays under 40,000 bytes', () => {
    expect(gzipSync(JSON.stringify(core)).length).toBeLessThanOrEqual(40_000);
  });
  it('never ships the test entry', () => {
    const files: Record<string, string> = {};
    const walk = (dir: string) => {
      for (const d of readdirSync(dir, { withFileTypes: true })) {
        const path = `${dir}${d.name}`;
        if (d.isDirectory()) walk(`${path}/`);
        else if (/\.tsx?$/.test(d.name) && existsSync(path)) files[path.slice(src.length)] = readFileSync(path, 'utf8');
      }
    };
    walk(src);
    expect(Object.keys(files).length).toBeGreaterThan(200);
    expect(testingLeaks(files)).toEqual([]);
  });
  it('has a loading line for any seed', () => {
    for (const seed of ['', 'a', 'run-1', 'run-2']) expect(loadingLine(seed)).toBeTruthy();
    expect(loadingLine('x')).toBe(loadingLine('x'));
  });
});
