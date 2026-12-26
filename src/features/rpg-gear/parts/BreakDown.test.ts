import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ItemInstance } from '@/kits/rpg-engine';
import { rpg, RpgError } from '@/kits/rpg-save';
import { takeApart } from './BreakDown';

// the real `rpg` looks its methods up on a running app; the refusals and everything else stay the kit's own
vi.mock('@/kits/rpg-save', async (original) => ({ ...(await original<typeof import('@/kits/rpg-save')>()), rpg: { breakDown: vi.fn(), grant: vi.fn() } }));

const thing = (uid: string): ItemInstance => ({
  v: 1, uid, baseId: 'it-lucky-bailer', ilvl: 1, rarity: 0, plus: 0, stat: { id: 'power', value: 2 }, ownerId: 'm-a', foundBy: 'm-a', foundAt: 1,
});
const items = ['u1', 'u2', 'u3'].map(thing);
const gives = { mats: { 'spare-line': 2 } };
const go = (extraLine: boolean, onError = vi.fn()) => takeApart(items, { extraLine, me: 'm-a', onEach: () => undefined, onError });

describe('taking things apart', () => {
  afterEach(() => { vi.resetAllMocks(); });

  it('pays one more spare line each at Workbench 5, once per item, and shows the real total', async () => {
    vi.mocked(rpg.breakDown).mockResolvedValue(gives);
    const grant = vi.mocked(rpg.grant).mockResolvedValue({ duplicate: false, items: {} } as Awaited<ReturnType<typeof rpg.grant>>);
    expect(await go(true)).toMatchObject({ mats: { 'spare-line': 9 }, skipped: 0, stopped: false });
    expect(grant.mock.calls.map(([bundle, key, to]) => [bundle, key, to])).toEqual(
      ['u1', 'u2', 'u3'].map((uid) => [{ mats: { 'spare-line': 1 } }, `bench5.${uid}`, { to: 'm-a' }]),
    );
    grant.mockClear();
    expect((await go(false)).mats).toEqual({ 'spare-line': 6 });
    expect(grant).not.toHaveBeenCalled();
  });

  it('goes past what has left the bag, and stops when the signal does', async () => {
    const down = vi.mocked(rpg.breakDown).mockResolvedValue(gives).mockRejectedValueOnce(new RpgError('not-yours'));
    expect(await go(false)).toMatchObject({ gone: [{ uid: 'u2' }, { uid: 'u3' }], skipped: 1, stopped: false });
    down.mockReset().mockResolvedValueOnce(gives).mockRejectedValue(new RpgError('offline'));
    const onError = vi.fn();
    expect(await go(false, onError)).toMatchObject({ gone: [{ uid: 'u1' }], stopped: true });
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
