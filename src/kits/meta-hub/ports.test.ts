import { describe, expect, it, vi } from 'vitest';

const send = vi.fn(async () => 'x');
const resolve = vi.fn(async () => undefined);
let preview: { shells: number; leftToday: number } | null = null;
vi.mock('@/core/notify', () => ({ notify: { send, resolve }, useInbox: () => ({ waiting: [] }) }));
vi.mock('@/core/rewards', () => ({ rewards: { preview: () => preview } }));
const { firstGoShells, groupTurns, resolveInviteNotice, sendInviteNotice } = await import('./ports');

describe('ports', () => {
  it('sends a class-partner notice that never waits, and resolves it by tag', async () => {
    await sendInviteNotice({ featureId: 'word-x', icon: '🐚', title: 'T', body: 'B', link: '/hub?sheet=word-x' });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'partner', cls: 'partner', kind: 'hub.invite', actionable: false, tag: 'hub.invite:word-x' }));
    await resolveInviteNotice('word-x');
    expect(resolve).toHaveBeenLastCalledWith('hub.invite:word-x', { for: 'me' });
    await resolveInviteNotice('word-x', 'both');
    expect(resolve).toHaveBeenLastCalledWith('hub.invite:word-x', { for: 'both' });
  });
  it('groups my waiting turns by feature and ignores gifts and notes', () => {
    const n = (moduleId: string, cls: string, link: string) => ({ moduleId, cls, link }) as never;
    const waiting = [n('word-x', 'turn', '/f/word-x/m/2'), n('us-y', 'partner', '/f/us-y'), n('table-z', 'turn', '/f/table-z'), n('word-x', 'turn', '/f/word-x/m/1')];
    expect(groupTurns(waiting)).toEqual([
      { featureId: 'word-x', count: 2, link: '/f/word-x/m/2' },
      { featureId: 'table-z', count: 1, link: '/f/table-z' },
    ]);
    expect(groupTurns(waiting)).toBe(groupTurns(waiting));
  });
  it('promises first-go Shells only while there are some to give', () => {
    expect(firstGoShells()).toBe(0);
    preview = { shells: 20, leftToday: 1 };
    expect(firstGoShells()).toBe(20);
    preview = { shells: 20, leftToday: 0 };
    expect(firstGoShells()).toBe(0);
  });
});
