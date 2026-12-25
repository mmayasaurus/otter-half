import { describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => ({ session: { linkDevice: async () => ({ code: 'K7QM2XWD', expiresAt: 5 }) } }));

const { cleanLinkCode, linkAddress, showLinkCode } = await import('./linkCode');
const hooks = await import('./hooks');
const { NotAvailableError } = await import('./unavailable');

describe('link codes', () => {
  it('reads them however they are typed, pasted or scanned', () => {
    for (const typed of ['k7qm2xwd', 'K7QM-2XWD', ' k7qm · 2xwd ', 'https://raft.example/link/K7QM2XWD?x=1', '\uFF2B7QM2XWD']) {
      expect(cleanLinkCode(typed)).toBe('K7QM2XWD');
    }
    expect(cleanLinkCode('')).toBe('');
  });
  it('shows them in two groups of four, also while typing', () => {
    expect(showLinkCode('k7qm2xwd')).toBe('K7QM · 2XWD');
    expect(showLinkCode('k7qm')).toBe('K7QM');
    expect(showLinkCode('k7qm2')).toBe('K7QM · 2');
    expect(linkAddress('https://raft.example', 'K7QM-2XWD')).toBe('https://raft.example/link/K7QM2XWD');
  });
});

describe('what the platform cannot do yet', () => {
  it('answers "not available" and never pretends', async () => {
    const key = hooks.useRaftKey();
    expect([key.has, key.wordsOnThisPhone, key.qrPayload()]).toEqual([false, null, null]);
    expect(hooks.useRaftKeyStatus()).toEqual({ mine: false, theirs: false });
    expect(hooks.useBoardingPass()).toMatchObject({ allowed: false, current: null });
    expect(await hooks.useBoardingPass().issue()).toEqual({ ok: false, reason: 'not-allowed' });
    expect(hooks.useDevices().devices).toEqual([]);
    expect(await hooks.useRecoveryPrefs().setAllowPasses(true)).toBe(false);
    await expect(key.make()).rejects.toBeInstanceOf(NotAvailableError);
    await expect(hooks.useDevices().remove('x')).rejects.toBeInstanceOf(NotAvailableError);
    await expect(hooks.redeem({ kind: 'boarding-pass', code: 'K7QM2XWD' })).rejects.toBeInstanceOf(NotAvailableError);
  });
  it('links another device through the platform', async () => {
    expect(await hooks.linkAnotherDevice()).toEqual({ code: 'K7QM2XWD', expiresAt: 5 });
  });
});
