// The pure rules: two keys, share levels, Raft-key words, pass codes, devices.
import { describe, expect, it } from 'vitest';
import { LET_THEM_KNOW_GAP_MS, canLetThemKnow, computeActive, rowState } from './consent/logic';
import { KEYWORDS } from './content/keywords';
import { readLife } from './data/life';
import {
  DEFAULT_LEVELS, SHARE_ORDER, TOPICS, effectiveFrom, isLowered, levelOf, minLevel, pickVariant, presenceDetailFor,
  sanitizeLevels, shapePresenceFor,
} from './privacy/levels';
import { canRemoveThisDevice, deviceKindFromUA, deviceToDrop, normalizeDeviceLabel } from './recovery/device';
import { PASS_ALPHABET, formatPassCode, isCompletePassCode, normalizePassCode } from './recovery/pass';
import {
  checkQuestions, generateWords, keyQrPayload, normalizeWords, resolveWord, sampleIndices, suggestWords, wordOnEnter, wordsFromFragment,
  wordsToKeyHash,
} from './recovery/words';

describe('two keys', () => {
  it('opens in exactly one of sixteen cases', () => {
    const open: string[] = [];
    for (let n = 0; n < 16; n++) {
      const [mine, theirs, paired, together] = [8, 4, 2, 1].map((bit) => (n & bit) !== 0);
      if (computeActive({ mine, theirs, paired, together })) open.push(n.toString(2));
    }
    expect(open).toEqual(['1111']);
  });

  it('offers "let them know" once per on-period and at most every 30 days', () => {
    const at = 1_000_000_000_000;
    const base = { mine: true, active: false, partnerExists: true, onAt: at, notice: null, nowMs: at };
    expect(canLetThemKnow(base)).toBe(true);
    expect(canLetThemKnow({ ...base, mine: false })).toBe(false);
    expect(canLetThemKnow({ ...base, active: true })).toBe(false);
    expect(canLetThemKnow({ ...base, partnerExists: false })).toBe(false);
    // already sent in this on-period: never again, however long it lasts
    expect(canLetThemKnow({ ...base, notice: { at, forOnAt: at }, nowMs: at + 10 * LET_THEM_KNOW_GAP_MS })).toBe(false);
    // a new on-period, but too soon after the last one, then late enough
    const again = { ...base, onAt: at + 5, notice: { at, forOnAt: at } };
    expect(canLetThemKnow({ ...again, nowMs: at + LET_THEM_KNOW_GAP_MS - 1 })).toBe(false);
    expect(canLetThemKnow({ ...again, nowMs: at + LET_THEM_KNOW_GAP_MS })).toBe(true);
  });

  it('describes a row by my key and whether it is open', () => {
    expect(rowState({ mine: false, active: false, partnerExists: true })).toBe('off');
    expect(rowState({ mine: true, active: false, partnerExists: true })).toBe('waiting');
    expect(rowState({ mine: true, active: true, partnerExists: true })).toBe('open');
    expect(rowState({ mine: true, active: false, partnerExists: false })).toBe('solo');
  });
});

describe('share levels', () => {
  it('takes the stricter of my level and the item dial, for every combination', () => {
    for (const mine of SHARE_ORDER) {
      for (const item of [undefined, ...SHARE_ORDER]) {
        const want = SHARE_ORDER[Math.min(SHARE_ORDER.indexOf(mine), item ? SHARE_ORDER.indexOf(item) : 2)];
        expect(effectiveFrom(mine, item)).toBe(want);
        if (item) expect(minLevel(item, mine)).toBe(want);
        const got = pickVariant(want, { full: 'F', summary: () => 'S' });
        expect(got).toBe({ private: null, summary: 'S', full: 'F' }[want]);
      }
    }
    expect(pickVariant('summary', { full: 'F' })).toBeNull();
  });

  it('is private for every topic until loaded, then the default', () => {
    for (const topic of TOPICS) {
      expect(levelOf(null, topic)).toBe('private');
      expect(levelOf({}, topic)).toBe(DEFAULT_LEVELS[topic]);
      for (const level of SHARE_ORDER) expect(levelOf({ [topic]: level }, topic)).toBe(level);
    }
    expect(DEFAULT_LEVELS).toEqual({ mood: 'summary', goals: 'summary', journal: 'private', play: 'full', presence: 'full', purchases: 'summary' });
  });

  it('ignores stored rubbish and notices when a level goes down', () => {
    expect(sanitizeLevels({ mood: 'full', goals: 'loud', other: 'full', play: 3 })).toEqual({ mood: 'full' });
    expect(sanitizeLevels('x')).toEqual({});
    expect([isLowered('full', 'summary'), isLowered('summary', 'full'), isLowered('full', 'full')]).toEqual([true, false, false]);
  });

  it('shapes presence', () => {
    const raw = { area: 'in the Cove', live: false };
    const out = SHARE_ORDER.map((l) => shapePresenceFor(presenceDetailFor(l), raw));
    expect(out).toEqual([{ here: false }, { here: true }, { here: true, area: 'in the Cove' }]);
    expect(shapePresenceFor('napping', { area: 'in the Cove', live: true })).toEqual({ here: true });
    expect(shapePresenceFor('area', {})).toEqual({ here: true });
  });
});

