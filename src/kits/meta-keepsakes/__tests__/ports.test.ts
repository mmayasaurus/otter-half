import { afterEach, describe, expect, it, vi } from 'vitest';
import { rewards } from '@/core/services';
import { OfflineError } from '@/core/sdk';
import { appPorts } from '../ports';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the real payments', () => {
  const receipt = { shells: 25, pearls: 0, xp: 0, duplicate: false, capped: false, queued: false, levelUp: null };

  it('are keyed, outside the daily caps, told by the Logbook alone, and never carry Bond XP', async () => {
    const grant = vi.spyOn(rewards, 'grant').mockResolvedValue(receipt);
    expect(await appPorts.pay({ key: 'meta-keepsakes:k', reason: 'A stone', shells: 25 })).toEqual({ shells: 25, duplicate: false });
    expect(grant).toHaveBeenCalledWith({ feature: 'meta-keepsakes', reason: 'A stone', key: 'meta-keepsakes:k', uncapped: true, quiet: true, xp: 0, shells: 25 });
  });

  it('buy with a key and tell a short purse from a missing signal', async () => {
    const spend = vi.spyOn(rewards, 'spend').mockResolvedValueOnce(true).mockResolvedValueOnce(false).mockRejectedValueOnce(new OfflineError('no'));
    expect(await appPorts.spend(20, 'A half', 'b1')).toBe('ok');
    expect(spend).toHaveBeenCalledWith({ feature: 'meta-keepsakes', reason: 'A half', shells: 20, key: 'b1' });
    expect(await appPorts.spend(20, 'A half', 'b2')).toBe('insufficient');
    expect(await appPorts.spend(20, 'A half', 'b3')).toBe('offline');
  });

  it('give a price back through its receipt, not as a new grant', async () => {
    const [refund, grant] = [vi.spyOn(rewards, 'refund').mockResolvedValue(true), vi.spyOn(rewards, 'grant')];
    expect(await appPorts.refund('b1')).toBe(true);
    expect(refund).toHaveBeenCalledWith('b1');
    expect(grant).not.toHaveBeenCalled();
  });
});

describe('the day', () => {
  it('turns at four in the morning', () => {
    const at = (h: number): number => new Date(2027, 0, 5, h, 30).getTime();
    expect(appPorts.dayOf(at(3))).toBe('2027-01-04');
    expect(appPorts.dayOf(at(4))).toBe('2027-01-05');
  });
});
