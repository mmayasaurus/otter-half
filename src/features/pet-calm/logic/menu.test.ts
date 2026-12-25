import { describe, expect, it } from 'vitest';
import { PATTERNS, lengthsFor } from '@/kits/pet-calm-kit';
import type { EntryId, Recent } from '../types';
import { ENTRIES, bucketOf, cleanRecents, entryOfRun, getEntry, lastTimeLine, lengthLabelFor, pushRecent, visibleEntries } from './menu';

const NOW = 1_780_000_000_000;
const DAY = 86_400_000;
const ids = (f: Partial<Parameters<typeof visibleEntries>[1]> = {}) =>
  visibleEntries(ENTRIES, { intent: 'all', bucket: 'any', recents: [], nowMs: NOW, ...f }).map((e) => e.id);
const recent = (entry: EntryId, ageDays: number): Recent => ({ entry, variant: {}, at: NOW - ageDays * DAY });

describe('the entry table', () => {
  it('has eleven entries, eight of them built', () => {
    expect(ENTRIES).toHaveLength(11);
    expect(ENTRIES.filter((e) => e.stage === 1)).toHaveLength(8);
  });
  it('takes breath facts from the kit and agrees with the spec', () => {
    for (const p of PATTERNS) {
      const e = getEntry(p.id);
      expect(e).toMatchObject({ name: p.name, blurb: p.blurb, intents: p.intents, kind: 'breath' });
      expect(e?.lengthsSec).toEqual(lengthsFor(p).map((l) => l.seconds));
    }
    expect(getEntry('even-tide')).toMatchObject({ intents: ['settle', 'focus'], lengthsSec: [60, 180, 300], lengthLabel: '1, 3 or 5 min' });
    expect(getEntry('long-ebb')?.intents).toEqual(['settle', 'sleep']);
    expect(getEntry('four-corners')?.intents).toEqual(['focus']);
    expect(getEntry('double-sip')?.intents).toEqual(['settle', 'lift']);
    expect(getEntry('lullaby-count')).toMatchObject({ intents: ['sleep'], lengthsSec: [76], lengthLabel: '4 rounds' });
  });
});

describe('visibleEntries', () => {
  it('orders every intent as specified and hides stage 2', () => {
    expect(ids()).toEqual(['even-tide', 'sense-sweep', 'unknot', 'long-ebb', 'double-sip', 'four-corners', 'lullaby-count', 'listen']);
    expect(ids({ intent: 'settle' })).toEqual(['even-tide', 'sense-sweep', 'long-ebb', 'unknot', 'double-sip']);
    expect(ids({ intent: 'focus' })).toEqual(['even-tide', 'four-corners', 'sense-sweep', 'listen']);
    expect(ids({ intent: 'sleep' })).toEqual(['long-ebb', 'unknot', 'lullaby-count', 'listen']);
    expect(ids({ intent: 'lift' })).toEqual(['double-sip']);
  });
  it('filters by length; the open-ended entry always passes', () => {
    expect(ids({ bucket: 'quick' })).toEqual(['even-tide', 'long-ebb', 'double-sip', 'four-corners', 'listen']);
    expect(ids({ bucket: 'mid' })).toEqual(['even-tide', 'sense-sweep', 'unknot', 'long-ebb', 'double-sip', 'four-corners', 'lullaby-count', 'listen']);
    expect(ids({ bucket: 'long' })).toEqual(['even-tide', 'long-ebb', 'double-sip', 'four-corners', 'listen']);
    expect([60, 61, 180, 181, 300].map(bucketOf)).toEqual(['quick', 'mid', 'mid', 'long', 'long']);
  });
  it('can come up empty', () => {
    const noBreath = ENTRIES.filter((e) => e.tool !== 'breath');
    expect(visibleEntries(noBreath, { intent: 'lift', bucket: 'any', recents: [], nowMs: NOW })).toEqual([]);
  });
  it('promotes at most three recents, newest first, inside fourteen days', () => {
    const recents = [recent('listen', 3), recent('unknot', 1), recent('lullaby-count', 2), recent('double-sip', 5)];
    expect(ids({ recents }).slice(0, 4)).toEqual(['unknot', 'lullaby-count', 'listen', 'even-tide']);
    expect(ids({ recents: [recent('listen', 14)] })[0]).toBe('listen');
    expect(ids({ recents: [recent('listen', 14.01)] })[0]).toBe('even-tide');
  });
  it('does not promote what the filter leaves out, nor stage 2', () => {
    expect(ids({ intent: 'focus', recents: [recent('unknot', 1), recent('listen', 2)] })).toEqual(['listen', 'even-tide', 'four-corners', 'sense-sweep']);
    expect(ids({ recents: [recent('savour', 1)] })).not.toContain('savour');
  });
  it('lists nothing twice', () => {
    const all = ids({ recents: [recent('unknot', 1), recent('even-tide', 2)] });
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('recents', () => {
  it('stay unique, newest first, six at most', () => {
    let list: Recent[] = [];
    for (const id of ['even-tide', 'long-ebb', 'unknot', 'listen', 'double-sip', 'sense-sweep', 'four-corners', 'unknot'] as EntryId[]) {
      list = pushRecent(list, recent(id, 0));
    }
    expect(list.map((r) => r.entry)).toEqual(['unknot', 'four-corners', 'sense-sweep', 'double-sip', 'listen', 'long-ebb']);
  });
  it('survive a damaged pref', () => {
    expect(cleanRecents('nope')).toEqual([]);
    expect(cleanRecents([null, { entry: 'gone', at: 1 }, { entry: 'unknot', at: 'x' }, { entry: 'unknot', at: 2 }])).toEqual([{ entry: 'unknot', at: 2, variant: {} }]);
  });
  it('say what was done last time', () => {
    const line = (id: EntryId, v: Recent['variant']) => lastTimeLine(getEntry(id)!, v);
    expect(line('even-tide', { seconds: 180 })).toBe('Last time: 3 min');
    expect(line('lullaby-count', { seconds: 76 })).toBe('Last time: 4 rounds');
    expect(line('unknot', { stops: 7 })).toBe('Last time: seven stops');
    expect(line('listen', { scape: 'drizzle' })).toBe('Last time: Drizzle on Kelp');
    expect(line('listen', { scape: 'nope' })).toBeNull();
    expect(line('sense-sweep', {})).toBeNull();
  });
});

it('knows which entry a run belongs to; the vent box has none', () => {
  expect(entryOfRun({ tool: 'breath', ref: 'long-ebb' })).toBe('long-ebb');
  expect(entryOfRun({ tool: 'breath', ref: 'nope' })).toBeNull();
  expect(entryOfRun({ tool: 'unknot', ref: 'unknot-7' })).toBe('unknot');
  expect(entryOfRun({ tool: 'tide', ref: 'tide' })).toBeNull();
  expect(lengthLabelFor('even-tide', 180)).toBe('3 min');
});