describe('Raft key words', () => {
  it('normalises however people type them', () => {
    const want = ['kelp', 'pebble', 'quilt'];
    for (const s of ['kelp pebble quilt', ' KELP-pebble,\n quilt ', 'kelp – pebble — quilt', 'ｋｅｌｐ\tpebble quilt']) {
      expect(normalizeWords(s)).toEqual(want);
    }
  });

  it('hashes to a fixed vector', async () => {
    // Python: hashlib.pbkdf2_hmac('sha256', b'kelp pebble quilt ember willow biscuit', b'otterhalf.raftkey.v1', 150000)
    expect(await wordsToKeyHash(['Kelp', 'pebble', 'quilt', 'ember', 'willow', 'biscuit'])).toBe('3ac6eb9c4b7b6aa7cc5bad1cbe64d6934725aaebf1105b0d910ac8e886ace876');
  });

  it('samples without modulo bias: values past the last whole multiple are thrown away', () => {
    const feed = [65535, 65000, 999, 1000, 64999, 7];
    let calls = 0;
    const fill = (into: Uint16Array) => { calls++; into.fill(65535); into.set(feed.slice(0, into.length)); };
    // 65,000 is the largest multiple of 1,000 that fits, so 65,535 and 65,000 are rejected
    expect(sampleIndices(4, 1000, fill)).toEqual([999, 0, 999, 7]);
    expect(calls).toBe(1);
    // 1,024 divides 65,536: nothing is thrown away
    expect(sampleIndices(2, 1024, (into) => void into.fill(65535))).toEqual([1023, 1023]);
    expect(() => sampleIndices(1, 0)).toThrow(RangeError);
  });

  it('draws six words from the list, spread over all of it', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 600; i++) {
      const words = generateWords(KEYWORDS);
      expect(words).toHaveLength(6);
      for (const w of words) seen.add(w);
    }
    // 3,600 draws from 1,024: about 994 different words expected
    expect(seen.size).toBeGreaterThan(940);
    expect([...seen].every((w) => KEYWORDS.includes(w))).toBe(true);
  });

  it('suggests after two letters and resolves four', () => {
    expect(suggestWords('p', KEYWORDS)).toEqual([]);
    const some = suggestWords('pe', KEYWORDS);
    expect(some.length).toBeGreaterThan(0);
    expect(some.length).toBeLessThanOrEqual(4);
    expect(some.every((w) => w.startsWith('pe'))).toBe(true);
    for (const w of KEYWORDS) expect(resolveWord(w.slice(0, 4), KEYWORDS)).toBe(w);
    expect(resolveWord('zzzz', KEYWORDS)).toBeNull();
  });

  it('keeps every whole word as it is on Enter, and finishes a beginning', () => {
    for (const w of KEYWORDS) expect(wordOnEnter(w, KEYWORDS)).toBe(w); // 'map' is not 'maple'
    for (const w of KEYWORDS) expect(wordOnEnter(w.slice(0, 4), KEYWORDS)).toBe(w);
    expect(wordOnEnter('mapl', KEYWORDS)).toBe('maple');
    expect(wordOnEnter('zzzz', KEYWORDS)).toBe('zzzz');
    expect(wordOnEnter('', KEYWORDS)).toBe('');
  });

  it('puts the words in the fragment and reads them back', () => {
    const words = generateWords(KEYWORDS);
    const url = keyQrPayload('https://example.test/', words);
    expect(url).toBe(`https://example.test/aboard#k=${words.join('-')}`);
    expect(wordsFromFragment(new URL(url).hash)).toEqual(words);
    expect(wordsFromFragment('#k=only-three-words')).toBeNull();
    expect(wordsFromFragment('')).toBeNull();
  });

  it('asks about two different positions with four choices each', () => {
    const words = KEYWORDS.slice(0, 6);
    let n = 0;
    const qs = checkQuestions(words, KEYWORDS, (size) => (n += 7) % size);
    expect(new Set(qs.map((q) => q.position)).size).toBe(2);
    for (const q of qs) {
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices.filter((c) => words.includes(c))).toEqual([words[q.position]]);
    }
  });
});

