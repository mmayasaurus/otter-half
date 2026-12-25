import { describe, expect, it } from 'vitest';
import { giftsFor, openHintCore, sendHintCore } from './hints';
import { pair, solo, type FakePhone } from './testing/fake-io';

const M = 'word-tide-table';
const K = '2026-12-25';
const gifts = (phone: FakePhone) => giftsFor(phone.db.list(`${M}.hints`), K);

describe('hint gifts', () => {
  it('travel wrapped, with one notice per puzzle, and open once', async () => {
    const { raft, robin, sam } = pair();
    const id = await sendHintCore(robin, M, K, 'letter', { at: 2, letter: 'E' }, { note: '  you know\nthis one ' });
    raft.clock += 10;
    await sendHintCore(robin, M, K, 'letter', { at: 3, letter: 'L' });
    expect(gifts(sam)).toHaveLength(2);
    expect(gifts(sam)[0]).toMatchObject({ id, from: 'm_robin', to: 'm_sam', kind: 'letter', payload: { at: 2, letter: 'E' }, note: 'you know this one' });
    expect(new Set(robin.platform.notices.map((n) => n.key))).toEqual(new Set([`${M}:hint:${K}:m_sam`]));
    expect(robin.platform.notices[0]).toMatchObject({ kind: 'gift', title: 'A hint washed up' });

    await openHintCore(sam, M, id);
    const openedAt = gifts(sam)[0].openedAt;
    expect(openedAt).toBe(raft.clock);
    expect(sam.platform.cleared).toEqual([]); // one gift is still wrapped
    raft.clock += 500;
    await openHintCore(sam, M, id);
    expect(gifts(robin)[0].openedAt).toBe(openedAt);
    await openHintCore(sam, M, gifts(sam)[1].id);
    expect(sam.platform.cleared).toEqual([`${M}:hint:${K}:m_sam`]);
  });

  it('refuse the sender, unknown gifts and the sixth one', async () => {
    const { robin, sam } = pair();
    let id = '';
    for (let i = 0; i < 5; i++) id = await sendHintCore(robin, M, K, 'word', 'KELP');
    await expect(sendHintCore(robin, M, K, 'word', 'KELP')).rejects.toMatchObject({ code: 'limit' });
    await sendHintCore(robin, M, 'another', 'word', 'KELP');
    await sendHintCore(sam, M, K, 'word', 'KELP');
    await expect(openHintCore(robin, M, id)).rejects.toMatchObject({ code: 'forbidden' });
    await expect(openHintCore(sam, M, 'nope')).rejects.toMatchObject({ code: 'invalid' });
  });

  it('check their limits, and need a partner', async () => {
    const { robin } = pair();
    await expect(sendHintCore(robin, M, K, 'k'.repeat(25), 1)).rejects.toMatchObject({ code: 'invalid' });
    await expect(sendHintCore(robin, M, K, 'word', 'x'.repeat(1000))).rejects.toMatchObject({ code: 'too-large' });
    await expect(sendHintCore(robin, M, K, 'word', 'x', { note: 'x'.repeat(81) })).rejects.toMatchObject({ code: 'invalid' });
    await expect(sendHintCore(solo().robin, M, K, 'word', 'x')).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('can be sent offline', async () => {
    const { robin, sam } = pair();
    robin.online(false);
    await sendHintCore(robin, M, K, 'word', 'KELP');
    expect(gifts(sam)).toHaveLength(0);
    robin.online(true);
    expect(gifts(sam)).toHaveLength(1);
  });
});
