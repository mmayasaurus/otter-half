import { describe, expect, it } from 'vitest';
import { finishMailCore, nextMailStatus, openMailCore, readAll, recallMailCore, revealSecretCore, secretOfCore, sendMailCore, sweepMailCore } from './mail';
import { pair, solo, type FakePhone } from './testing/fake-io';
import type { MailStatus, PuzzleMail } from './types';

const M = 'word-pocket';
const all = (phone: FakePhone): PuzzleMail<{ grid: string }>[] => readAll(phone.db.list(`${M}.mail`), phone.db.list(`${M}.mail-secret`));
const secret = (phone: FakePhone, id: string) => secretOfCore<string>(phone.db.get(`${M}.mail-secret`, id));
const draft = { kind: 'hunt', title: ' For  you ', pub: { grid: 'ABC' }, secret: 'I love the way you spell' };

describe('nextMailStatus', () => {
  it('covers every status, action and actor', () => {
    const table: Record<MailStatus, [MailStatus | null, MailStatus | null, MailStatus | null]> = {
      sent: ['opened', 'solved', 'gave-up'], opened: [null, 'solved', 'gave-up'], solved: [null, null, null], 'gave-up': [null, null, null],
    };
    for (const [status, results] of Object.entries(table) as [MailStatus, (MailStatus | null)[]][]) {
      (['open', 'solve', 'give-up'] as const).forEach((action, i) => {
        expect(nextMailStatus(status, action, 'recipient'), `${status} ${action}`).toBe(results[i]);
        expect(nextMailStatus(status, action, 'author')).toBeNull();
      });
    }
  });
});

