import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('./testkit')).sdk);

import { streaks } from './streaks';
import { fake } from './testkit';

const DAY = 86_400_000;

beforeEach(() => fake.reset());

describe('streaks.mark', () => {
  it('is idempotent within a day and grows across days', async () => {
    expect(await streaks.mark('us-daily')).toMatchObject({ count: 1, doneToday: true, best: 1 });
    const writes = fake.batchCount();
    expect(await streaks.mark('us-daily')).toMatchObject({ count: 1, doneToday: true });
    expect(fake.batchCount()).toBe(writes);
    fake.advance(DAY);
    expect(streaks.get('us-daily')).toMatchObject({ count: 1, doneToday: false });
    expect(await streaks.mark('us-daily')).toMatchObject({ count: 2, doneToday: true });
  });

  it('forgives one missed day and lets go after two, without losing best', async () => {
    await streaks.mark('k');
    fake.advance(DAY);
    await streaks.mark('k');
    fake.advance(2 * DAY); // one day missed
    expect(streaks.get('k')).toMatchObject({ count: 2, resting: true });
    expect(await streaks.mark('k')).toMatchObject({ count: 3, resting: false });
    fake.advance(3 * DAY); // two days missed
    expect(streaks.get('k')).toMatchObject({ count: 0, best: 3 });
    expect(await streaks.mark('k')).toMatchObject({ count: 1, best: 3, total: 4 });
  });

  it('keeps keys and members apart', async () => {
    await streaks.mark('us-daily');
    await streaks.mark('pet-care');
    fake.signIn('B');
    expect(streaks.get('us-daily')).toMatchObject({ count: 0 });
    expect(streaks.get('us-daily', fake.A.id)).toMatchObject({ count: 1, doneToday: true });
    expect(fake.all('core.streaks')).toHaveLength(2);
  });

  it('accepts free-form keys', async () => {
    await streaks.mark('us-daily:question of the day / v2');
    expect(streaks.get('us-daily:question of the day / v2').count).toBe(1);
    await expect(streaks.mark('  ')).rejects.toThrow();
  });
});

describe('together streak', () => {
  it('counts a day only when both have marked it', async () => {
    await streaks.mark('us-daily');
    expect(streaks.together('us-daily')).toMatchObject({ count: 0, mine: true, theirs: false, doneToday: false });
    fake.signIn('B');
    expect(streaks.together('us-daily')).toMatchObject({ count: 0, mine: false, theirs: true });
    await streaks.mark('us-daily');
    expect(streaks.together('us-daily')).toMatchObject({ count: 1, mine: true, theirs: true, doneToday: true });
  });

  it('grows day by day and survives one missed day together', async () => {
    const bothMark = async (): Promise<void> => {
      fake.signIn('A');
      await streaks.mark('us-daily');
      fake.signIn('B');
      await streaks.mark('us-daily');
    };
    await bothMark();
    fake.advance(DAY);
    await bothMark();
    fake.advance(DAY);
    fake.signIn('A');
    await streaks.mark('us-daily'); // only A today
    expect(streaks.get('us-daily')).toMatchObject({ count: 3 });
    expect(streaks.together('us-daily')).toMatchObject({ count: 2, doneToday: false, mine: true, theirs: false });
    fake.advance(DAY);
    await bothMark();
    expect(streaks.together('us-daily')).toMatchObject({ count: 3, best: 3, doneToday: true });
  });

  it('catches up when both marked at the same moment', async () => {
    // Both phones marked before either saw the other's mark: nobody wrote the shared document.
    await streaks.mark('us-daily');
    fake.partnerWrote('core.streaks', fake.all('core.streaks')[0].id.replace(fake.A.id, fake.B.id), {
      key: 'us-daily',
      member: fake.B.id,
      count: 1,
      best: 1,
      total: 1,
      last: '2026-12-25',
      graceOn: null,
      recent: ['2026-12-25'],
    });
    expect(fake.all('core.streaks').some((d) => d.id.startsWith('both.'))).toBe(false);
    fake.sync();
    expect(streaks.together('us-daily')).toMatchObject({ count: 1, doneToday: true }); // derived straight away
    fake.advance(DAY);
    await streaks.mark('us-daily'); // the next mark writes it down
    const shared = fake.all<any>('core.streaks').find((d) => d.id.startsWith('both.'));
    expect(shared?.data).toMatchObject({ count: 1, last: '2026-12-25' });
  });

  it('stays at zero for someone without a partner', async () => {
    fake.signIn('solo');
    await streaks.mark('us-daily');
    expect(streaks.together('us-daily')).toMatchObject({ count: 0, mine: true, theirs: false });
    expect(fake.all('core.streaks')).toHaveLength(1);
  });
});
