import { describe, expect, it } from 'vitest';
import { HANDOFF_ROUTES, HANDOFF_TTL_MS, expiredDraftIds, pickDraft, routeMatches, sanitizeDraft, type HandoffDoc } from './handoffRules';
import type { UsRef } from './types';

const from: UsRef = { module: 'us-dates', kind: 'idea', id: 'i1', title: 'Night market', emoji: '🏮' };

describe('route table', () => {
  it('covers all seven actions', () => {
    expect(HANDOFF_ROUTES).toEqual({
      'new-event': { to: 'us-calendar', route: '/new' },
      'add-items': { to: 'us-lists', route: '/add' },
      'new-memory': { to: 'us-memories', route: '/new' },
      'new-pick': { to: 'us-picks', route: '/new' },
      compose: { to: 'us-chat', route: '/' },
      'new-note': { to: 'us-bottles', route: '/new' },
      'new-thanks': { to: 'us-jar', route: '/new' },
    });
    expect(HANDOFF_TTL_MS).toBe(600_000);
  });

  it('matches an action only with its own target', () => {
    expect(routeMatches('us-calendar', 'new-event')).toBe(true);
    expect(routeMatches('us-lists', 'new-event')).toBe(false);
    expect(routeMatches('us-jar', 'new-thanks')).toBe(true);
    expect(routeMatches('us-picks')).toBe(true);
  });
});

describe('sanitizeDraft', () => {
  it('truncates long strings and keeps the ref snapshot', () => {
    const d = sanitizeDraft({ to: 'us-calendar', action: 'new-event', draft: { title: 't'.repeat(300), minutes: 90.4, kind: 'date', day: '2026-12-31', from } });
    expect(d).toEqual({ title: 't'.repeat(120), minutes: 90, kind: 'date', day: '2026-12-31', from });
  });

  it('limits list entries and drops blanks', () => {
    const items = Array.from({ length: 140 }, (_, i) => `item ${i} ${'x'.repeat(200)}`);
    const d = sanitizeDraft({ to: 'us-lists', action: 'add-items', draft: { listKind: 'groceries', items: ['', '  ', ...items] } });
    expect((d.items as string[]).length).toBe(100);
    expect((d.items as string[]).every((s) => s.length <= 120)).toBe(true);
    expect(d.listKind).toBe('groceries');
    const pick = sanitizeDraft({ to: 'us-picks', action: 'new-pick', draft: { question: 'q'.repeat(130), options: ['Thai', 'Tacos'] } });
    expect(pick).toEqual({ question: 'q'.repeat(120), options: ['Thai', 'Tacos'] });
  });

  it('keeps at most six photos and 2,000 characters of text', () => {
    const mem = sanitizeDraft({ to: 'us-memories', action: 'new-memory', draft: { title: 'Beach', day: '2026-08-01', photos: ['1', '2', '3', '4', '5', '6', '7'] } });
    expect(mem.photos).toEqual(['1', '2', '3', '4', '5', '6']);
    expect((sanitizeDraft({ to: 'us-chat', action: 'compose', draft: { text: 'y'.repeat(2500), share: from } }).text as string).length).toBe(2000);
    expect(sanitizeDraft({ to: 'us-bottles', action: 'new-note', draft: { label: 'l'.repeat(150) } })).toEqual({ label: 'l'.repeat(120) });
  });

  it('drops unknown keys and passes the thanks draft through', () => {
    const d = sanitizeDraft({ to: 'us-jar', action: 'new-thanks', draft: { to: 'b', about: from, current: 'noticed', extra: 1 } as never });
    expect(d).toEqual({ to: 'b', about: from, current: 'noticed' });
  });
});

describe('expiry filter', () => {
  const doc = (action: HandoffDoc['action'], at: number): HandoffDoc => ({ to: 'x', action, draft: { at }, at, expiresAt: at + HANDOFF_TTL_MS });
  const rows = [
    { id: '1', data: doc('new-event', 1000) }, { id: '2', data: doc('new-event', 5000) }, { id: '3', data: doc('new-pick', 9000) },
    { id: '4', data: null },
  ];

  it('returns the newest live draft for the action', () => {
    expect(pickDraft(rows, 'new-event', 6000)?.id).toBe('2');
    expect(pickDraft(rows, 'new-pick', 6000)?.id).toBe('3');
    expect(pickDraft(rows, 'compose', 6000)).toBeNull();
  });

  it('returns null after ten minutes', () => {
    expect(pickDraft(rows, 'new-event', 5000 + HANDOFF_TTL_MS - 1)?.id).toBe('2');
    expect(pickDraft(rows, 'new-event', 5000 + HANDOFF_TTL_MS)).toBeNull();
    expect(pickDraft(rows, 'new-event', 1000 + HANDOFF_TTL_MS)?.id).toBe('2');
  });

  it('lists expired drafts for housekeeping', () => {
    expect(expiredDraftIds(rows, 1000 + HANDOFF_TTL_MS)).toEqual(['1', '4']);
  });
});
