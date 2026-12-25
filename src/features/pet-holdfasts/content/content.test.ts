import { describe, expect, it } from 'vitest';
import { POOLS } from './copy';
import { GROUPS, QUICK_STARTS, TEMPLATES, template } from './templates';

const SOURCES = import.meta.glob<string>(['./copy.ts', './templates.ts'], { query: '?raw', import: 'default', eager: true });
const len = (s: string): number => [...s].length;

describe('templates', () => {
  it('are forty, five in each of eight groups, with unique ids and titles', () => {
    expect(TEMPLATES).toHaveLength(40);
    expect(GROUPS).toHaveLength(8);
    for (const g of GROUPS) expect(TEMPLATES.filter((t) => t.group === g.id), g.id).toHaveLength(5);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(40);
    expect(new Set(TEMPLATES.map((t) => t.title.toLowerCase())).size).toBe(40);
    for (const id of QUICK_STARTS) expect(template(id)).toBeDefined();
  });
  it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s fits', (id, t) => {
    expect(id.startsWith(`${t.group}-`)).toBe(true);
    expect(len(t.title)).toBeLessThanOrEqual(40);
    expect(t.title.endsWith('.')).toBe(false);
    expect(len(t.blurb)).toBeLessThanOrEqual(90);
    expect(len(t.tiny)).toBeLessThanOrEqual(80);
    expect(len(t.tinyAlt ?? '')).toBeLessThanOrEqual(80);
    expect(t.schedule.kind).not.toBe('once');
    if (t.kind === 'movement') expect(t.tinyAlt).toBeTruthy();
  });
  it('cover every way of growing, and plenty work apart', () => {
    expect(new Set(TEMPLATES.map((t) => t.mode)).size).toBe(3);
    expect(TEMPLATES.filter((t) => t.far).length).toBeGreaterThanOrEqual(16);
    expect(TEMPLATES.filter((t) => t.group === 'home' && t.mode === 'either').length).toBeGreaterThanOrEqual(3);
  });
});

describe('copy', () => {
  it('has three variants per pool, or one where one is enough', () => {
    for (const [key, pool] of Object.entries(POOLS)) expect(pool.length, key).toBe(key === 'pearlWaiting' || key === 'resting' ? 1 : 3);
    expect(Object.keys(POOLS)).not.toContain('paused');
  });
  it('never uses a banned word', () => {
    const banned = /\b(streaks?|missed|failed|lapsed|forgot|overdue|lonely|sad otter|come back|should|must|pets?)\b/i;
    expect(Object.keys(SOURCES)).toHaveLength(2);
    for (const text of Object.values(SOURCES)) {
      const lines = text.split('\n').filter((l) => !/^\s*\/\/|^import /.test(l));
      for (const line of lines) expect(line).not.toMatch(banned);
    }
  });
});
