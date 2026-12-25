// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as kit from '../index';
import { CATALOG, ItemArt, ItemCard, PocketTray, PriceTag, RarityDot, itemName } from '../index';
import { localStamp } from '../ui/GiftSheet';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const show = async (node: ReactNode): Promise<HTMLDivElement> => { await act(async () => root.render(node)); return host; };

describe('ItemArt', () => {
  it('draws every item in every tint at 40 and 160 px, with a name and no errors', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const bundle = renderToStaticMarkup(<ItemArt itemId="no-such-thing" decorative />).replace(/gk[A-Za-z0-9_]+/g, '');
    for (const d of Object.values(CATALOG)) {
      for (const v of [undefined, ...(d.variants ?? []).map((x) => x.id)]) {
        for (const size of [40, 160]) {
          const html = renderToStaticMarkup(<ItemArt itemId={d.id} size={size} {...(v ? { variant: v } : {})} />);
          const label = `aria-label="${itemName(d.id, v).replace(/'/g, '&#x27;')}"`;
          expect(html, d.id).toContain(label);
          expect(html, d.id).toMatch(/<(path|rect|circle|ellipse)/);
          expect(html, d.id).not.toMatch(/NaN|undefined/);
        }
        expect(renderToStaticMarkup(<ItemArt itemId={d.id} size={64} decorative {...(v ? { variant: v } : {})} />).replace(/gk[A-Za-z0-9_]+/g, ''), d.id).not.toBe(bundle);
      }
    }
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  }, 60_000); // several hundred drawings on a shared machine
  it('hides itself when decorative and names a wrapped something when unknown', () => {
    expect(renderToStaticMarkup(<ItemArt itemId="decor-fog-bell" decorative />)).toContain('aria-hidden="true"');
    expect(renderToStaticMarkup(<ItemArt itemId="toString" />)).toContain('A wrapped something');
  });
  it('changes with tint and meta', () => {
    const html = (n: ReactNode) => renderToStaticMarkup(n);
    expect(html(<ItemArt itemId="decor-anemone-cushion" />)).not.toBe(html(<ItemArt itemId="decor-anemone-cushion" variant="storm" />));
    expect(html(<ItemArt itemId="blanket-loom" meta={{ seed: 'a' }} />)).not.toBe(html(<ItemArt itemId="blanket-loom" meta={{ seed: 'b' }} />));
    expect(html(<ItemArt itemId="stone-drum" />)).not.toBe(html(<ItemArt itemId="stone-drum" meta={{ wear: 3 }} />));
  });
});

describe('cards and tags', () => {
  it('is one button when it can be pressed, and none when it cannot', async () => {
    const press = vi.fn();
    const el = await show(<ItemCard itemId="hat-limpet" owned wished onPress={press} footer={<PriceTag price={{ shells: 45 }} affordable={false} />} />);
    const buttons = el.querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.textContent).toMatch(/Yours/);
    expect(buttons[0]?.textContent).toMatch(/On the wish list/);
    expect(buttons[0]?.textContent).toMatch(/need 45 more/);
    expect(buttons[0]?.textContent).toMatch(/Common/);
    await act(async () => buttons[0]?.click());
    expect(press).toHaveBeenCalledOnce();
    await show(<ItemCard itemId="hat-limpet" owned="From you" layout="row" />);
    expect(el.querySelectorAll('button')).toHaveLength(0);
    expect(el.textContent).toContain('From you');
  });
  it('gives every rarity its own shape and word', () => {
    const all = (['common', 'uncommon', 'rare', 'treasure'] as const).map((r) => renderToStaticMarkup(<RarityDot rarity={r} label />));
    expect(new Set(all.map((h) => /d="([^"]+)"/.exec(h)?.[1])).size).toBe(4);
    expect(all[3]).toContain('Treasure');
  });
  it('shows no price for what has none', async () => {
    expect((await show(<PriceTag price={{}} />)).textContent).toBe('');
  });
  it('is quiet when the pocket is empty', async () => {
    expect((await show(<PocketTray />)).querySelectorAll('button, ul, p')).toHaveLength(0);
    expect((await show(<PocketTray emptyHint />)).textContent).toContain("Pocket's empty.");
  });
});

describe('public surface', () => {
  it('exports everything the spec promises', () => {
    const names = ['CATALOG', 'SETS', 'getItem', 'findItems', 'pearlShelf', 'itemName', 'priceOf', 'STARTER_KIT', 'DEFAULT_WRAP', 'PRICE_BANDS',
      'goodsReady', 'useGoodsReady', 'useInventory', 'getOwned', 'owns', 'useOwnership', 'groupByItem', 'useSetProgress', 'grantItem', 'pickUnowned',
      'setMeta', 'markInUse', 'ensureStarterKit', 'showItemToast', 'purchase', 'usePearlMode', 'useAsks', 'answerAsk', 'withdrawAsk', 'GoodsError',
      'sendGift', 'useGiftable', 'useStash', 'unstash', 'giftsLeftToday', 'usePocket', 'openGift', 'thankGift', 'useRainyDayRelease', 'useWishes',
      'toggleWish', 'dailyStall', 'useStallOwnership', 'stallCutoff', 'useDailyStall', 'ItemArt', 'ItemCard', 'PriceTag', 'RarityDot', 'WishButton',
      'BuySheet', 'GiftSheet', 'PocketTray', 'GiftReveal', 'AskCard', 'playItemSound'];
    for (const n of names) expect((kit as Record<string, unknown>)[n], n).toBeDefined();
  });
  it('refuses politely without a session', async () => {
    await expect(kit.goodsReady()).rejects.toThrow();
    expect(kit.owns('hat-limpet')).toBe(false);
    expect(kit.giftsLeftToday()).toBe(0);
  });
  it('speaks datetime-local in the phone’s own time', () => {
    expect(localStamp(new Date(2026, 2, 7, 9, 5).getTime())).toBe('2026-03-07T09:05');
  });
});