describe('puzzle mail', () => {
  it('keeps the secret until the recipient has finished and the author’s phone has swept', async () => {
    const { raft, robin, sam } = pair();
    const id = await sendMailCore(robin, M, draft);
    expect(all(sam)).toEqual([{ id, from: 'm_robin', to: 'm_sam', kind: 'hunt', title: 'For you', pub: { grid: 'ABC' }, status: 'sent', hasSecret: true, revealOn: 'finished', secretOpen: false, sentAt: raft.clock }]);
    expect(robin.platform.notices).toEqual([expect.objectContaining({ key: `${M}:mail:${id}:m_sam`, kind: 'gift' })]);
    expect(secret(robin, id)).toBe(draft.secret);
    expect(secret(sam, id)).toBeNull();
    expect(await sweepMailCore(robin, M)).toBe(0);

    await openMailCore(sam, M, id);
    await openMailCore(sam, M, id);
    expect(sam.platform.cleared).toEqual([`${M}:mail:${id}:m_sam`]);
    expect(all(robin)[0].status).toBe('opened');

    await finishMailCore(sam, M, id, 'solved', { stars: 3 });
    expect(sam.platform.notices).toEqual([expect.objectContaining({ key: `${M}:maildone:${id}:m_robin`, title: 'Sam finished your puzzle' })]);
    expect(all(sam)[0]).toMatchObject({ status: 'solved', result: { stars: 3 }, secretOpen: false });
    expect(await sweepMailCore(sam, M)).toBe(0);
    expect(secret(sam, id)).toBeNull();

    expect(await sweepMailCore(robin, M)).toBe(1);
    expect(robin.platform.cleared).toEqual([`${M}:maildone:${id}:m_robin`]);
    expect(secret(sam, id)).toBe(draft.secret);
    expect(all(sam)[0].secretOpen).toBe(true);
    expect(await sweepMailCore(robin, M)).toBe(0);
  });

  it('keeps a solved-only secret closed after giving up', async () => {
    const { robin, sam } = pair();
    const id = await sendMailCore(robin, M, { ...draft, revealOn: 'solved' });
    await finishMailCore(sam, M, id, 'gave-up');
    expect(all(robin)[0]).toMatchObject({ status: 'gave-up', openedAt: expect.any(Number) });
    expect(sam.platform.notices).toHaveLength(0);
    expect(await sweepMailCore(robin, M)).toBe(0);
    expect(secret(sam, id)).toBeNull();
    await expect(finishMailCore(sam, M, id, 'solved')).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('can be sent and finished offline; a sweep offline waits for next time', async () => {
    const { robin, sam } = pair();
    robin.online(false);
    const id = await sendMailCore(robin, M, draft);
    robin.online(true);
    sam.online(false);
    await finishMailCore(sam, M, id, 'solved');
    sam.online(true);
    robin.online(false);
    expect(await sweepMailCore(robin, M)).toBe(0);
    await expect(revealSecretCore(robin, M, id)).rejects.toMatchObject({ name: 'OfflineError' });
    robin.online(true);
    await revealSecretCore(robin, M, id);
    expect(secret(sam, id)).toBe(draft.secret);
  });

  it('can be taken back until it is opened', async () => {
    const { raft, robin, sam } = pair();
    const first = await sendMailCore(robin, M, draft);
    await expect(recallMailCore(sam, M, first)).rejects.toMatchObject({ code: 'forbidden' });
    await recallMailCore(robin, M, first);
    expect(raft.docs.size).toBe(0);
    expect(robin.platform.cleared).toEqual([`${M}:mail:${first}:m_sam`]);

    const second = await sendMailCore(robin, M, draft);
    robin.receiving = false; // the opening has not reached the author yet
    await openMailCore(sam, M, second);
    await expect(recallMailCore(robin, M, second)).rejects.toMatchObject({ code: 'forbidden' });
    robin.receiving = true;
    robin.pull();
    await expect(recallMailCore(robin, M, second)).rejects.toMatchObject({ code: 'forbidden' });
    expect(all(sam)).toHaveLength(1);
  });

  it('needs the server to be taken back', async () => {
    const { robin } = pair();
    const id = await sendMailCore(robin, M, draft);
    robin.online(false);
    await expect(recallMailCore(robin, M, id)).rejects.toMatchObject({ name: 'OfflineError' });
    const unsent = await sendMailCore(robin, M, draft);
    await expect(recallMailCore(robin, M, unsent)).rejects.toMatchObject({ name: 'OfflineError' });
  });

  it('ignores and sweeps away what a late write onto recalled mail leaves behind', async () => {
    const { raft, robin, sam } = pair();
    const id = await sendMailCore(robin, M, { kind: 'hunt', pub: { grid: 'ABC' } });
    sam.online(false);
    await openMailCore(sam, M, id);
    await recallMailCore(robin, M, id);
    sam.online(true);
    expect(raft.docs.size).toBe(1);
    expect(all(robin)).toEqual([]);
    expect(all(sam)).toEqual([]);
    await sweepMailCore(sam, M);
    expect(raft.docs.size).toBe(0);
  });

  it('checks actors, limits and the partner', async () => {
    const { robin, sam } = pair();
    await expect(sendMailCore(robin, M, { ...draft, title: 'x'.repeat(61) })).rejects.toMatchObject({ code: 'invalid' });
    await expect(sendMailCore(robin, M, { ...draft, pub: 'x'.repeat(8000) })).rejects.toMatchObject({ code: 'too-large' });
    await expect(sendMailCore(robin, M, { ...draft, secret: 'x'.repeat(8000) })).rejects.toMatchObject({ code: 'too-large' });
    await expect(sendMailCore(solo().robin, M, draft)).rejects.toMatchObject({ code: 'forbidden' });
    const ids: string[] = [];
    for (let i = 0; i < 20; i++) ids.push(await sendMailCore(robin, M, draft));
    await expect(sendMailCore(robin, M, draft)).rejects.toMatchObject({ code: 'limit' });
    await expect(openMailCore(robin, M, ids[0])).rejects.toMatchObject({ code: 'forbidden' });
    await expect(finishMailCore(robin, M, ids[0], 'solved')).rejects.toMatchObject({ code: 'forbidden' });
    await expect(finishMailCore(sam, M, ids[0], 'solved', 'x'.repeat(1000))).rejects.toMatchObject({ code: 'too-large' });
    await finishMailCore(sam, M, ids[0], 'solved');
    await sendMailCore(robin, M, draft); // one was finished, so there is room again
  });
});
