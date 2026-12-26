// @vitest-environment happy-dom
// The gifts this kit hands out exist in the Goods Kit, and arrive there.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG, grantItem } from '@/kits/pet-goods-kit';
import { GIFTS } from '../content/gifts';
import { WELCOME_ITEMS, giveWelcomeItem } from '../live/gifts';

vi.mock('@/kits/pet-goods-kit', async (original) => ({ ...(await original<object>()), grantItem: vi.fn(async () => ({})) }));
const granted = vi.mocked(grantItem);
beforeEach(() => granted.mockClear());

describe('welcome gifts in the Cove', () => {
  it.each([...GIFTS.map((g) => g.id), 'meta.charm.raft-key'])('%s has an item that is only given', (ref) => {
    expect(CATALOG[WELCOME_ITEMS[ref] ?? '']?.sources).toEqual(['welcome']);
  });
  it('is handed to the member without a word where our screen shows it, and with one elsewhere', async () => {
    window.history.replaceState(null, '', '/welcome/aboard');
    await giveWelcomeItem('gift.tin-kettle', 'bo');
    window.history.replaceState(null, '', '/');
    await giveWelcomeItem('gift.tin-kettle', 'bo');
    expect(granted.mock.calls).toEqual([
      ['decor-tin-kettle', { to: 'bo', via: 'welcome', quiet: true }], ['decor-tin-kettle', { to: 'bo', via: 'welcome', quiet: false }],
    ]);
  });
  it('is not taken for given when this app does not know it', async () => {
    await expect(giveWelcomeItem('gift.from-next-year', 'bo')).rejects.toThrow('gift.from-next-year');
    expect(granted).not.toHaveBeenCalled();
  });
});