describe('boarding pass codes', () => {
  it('forgives spacing and case, and flags letters that are never used', () => {
    expect(PASS_ALPHABET).toHaveLength(30);
    expect(normalizePassCode('k7qm · 2xwd')).toEqual({ code: 'K7QM2XWD', ok: true });
    for (const ch of '01ILOU') expect(normalizePassCode(`K7${ch}`).ok).toBe(false);
    expect([isCompletePassCode('K7QM 2XWD'), isCompletePassCode('K7QM 2XW'), isCompletePassCode('K7QM 2XWDD')]).toEqual([true, false, false]);
    expect([formatPassCode('K7QM2XWD'), formatPassCode('k7qm2xwd', 'plain'), formatPassCode('K7Q')]).toEqual(['K7QM · 2XWD', 'K7QM 2XWD', 'K7Q']);
  });
});

describe('devices', () => {
  const chrome = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0';
  it.each([
    ['iphone', 5, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1'],
    ['iphone', 5, 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'],
    ['ipad', 5, 'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 Version/12.1 Mobile/15E148 Safari/604.1'],
    ['ipad', 5, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15'],
    ['computer', 0, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15'],
    ['android-phone', 5, `Mozilla/5.0 (Linux; Android 16; Pixel 9) ${chrome} Mobile Safari/537.36`],
    ['android-phone', 5, 'Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0'],
    ['android-tablet', 10, `Mozilla/5.0 (Linux; Android 15; SM-X710) ${chrome} Safari/537.36`],
    ['computer', 0, `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome} Safari/537.36`],
    ['computer', 10, `Mozilla/5.0 (X11; Linux x86_64) ${chrome} Safari/537.36`],
  ] as const)('reads %s (%i touch points)', (kind, touch, ua) => {
    expect(deviceKindFromUA(ua, touch)).toBe(kind);
  });

  it('cleans labels by whole characters', () => {
    expect(normalizeDeviceLabel('  My   phone ')).toBe('My phone');
    expect(normalizeDeviceLabel('   ')).toBeNull();
    expect(Array.from(normalizeDeviceLabel('🦦'.repeat(30)) ?? '')).toHaveLength(20);
  });

  it('never strands anyone, and drops the phone used longest ago', () => {
    expect(canRemoveThisDevice({ hasRaftKey: false, otherDevices: 0, partnerMayIssue: false })).toBe(false);
    expect(canRemoveThisDevice({ hasRaftKey: true, otherDevices: 0, partnerMayIssue: false })).toBe(true);
    expect(canRemoveThisDevice({ hasRaftKey: false, otherDevices: 1, partnerMayIssue: false })).toBe(true);
    expect(canRemoveThisDevice({ hasRaftKey: false, otherDevices: 0, partnerMayIssue: true })).toBe(true);
    const list = [{ id: 'a', lastSeenAt: 5 }, { id: 'b', lastSeenAt: 2 }, { id: 'c', lastSeenAt: 9 }];
    expect(deviceToDrop(list)).toBeNull();
    expect(deviceToDrop([...list, { id: 'd', lastSeenAt: 3 }])?.id).toBe('b');
  });
});

describe('Raft life', () => {
  it('reads anything unfamiliar as together', () => {
    const gone = { state: 'winding-down', leftBy: 'a', leftAt: 1, purgeAt: 2 };
    expect(readLife({ v: 1, ...gone })).toEqual(gone);
    for (const raw of [undefined, null, 'x', {}, { state: 'winding-down' }, { v: 1, state: 'together' }]) {
      expect(readLife(raw)).toEqual({ state: 'together' });
    }
  });
});
