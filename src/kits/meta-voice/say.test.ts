import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPref } from '@/core/prefs';
import { setDeviceForTests } from './env';
import { BANK } from './lines';
import { defineStrings, PLAIN_WORDS_PREF, say } from './say';
import { fnv1a } from './text';
import type { Entry, LineKey } from './types';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 2, 14, 9, 0));
});
afterEach(() => {
  vi.useRealTimers();
  setPref(PLAIN_WORDS_PREF, false);
  setDeviceForTests({ dev: null });
});

describe('say', () => {
  it('holds a personal line still all day, across midnight', () => {
    const expected = BANK['greet.morning'].text[fnv1a('greet.morning|2026-03-14') % 4]!.replace('{me}', 'Sam');
    expect(say('greet.morning', { me: 'Sam' })).toBe(expected);
    vi.setSystemTime(new Date(2026, 2, 15, 3, 59));
    expect(say('greet.morning', { me: 'Sam' })).toBe(expected);
  });

  it('shows the same variant for the same seed', () => {
    const seen = new Set(Array.from({ length: 60 }, (_, i) => say('level.line', undefined, { seed: `raft|${i}` })));
    expect(seen.size).toBe(BANK['level.line'].text.length);
    expect(say('level.line', undefined, { seed: 'raft|7' })).toBe(say('level.line', undefined, { seed: 'raft|7' }));
  });

  it('uses the solo line when there is no partner', () => {
    expect(say('toast.sentFor', { partner: 'Alex' })).toBe('Saved for when Alex surfaces.');
    expect(say('toast.sentFor', { partner: null })).toBe('Saved for later.');
    expect(say('toast.sentFor')).toBe('Saved for later.');
    expect(say('offline.live', { partner: '' })).toBe('Live play needs two. You can still set the table.');
  });

  it('uses the solo line of a line for two when told there is no partner', () => {
    expect(say('empty.feed.body', { partner: null })).toContain('Things you do on the Raft');
    expect(say('empty.feed.body', { partner: 'Alex' })).toContain('Things you two do');
    expect(say('empty.feed.body')).toContain('Things you two do');
  });

  it('uses the plain line on calm and plain screens and with Plain words on', () => {
    expect(say('loading', undefined, { tone: 'calm' })).toBe('One moment…');
    expect(say('loading', undefined, { tone: 'plain' })).toBe('One moment…');
    expect(say('loading', undefined, { tone: 'playful' })).not.toBe('One moment…');
    setPref(PLAIN_WORDS_PREF, true);
    expect(say('loading')).toBe('One moment…');
    expect(say('toast.sent')).toBe('Sent.');
  });

  it('says what the line means, with no sea in it, when Plain words is on', () => {
    const vars = { me: 'Sam', n: 2, partner: 'Alex', title: 'First Light', feature: 'Word Dive' };
    const keys = [
      'greet.morning', 'greet.midday', 'greet.evening', 'greet.late', 'tucked', 'loading', 'empty.inbox.title', 'empty.waiting.title',
      'offline.chip', 'offline.saved', 'offline.needs', 'offline.back', 'offline.queue', 'offline.photo', 'error.send', 'error.code',
      'error.full', 'toast.sentFor', 'toast.gift', 'reward.resting.chip', 'reward.resting.body', 'solo.invite.chip', 'solo.invite.body',
    ] as const satisfies readonly LineKey[];
    const usual = keys.map((key) => say(key, vars));
    setPref(PLAIN_WORDS_PREF, true);
    keys.forEach((key, i) => {
      for (const partner of ['Alex', null]) {
        const plain = say(key, { ...vars, partner });
        expect(plain, key).not.toBe(usual[i]);
        expect(plain, key).not.toMatch(/\b(sea|sail\w*|tides?|raft|cove|wake|otters?|lanterns?|aboard|afloat|bottles?|kelp|float\w*|surfaces|paws?|table)\b/i);
      }
    });
    expect(say('offline.chip')).toBe('No signal');
  });

  it('keeps every plain line free of the sea', () => {
    for (const [key, entry] of Object.entries(BANK as Record<string, Entry>)) {
      if (typeof entry === 'string' || !('text' in entry) || entry.calm === undefined) continue;
      expect([entry.calm].flat().join(' '), key).not.toMatch(/\b(sea|sail\w*|tides?|raft|cove|wake|otters?|lanterns?|aboard|afloat|bottles?|kelp)\b/i);
    }
  });

  it('asks one person, not two, when nobody has joined', () => {
    expect(say('confirm.delete.title', { partner: null })).toBe('Delete this?');
    expect(say('confirm.delete.body', { partner: null })).toBe("This can't be undone.");
    expect(say('confirm.spend.body', { partner: null })).toBe('You can undo this for 10 minutes.');
    expect(say('confirm.delete.title', { partner: 'Alex' }, { tone: 'plain' })).toBe('Delete this for both of you?');
    for (let i = 0; i < 30; i++) expect(say('level.line', { partner: null }, { seed: `${i}` })).not.toMatch(/you two|both/i);
  });

  it('throws on an unknown key in dev and says nothing in production', () => {
    expect(() => say('toString' as LineKey)).toThrow('no line "toString"');
    setDeviceForTests({ dev: false });
    expect(say('nope' as LineKey)).toBe('');
  });
});

describe('defineStrings', () => {
  const t = defineStrings({
    'title': 'Word Dive',
    'done': 'Over to {partner}.',
    'done.solo': 'Word played.',
    'win.1': 'Round to you.',
    'win.2': 'That one is yours.',
    'theirs.1': 'This one goes to {partner}.',
    'theirs.2': 'Nicely done, {partner}.',
    'theirs.solo': 'This one goes to the stand-in.',
    'cheer.1': 'Hello, {partner}.',
    'cheer.solo.1': 'Hello, sea.',
    'cheer.solo.2': 'Hello, sky.',
    'bare': 'Hi {partner}.',
  });

  it('returns the exact key, or its solo sibling', () => {
    expect(t('title')).toBe('Word Dive');
    expect(t('done', { partner: 'Alex' })).toBe('Over to Alex.');
    expect(t('done', { partner: null })).toBe('Word played.');
    expect(t('theirs.2')).toBe('This one goes to the stand-in.');
    expect(() => t('bare')).toThrow('missing {partner}');
  });

  it('picks among numbered variants with a stable seed', () => {
    const lines = Array.from({ length: 30 }, (_, i) => t.any('win', undefined, { seed: `m${i}` }));
    expect(new Set(lines)).toEqual(new Set(['Round to you.', 'That one is yours.']));
    expect(t.any('win')).toBe(t.any('win', undefined, { seed: 'win|2026-03-14' }));
  });

  it('switches a whole group to its solo lines', () => {
    expect(t.any('theirs')).toBe('This one goes to the stand-in.');
    expect(t.any('theirs', { partner: 'Alex' })).toContain('Alex');
    const solo = Array.from({ length: 30 }, (_, i) => t.any('cheer', undefined, { seed: `m${i}` }));
    expect(new Set(solo)).toEqual(new Set(['Hello, sea.', 'Hello, sky.']));
  });

  it('throws on unknown keys and empty groups in dev, and is silent in production', () => {
    expect(() => t('nope' as 'title')).toThrow('no string "nope"');
    expect(() => t.any('nope')).toThrow('no variants');
    setDeviceForTests({ dev: false });
    expect(t('nope' as 'title')).toBe('');
    expect(t.any('nope')).toBe('');
  });
});
