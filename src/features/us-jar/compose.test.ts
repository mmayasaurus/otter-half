import { describe, expect, it } from 'vitest';
import {
  clearDraft, convertDraft, DRAFT_KEY, DRAFT_TTL_MS, emptyDraft, isComplete, nearLimit, readDraft, startersFor, tidy, toThanksInput, writeDraft, type Draft,
} from './compose';
import { STARTERS } from './content/starters';

const quick = (text: string, over: Partial<Draft> = {}): Draft => ({ ...emptyDraft(), text, ...over });
const parts = (did = '', says = '', meant = '', over: Partial<Draft> = {}): Draft => ({ ...emptyDraft('parts'), parts: { did, says, meant }, ...over });

describe('what counts as a note', () => {
  it('is any words at all, in the shape on screen', () => {
    expect(isComplete(quick('tea'))).toBe(true);
    expect(isComplete(quick(' \n '))).toBe(false);
    expect(isComplete(parts('', '', 'so much'))).toBe(true);
    expect(isComplete(parts(' ', '', ''))).toBe(false);
    expect(isComplete({ ...parts(), text: 'left over' })).toBe(false);
  });
  it('tidies white space and keeps to the limit', () => {
    expect(tidy('  a\n\n\n\nb \r\n', 500)).toBe('a\n\nb');
    expect(tidy('x'.repeat(600), 500)).toHaveLength(500);
  });
  it('sends the text or the filled parts, never both', () => {
    expect(toThanksInput(quick(' tea ', { hold: true, current: 'carried' }), 'you')).toEqual({ to: 'you', kind: 'note', holdForJarDay: true, text: 'tea', current: 'carried' });
    const about = { module: 'us-chores', kind: 'chore', id: '1', title: 'Dishes' };
    expect(toThanksInput({ ...parts('', ' so you ', ''), text: 'x' }, 'you', about)).toEqual({ to: 'you', kind: 'note', holdForJarDay: false, parts: { says: 'so you' }, about });
  });
});

describe('changing shape', () => {
  it('moves the words across and back', () => {
    const there = convertDraft(quick('tea', { hold: true }), 'parts');
    expect(there).toMatchObject({ cut: false, draft: { mode: 'parts', text: '', parts: { did: 'tea' }, hold: true } });
    expect(convertDraft(parts('a', ' ', 'c'), 'quick')).toMatchObject({ cut: false, draft: { mode: 'quick', text: 'a\nc' } });
    const same = quick('tea');
    expect(convertDraft(same, 'quick').draft).toBe(same);
  });
  it('says when it would have to cut, and cuts at the limit', () => {
    const long = convertDraft(quick('x'.repeat(281)), 'parts');
    expect(long.cut).toBe(true);
    expect(long.draft.parts.did).toHaveLength(280);
    expect(convertDraft(quick('x'.repeat(280)), 'parts').cut).toBe(false);
    const back = convertDraft(parts('x'.repeat(280), 'y'.repeat(280)), 'quick');
    expect(back.cut).toBe(true);
    expect(back.draft.text).toHaveLength(500);
  });
});

describe('starters', () => {
  it('are 24 well-shaped sparks', () => {
    expect(STARTERS).toHaveLength(24);
    expect(new Set(STARTERS.map((s) => s.id)).size).toBe(24);
    for (const s of STARTERS) {
      const words = s.chip.split(' ').length;
      expect(words, s.chip).toBeGreaterThanOrEqual(3);
      expect(words, s.chip).toBeLessThanOrEqual(8);
      expect(s.chip[0], s.chip).toBe(s.chip[0].toLowerCase());
      expect(s.stem.length, s.stem).toBeLessThanOrEqual(40);
      expect(s.stem.endsWith(' '), s.stem).toBe(true);
      expect(`${s.chip} ${s.stem}`, s.id).toMatch(/\byou/i);
    }
  });
  it('stay the same all day for one member, and eight pages show all of them before starting again', () => {
    expect(startersFor('2026-12-27', 'me')).toEqual(startersFor('2026-12-27', 'me'));
    const seen = Array.from({ length: 8 }, (_, p) => startersFor('2026-12-27', 'me', p)).flat();
    expect(new Set(seen.map((s) => s.id)).size).toBe(24);
    expect(startersFor('2026-12-27', 'me', 8)).toEqual(startersFor('2026-12-27', 'me', 0));
  });
});

describe('the draft on this phone', () => {
  const box = () => {
    const map = new Map<string, string>();
    return { map, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
  };
  it('comes back as it was, for two weeks', () => {
    const store = box();
    const draft = quick('tea', { current: 'carried', hold: true });
    writeDraft(store, draft, 1000);
    expect(readDraft(store, 1000 + DRAFT_TTL_MS)).toEqual(draft);
    expect(readDraft(store, 1001 + DRAFT_TTL_MS)).toBeNull();
    clearDraft(store);
    expect(readDraft(store, 1000)).toBeNull();
  });
  it('is dropped when it has no words, and ignored when damaged or refused', () => {
    const store = box();
    writeDraft(store, quick('tea'), 1);
    writeDraft(store, quick('  '), 2);
    expect(store.map.size).toBe(0);
    for (const bad of ['{', '3', '{"text":"x"}']) {
      store.map.set(DRAFT_KEY, bad);
      expect(readDraft(store, 5)).toBeNull();
    }
    store.map.set(DRAFT_KEY, JSON.stringify({ text: 'x'.repeat(900), current: 'nope', savedAt: 1 }));
    expect(readDraft(store, 5)).toEqual(quick('x'.repeat(500)));
    expect(readDraft({ ...store, getItem: () => { throw new Error('refused'); } }, 5)).toBeNull();
  });
  it('counts only near the end', () => {
    expect(nearLimit(449, 500)).toBe(false);
    expect(nearLimit(450, 500)).toBe(true);
  });
});
