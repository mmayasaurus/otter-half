import { describe, expect, it } from 'vitest';
import { clean, fnv, hash14, keepsakeId, markId, memberTag, reactionId, refKey, skyId, stampId, waveId } from './ids';

describe('ids', () => {
  it('cleans to the id-safe alphabet', () => {
    expect(clean('us-lists')).toBe('us-lists');
    expect(clean('groceries/oat milk')).toBe('groceries_oat_milk');
    expect(clean('2026-12.01JG')).toBe('2026-12_01JG');
    expect(clean('ß🦦')).toBe('___');
  });

  it('hashes with FNV-1a over UTF-16 units', () => {
    expect(fnv('', 0x811c9dc5)).toBe(0x811c9dc5);
    expect(fnv('a', 0x811c9dc5)).toBe(0xe40c292c);
    expect(hash14('otter')).toBe('19y4dgp18wuw2z');
    expect(hash14('otter')).toHaveLength(14);
    expect(memberTag('m_alpha')).toBe('17q8sej');
  });

  it('returns the golden ref keys', () => {
    expect(refKey({ module: 'us-calendar', kind: 'event', id: '01JG3Z8QK4' })).toBe('us-calendar.event.01JG3Z8QK4');
    expect(refKey({ module: 'us-lists', kind: 'item', id: 'groceries/oat milk' })).toBe('us-lists.item.h1potg2r1wxm2h5');
    expect(refKey({ module: 'us-chat', kind: 'msg', id: '2026-12.01JG3Z8QK4' })).toBe('us-chat.msg.h1mj23ew1rc24nq');
    expect(refKey({ module: 'us-memories', kind: 'page', id: 'x'.repeat(60) })).toBe('us-memories.page.h1xwe6oa1m7voh4');
  });

  it('ignores title and emoji', () => {
    const base = { module: 'us-dates', kind: 'idea', id: 'abc' };
    expect(refKey({ ...base, title: 'Picnic', emoji: '🧺' } as never)).toBe(refKey(base));
    expect(refKey({ ...base, title: 'Renamed' } as never)).toBe('us-dates.idea.abc');
  });

  it('never exceeds 56 characters and stays id-safe', () => {
    const samples = [
      { module: 'us-calendar', kind: 'event', id: 'a'.repeat(200) },
      { module: 'm'.repeat(80), kind: 'k'.repeat(80), id: 'i' },
      { module: 'arcade-something-very-long-indeed', kind: 'a kind with spaces', id: '🦦🦦🦦' },
      { module: 'us-chat', kind: 'msg', id: '' },
      { module: 'a', kind: 'b', id: 'c'.repeat(52) },
      { module: 'a', kind: 'b', id: 'c'.repeat(53) },
    ];
    for (const s of samples) {
      const key = refKey(s);
      expect(key.length).toBeLessThanOrEqual(56);
      expect(key).toMatch(/^[A-Za-z0-9._-]+$/);
    }
    expect(refKey({ module: 'a', kind: 'b', id: 'c'.repeat(52) })).toHaveLength(56);
    expect(refKey({ module: 'a', kind: 'b', id: 'c'.repeat(53) })).toMatch(/^a\.b\.h[0-9a-z]{14}$/);
  });

  it('gives distinct keys to ids that clean to the same string', () => {
    const slash = refKey({ module: 'us-lists', kind: 'item', id: 'a/b' });
    const under = refKey({ module: 'us-lists', kind: 'item', id: 'a_b' });
    const space = refKey({ module: 'us-lists', kind: 'item', id: 'a b' });
    expect(under).toBe('us-lists.item.a_b');
    expect(slash).not.toBe(under);
    expect(space).not.toBe(slash);
  });

  it('resolves a member-tag collision for the greater id only', () => {
    expect(memberTag('m_alpha', 'm_beta')).toBe('17q8sej');
    expect(memberTag('m_beta', 'm_alpha')).not.toBe('17q8sej');
    // a forced collision: same id string on both sides is not a collision
    expect(memberTag('same', 'same')).toBe(memberTag('same'));
  });

  it('builds the derived document ids', () => {
    const ref = { module: 'us-dates', kind: 'idea', id: 'abc' };
    expect(keepsakeId(ref)).toBe('k.us-dates.idea.abc');
    expect(reactionId(ref, '17q8sej')).toBe('us-dates.idea.abc.17q8sej');
    expect(stampId(ref, '17q8sej')).toBe('s.us-dates.idea.abc.17q8sej');
    expect(waveId('17q8sej', '2026-12-25', 2)).toBe('w.17q8sej.2026-12-25.2');
    expect(skyId('m:alpha')).toBe('m_alpha');
    const mark = markId('question.pair', '2026-12-25');
    expect(mark).toMatch(/^m\.question_pair\.[0-9a-z]{14}$/);
    expect(markId('question.pair', '2026-12-25')).toBe(mark);
    expect(markId('question.pair', '2026-12-26')).not.toBe(mark);
    // the longest ids still fit the platform's 80-char limit
    const long = { module: 'm'.repeat(80), kind: 'k'.repeat(80), id: 'x' };
    expect(stampId(long, '17q8sej').length).toBeLessThanOrEqual(80);
    expect(markId('k'.repeat(90), 'x').length).toBeLessThanOrEqual(80);
  });
});
