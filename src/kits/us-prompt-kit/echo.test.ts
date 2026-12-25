import { describe, expect, it } from 'vitest';
import { addDays } from './days';
import type { EchoContext } from './echo';
import { pickEchoFrom } from './echo';
import { DAY, NOW, prompt } from './fixtures';
import type { Prompt } from './types';

const today = '2026-12-25';
const ctx: EchoContext = { now: NOW, seen: {}, retired: [], topicsOn: ['home'], mutes: [], getPrompt: () => undefined };
const src = (id: string, ago: number, over: Partial<Prompt> = {}) => ({
  promptId: id, day: addDays(today, -ago), prompt: prompt(id, { echoable: true, ...over }),
});

describe('pickEcho', () => {
  it('needs 180 days', () => {
    expect(pickEchoFrom([src('a', 179)], today, 's', ctx)).toBeNull();
    expect(pickEchoFrom([src('a', 180)], today, 's', ctx)?.promptId).toBe('a');
  });
  it('excludes heavy, unmarked, retired, closed, muted and recently echoed prompts', () => {
    expect(pickEchoFrom([src('a', 300, { depth: 3 })], today, 's', ctx)).toBeNull();
    expect(pickEchoFrom([src('a', 300, { echoable: false })], today, 's', ctx)).toBeNull();
    expect(pickEchoFrom([src('a', 300)], today, 's', { ...ctx, retired: ['a'] })).toBeNull();
    expect(pickEchoFrom([src('a', 300, { topics: ['money'] })], today, 's', ctx)).toBeNull();
    expect(pickEchoFrom([src('a', 300, { topics: ['home'] })], today, 's', { ...ctx, mutes: ['home'] })).toBeNull();
    const seen = (ago: number) => ({ 'echo.a': { at: NOW - ago * DAY, kind: 'shown' as const } });
    expect(pickEchoFrom([src('a', 900)], today, 's', { ...ctx, seen: seen(399) })).toBeNull();
    expect(pickEchoFrom([src('a', 900)], today, 's', { ...ctx, seen: seen(400) })).not.toBeNull();
  });
  it('counts only the latest answer to a prompt', () => {
    expect(pickEchoFrom([src('a', 500), src('a', 20)], today, 's', ctx)).toBeNull();
  });
  it('chooses among the oldest ten, the same way every time', () => {
    const list = Array.from({ length: 30 }, (_, i) => src(`p${String(i).padStart(2, '0')}`, 200 + i));
    const seenIds = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const a = pickEchoFrom(list, today, `s${i}`, ctx)!;
      expect(pickEchoFrom(list.slice().reverse(), today, `s${i}`, ctx)).toEqual(a);
      seenIds.add(a.promptId);
    }
    expect([...seenIds].sort()).toEqual(list.slice(20).map((x) => x.promptId));
  });
  it('looks the prompt up when the source carries none, and shrugs at junk', () => {
    expect(pickEchoFrom([{ promptId: 'z', day: '2026-01-01' }], today, 's', { ...ctx, getPrompt: () => prompt('z', { echoable: true }) })).not.toBeNull();
    expect(pickEchoFrom([{ promptId: 'z', day: '2026-01-01' }, { promptId: 'q', day: 'later' }], today, 's', ctx)).toBeNull();
  });
});
