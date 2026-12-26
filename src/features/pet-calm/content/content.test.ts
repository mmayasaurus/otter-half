import { describe, expect, it } from 'vitest';
import { LANES, SWEEP_COPY, SWEEP_EMPTY_LINES, SWEEP_OUTRO_LINES } from './lanes';
import * as entries from './entries';
import * as lines from './lines';
import * as unknot from './unknot';

function strings(value: unknown, path: string): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([k, v]) => strings(v, `${path}.${k}`));
}
const IDS = /\.(id|kind|tool|launch|pose|intents\.\d+|cue)$/;
const all = [
  ...strings({ ...lines }, 'lines'),
  ...strings({ ...entries }, 'entries').filter(([p]) => !p.includes('ENTRY_ORDER')),
  ...strings({ ...unknot }, 'unknot'),
  ...strings({ LANES, SWEEP_COPY, SWEEP_OUTRO_LINES, SWEEP_EMPTY_LINES }, 'lanes'),
].filter(([path]) => !IDS.test(path));

const BANNED = /\b(streaks?|missed|failed|lapsed|forgot|forgotten|overdue|lonely|sad|come back|should|must|pets?)\b/i;
/** Nothing here promises an effect on health. */
const CLAIMS = /\b(anxiety|stress|cures?|heals?|treats?|therapy|therapeutic|proven|lowers|reduces?|panic|depress\w*|symptoms?)\b/i;

describe('every string', () => {
  it('is there, and uses no word the Cove never says', () => {
    expect(all.length).toBeGreaterThan(150);
    expect(all.filter(([, t]) => BANNED.test(t))).toEqual([]);
  });
  it('claims nothing', () => {
    expect(all.filter(([, t]) => CLAIMS.test(t))).toEqual([]);
  });
});

describe('lanes', () => {
  it('have three different hints each and both phrases', () => {
    expect(Object.keys(LANES)).toHaveLength(10);
    for (const lane of Object.values(LANES)) {
      expect(new Set(lane.hints).size).toBe(3);
      expect(lane.many).not.toBe(lane.one);
      for (const h of lane.hints) expect(h.length).toBeLessThanOrEqual(60);
    }
  });
});

describe('line pools', () => {
  it('have the promised sizes', () => {
    expect(new Set(lines.HERO_LINES).size).toBe(8);
    expect(new Set(lines.VENT_PROMPTS).size).toBe(6);
    expect(new Set(lines.RELEASE_LINES).size).toBe(4);
    expect(new Set(SWEEP_OUTRO_LINES).size).toBe(4);
    expect(Object.values(lines.DONE_LINES).flat()).toHaveLength(24);
  });
  it('keep Done lines short and free of numbers and times', () => {
    for (const line of Object.values(lines.DONE_LINES).flat()) {
      expect(line.length).toBeLessThanOrEqual(60);
      expect(line).not.toMatch(/\d|\b(minutes?|seconds?|hours?|longest|best|more than)\b/i);
    }
  });
  it('keep the safety line word for word, with no number or link in it', () => {
    expect(lines.SAFETY_LINE).toBe(
      "If you or someone else is in danger, or you can't keep yourself safe, contact your local emergency services or a crisis line right now. This shelf is a cozy tool, not emergency help.",
    );
    expect(lines.SAFETY_LINE).not.toMatch(/\d|http/);
  });
  it('keep the shelf to three tools', () => expect(lines.LEE_TOOLS.map((t) => t.id)).toEqual(['minute', 'sweep', 'tide']));
});

it('has thirteen unknot scripts', () => {
  expect([unknot.UNKNOT_INTRO, ...unknot.SEVEN_STOPS, ...unknot.FOUR_STOPS, unknot.UNKNOT_OUTRO]).toHaveLength(13);
});
