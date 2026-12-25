import { describe, expect, it } from 'vitest';
import { GOAL_LIMITS, cueFromAnchor, isSingleEmoji, scheduleFromDraft, defaultDraft, validateGoal } from '../logic/schedule';
import { SHARE_LABELS } from '../logic/share';
import { TINY_TEMPLATES } from '../logic/tiny';
import { AREAS, AREA_IDS } from './areas';
import * as copy from './copy';
import { IDEAS, ideaById } from './ideas';
import { launchById } from './launches';

const BANNED = /\b(streak|missed|failed|lapsed|forgot|forgotten|overdue|lonely|sad otter|come back|should|must|pet|pets|calorie|weight|diet|steps|wine|beer|dog|cat|kids|children|garden|car|pray|medication|symptom)\b/i;
const POOLS: Record<string, [readonly string[], number]> = {
  morning: [copy.INVITATIONS.morning, 6], afternoon: [copy.INVITATIONS.afternoon, 6], evening: [copy.INVITATIONS.evening, 6],
  ticks: [copy.TICK_LINES, 12], tiny: [copy.TINY_LINES, 6], belly: [copy.BELLY_LINES, 6], lowTide: [copy.LOW_TIDE_LINES, 4],
  greetings: [copy.OTTER_GREETINGS, 5], placeholders: [copy.TITLE_PLACEHOLDERS, 5], cues: [copy.ANCHOR_CUES, 12], templates: [TINY_TEMPLATES, 6],
};
const norm = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
/** Words that say what an idea is about, for the near-duplicate check. */
const gist = (s: string): Set<string> => new Set(norm(s).split(' ').filter((w) => w.length > 3));

describe('ideas library', () => {
  it('has 120 ideas, fifteen per area, with unique ids, titles and tiny versions', () => {
    expect(IDEAS).toHaveLength(120);
    for (const id of AREA_IDS) expect(IDEAS.filter((i) => i.area === id)).toHaveLength(15);
    for (const key of ['id', 'title', 'tiny'] as const) expect(new Set(IDEAS.map((i) => norm(i[key]))).size, key).toBe(120);
  });

  it('keeps every idea inside its limits', () => {
    for (const i of IDEAS) {
      expect(i.id, i.id).toMatch(new RegExp(`^${i.area}-[a-z-]+$`));
      expect(i.title.length, i.title).toBeLessThanOrEqual(40);
      expect(i.tiny.length, i.tiny).toBeLessThanOrEqual(50);
      expect(i.tiny.length, i.title).toBeGreaterThan(3);
      expect(isSingleEmoji(i.icon), `${i.id} ${i.icon}`).toBe(true);
      expect(i.tags.length, i.id).toBeGreaterThanOrEqual(2);
      expect(i.tags.length, i.id).toBeLessThanOrEqual(4);
      for (const t of i.tags) expect(t).toBe(t.toLowerCase());
      if (i.launchId) expect(launchById(i.launchId), i.id).toBeDefined();
      if (i.anchorCue) expect(cueFromAnchor(`After I ${i.anchorCue}`)).toBe(i.anchorCue);
    }
  });

  it('saves through the editor unchanged', () => {
    for (const i of IDEAS) {
      const s = i.schedule;
      const draft = { ...defaultDraft(), title: i.title, icon: i.icon, tiny: i.tiny, kind: s.kind, part: s.part ?? 'any', ...(s.weekdays ? { weekdays: s.weekdays } : {}), ...(s.times ? { times: s.times } : {}), ...(s.n ? { n: s.n } : {}) } as const;
      expect(validateGoal(draft, '2027-01-14').ok, i.id).toBe(true);
      const back = scheduleFromDraft(draft);
      expect({ ...back, weekdays: back.weekdays && [...back.weekdays].sort() }, i.id).toEqual({ ...s, weekdays: s.weekdays && [...s.weekdays].sort() });
    }
  });

  it('spreads cadence and effort as the spec asks', () => {
    const count = (kind: string): number => IDEAS.filter((i) => i.schedule.kind === kind).length;
    expect(count('daily')).toBeGreaterThanOrEqual(54);
    expect(count('daily')).toBeLessThanOrEqual(66);
    expect(count('times-per-week')).toBeGreaterThanOrEqual(26);
    expect(count('times-per-week')).toBeLessThanOrEqual(36);
    for (const kind of ['weekdays', 'every-n-days', 'anytime']) expect(count(kind), kind).toBeGreaterThanOrEqual(5);
    const low = IDEAS.filter((i) => i.lowEnergy).length;
    expect(low).toBeGreaterThanOrEqual(27);
    expect(low).toBeLessThanOrEqual(36);
  });

  it('has its three starters, one each from body, rest and connection', () => {
    expect(IDEAS.filter((i) => i.starter).map((i) => i.id)).toEqual(['body-water', 'rest-screens', 'connection-hello']);
  });

  it('is about more people than the partner', () => {
    const partner = IDEAS.filter((i) => i.area === 'connection' && (i.tags.includes('partner') || /partner/i.test(i.title)));
    expect(partner.length).toBeLessThanOrEqual(5);
  });

  it('uses no banned words and assumes nothing', () => {
    for (const i of IDEAS) for (const text of [i.title, i.tiny, i.anchorCue ?? '', ...i.tags]) expect(text, i.id).not.toMatch(BANNED);
  });

  it('has no near-duplicates', () => {
    for (let a = 0; a < IDEAS.length; a++) {
      for (let b = a + 1; b < IDEAS.length; b++) {
        const [x, y] = [gist(IDEAS[a].title), gist(IDEAS[b].title)];
        const shared = [...x].filter((w) => y.has(w)).length;
        const all = new Set([...x, ...y]).size;
        expect(shared / Math.max(1, all), `${IDEAS[a].title} / ${IDEAS[b].title}`).toBeLessThan(0.5);
      }
    }
  });

  it('finds an idea by id', () => {
    expect(ideaById('work-onething')?.title).toBe("Pick today's one thing");
    expect(ideaById('nope')).toBeUndefined();
  });
});

describe('copy pools', () => {
  it('hold the right number of different lines, none with a banned word or a number to live up to', () => {
    for (const [name, [pool, size]] of Object.entries(POOLS)) {
      expect(pool, name).toHaveLength(size);
      expect(new Set(pool.map(norm)).size, name).toBe(size);
      for (const line of pool) {
        expect(line, name).not.toMatch(BANNED);
        expect(line, name).not.toMatch(/\d|%/);
      }
    }
    for (const text of [...AREAS.map((a) => a.blurb), ...Object.values(SHARE_LABELS)]) expect(text).not.toMatch(BANNED);
  });

  it('fit the fields they fill', () => {
    for (const t of copy.TITLE_PLACEHOLDERS) expect(t.length).toBeLessThanOrEqual(GOAL_LIMITS.title);
    for (const c of copy.ANCHOR_CUES) expect(c.length).toBeLessThanOrEqual(GOAL_LIMITS.cue);
  });

  it('pick the same line for the same seed', () => {
    expect(copy.pick(copy.TICK_LINES, 'x')).toBe(copy.pick(copy.TICK_LINES, 'x'));
    const seen = new Set(Array.from({ length: 200 }, (_, i) => copy.pick(copy.TICK_LINES, `seed${i}`)));
    expect(seen.size).toBe(copy.TICK_LINES.length);
  });
});
