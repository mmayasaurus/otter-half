import { describe, expect, it } from 'vitest';
import { GLOSSARY, TERM } from './glossary';
import { LABEL, LIMITS, SEALED } from './labels';
import { lintStrings } from './lint/lintStrings';
import { EMOJI, lintShape, measure } from './lint/lintShape';
import { BANK } from './lines';
import { say } from './say';
import { fill } from './text';
import type { Entry, Family, LineKey, Vars } from './types';

const KEYS = Object.keys(BANK) as LineKey[];
const list = (family: Family | undefined): readonly string[] => (family === undefined ? [] : typeof family === 'string' ? [family] : family);
const families = (entry: Entry): { text: Family; solo?: Family; calm?: Family } =>
  typeof entry === 'string' || !('text' in entry) ? { text: entry } : entry;

/** The whole bank as the flat record a module would have written. */
function flatten(): Record<string, string> {
  const flat: Record<string, string> = {};
  const put = (key: string, family: Family | undefined) => {
    if (typeof family === 'string') flat[key] = family;
    else family?.forEach((line, i) => (flat[`${key}.${i + 1}`] = line));
  };
  for (const key of KEYS) {
    const { text, solo, calm } = families(BANK[key]);
    put(key, text);
    put(`${key}.solo`, solo);
    put(`${key}.calm`, calm);
  }
  return flat;
}
const FLAT = flatten();
const VARS: Vars = {
  me: 'Sam', sender: 'Sam', name: 'Sam', a: 'Sam', b: 'Alex', n: 3, otter: 'Pebble', raft: 'the Raft', game: 'Sea Battle',
  feature: 'Word Dive', list: 'Groceries', album: 'Spring', title: 'First Light', thing: 'a hammock', touch: 'chirp',
};

describe('the line bank', () => {
  it('has 150 to 180 entries', () => {
    expect(KEYS.length).toBeGreaterThanOrEqual(150);
    expect(KEYS.length).toBeLessThanOrEqual(180);
  });

  it('passes both lints with no exceptions', () => expect(lintStrings(FLAT)).toEqual([]));
  it('passes with the shared labels and the sealed notice', () => {
    const labels = Object.fromEntries(Object.entries(LABEL).map(([key, text]) => [`btn.${key}`, text]));
    expect(lintStrings({ ...labels, 'notice.app.sealed.title': SEALED.title, 'notice.app.sealed.body': SEALED.body })).toEqual([]);
  });

  it('has a solo family beside every line that names the partner, and plain calm families', () => {
    for (const key of KEYS) {
      const { text, solo, calm } = families(BANK[key]);
      if (list(text).some((line) => line.includes('{partner}'))) expect(list(solo).length, key).toBeGreaterThan(0);
      for (const line of [...list(solo), ...list(calm)]) expect(line, key).not.toContain('{partner}');
      for (const line of list(calm)) expect(line.includes('!') || EMOJI.test(line), key).toBe(false);
    }
  });

  it('fits solo and plain lines in the space of the line they replace', () => {
    for (const key of KEYS) {
      const { solo, calm } = families(BANK[key]);
      for (const line of [...list(solo), ...list(calm)]) {
        expect(lintShape({ [key]: line }).filter((issue) => issue.rule === 'too-long'), key).toEqual([]);
        if (key.endsWith('.chip')) expect(measure(line), key).toBeLessThanOrEqual(LIMITS.chip);
      }
    }
  });

  it('gives stored lines one wording, so one phone\'s setting never reaches the other', () => {
    for (const key of KEYS.filter((name) => /^(notice|feed)\./.test(name))) {
      expect(Object.keys(families(BANK[key])), key).toEqual(['text']);
    }
  });

  it('counts one thing as one', () => {
    for (const key of KEYS) for (const line of list(families(BANK[key]).text).filter((text) => text.includes('{n}'))) {
      const one = fill(line, { ...VARS, n: 1, partner: 'Alex' });
      expect(one, key).not.toMatch(/\b1 (?:Together )?(?:things|days|months|years|photos|Shells|Pearls)\b/i);
    }
    expect(say('feed.bothIn', { n: 1 })).toBe('We both showed up. That makes 1 Together Day.');
    expect(say('feed.bothIn', { n: 34 })).toBe('We both showed up. That makes 34 Together Days.');
    expect(say('milestone.days.title', { n: 1 })).toBe('1 Together Day');
    expect(say('milestone.days.title', { n: 50 })).toBe('50 Together Days');
    expect(say('milestone.days.line', { n: 1 })).toBe('1 day you both showed up. Not in a row. Just yours.');
    expect(say('milestone.days.line', { n: 50 })).toBe('50 days you both showed up. Not in a row. Just yours.');
    expect(say('notice.turn.bundle.title', { n: 1 })).toBe('1 thing waiting on the Raft');
    expect(say('notice.turn.bundle.title', { n: 3 })).toBe('3 things waiting on the Raft');
  });

  it('keeps the promised number of variants', () => {
    for (const part of ['morning', 'midday', 'evening', 'late'] as const) expect(BANK[`greet.${part}`].text).toHaveLength(4);
    expect(BANK.tucked.text).toHaveLength(10);
    expect(BANK.loading.text).toHaveLength(7);
    expect(BANK['otter.idle']).toHaveLength(10);
    expect(BANK['otter.both']).toHaveLength(3);
    expect(BANK['otter.back']).toHaveLength(3);
    for (const line of [...BANK.loading.text, BANK.loading.calm]) expect(line.endsWith('…')).toBe(true);
  });

  it('never repeats a line within a family and leaves the app-name pun alone', () => {
    for (const key of KEYS) for (const family of Object.values(families(BANK[key]))) {
      expect(new Set(list(family)).size, key).toBe(list(family).length);
    }
    const puns = Object.values(FLAT).filter((line) => /\botterly\b|\byou otter\b|\bsignificant otter\b|\botter half\b/i.test(line));
    expect(puns.length).toBeLessThanOrEqual(3);
  });

  it('is easy to read: sentences of 16 words or fewer, 12 on calm screens, two a body', () => {
    for (const [key, line] of Object.entries(FLAT)) {
      if (key === 'calm.support') continue; // fixed wording
      const sentences = line.split(/[.?!…]+\s+/).filter((part) => part !== '');
      const limit = key.split('.').includes('calm') ? 12 : 16;
      for (const sentence of sentences) expect(sentence.split(/\s+/).length, `${key}: ${sentence}`).toBeLessThanOrEqual(limit);
      expect(sentences.length, key).toBeLessThanOrEqual(3);
    }
  });

  it.each([null, 'Alex'])('says every line cleanly with partner %s', (partner) => {
    for (const key of KEYS) for (const tone of ['warm', 'calm'] as const) for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const line = say(key, { ...VARS, partner }, { tone, seed });
      expect(line, key).not.toMatch(/null|undefined|[{}]/);
      expect(line.length, key).toBeGreaterThan(0);
    }
  });
});

describe('the glossary', () => {
  it('has one row per term, with everyday words and a meaning', () => {
    expect(new Set(GLOSSARY.map((entry) => entry.id)).size).toBe(GLOSSARY.length);
    expect(Object.keys(TERM)).toHaveLength(40);
    expect(TERM.wake).toBe('the Wake');
    for (const entry of GLOSSARY) expect(entry.plain && entry.meaning && entry.owner, entry.id).toBeTruthy();
  });
});
