// @vitest-environment happy-dom
// The real screens, kits and services over one Raft in memory, looked at from both phones in turn.
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A, B, raft, sdk } from './testing/raft';

vi.mock('@/core/sdk', async () => (await import('./testing/raft')).sdk);
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => ({ id, name: id, category: 'party', status: 'ready', icon: '🎲' }),
  useFeatures: () => ({ features: [], loading: false }),
  useFeature: () => ({ feature: undefined, loading: false }),
  useShellRoute: () => ({ match: null, loading: false }),
}));
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// The test DOM trips over cancelled browser animations and never finishes an exit; what counts here is where things end up.
MotionGlobalConfig.skipAnimations = true;

const HOME = '/f/party-dare-share';
const DRAFTS = 'party-dare-share.drafts';
let root: Root | null = null;
const settle = (ms = 30): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
const text = (): string => document.body.textContent ?? '';
const path = (): string => window.location.pathname.replace(HOME, '') || '/';
async function until(what: () => unknown): Promise<void> {
  const end = Date.now() + 15_000;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up on ${what} at ${path()} with: ${text().slice(0, 900)}`);
    await settle(20);
  }
}
const sees = (words: string) => until(() => text().includes(words));
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  await settle(5);
  root = null;
  document.body.innerHTML = '';
}
async function open(who: typeof A | 'solo', sub = ''): Promise<void> {
  await close();
  raft.hold(who);
  raft.pass(1000);
  window.history.replaceState(null, '', HOME + sub);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><App /><UiRoot /></>));
  await settle();
}
/** As a screen reader has it: decoration is not part of a name. */
function nameOf(el: Element): string {
  const said = el.cloneNode(true) as Element;
  said.querySelectorAll('[aria-hidden=true]').forEach((deco) => deco.remove());
  return (el.getAttribute('aria-label') ?? said.textContent ?? '').trim();
}
const buttons = (name: string | RegExp): HTMLButtonElement[] =>
  [...document.querySelectorAll<HTMLButtonElement>('button, [role=radio]')].filter((b) => (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));
const usable = (b: HTMLButtonElement): boolean => !b.disabled && b.getAttribute('aria-disabled') !== 'true';
async function tap(name: string | RegExp): Promise<void> {
  await until(() => buttons(name).some(usable));
  await act(async () => buttons(name).find(usable)?.click());
  await settle();
}
async function write(value: string): Promise<void> {
  await until(() => document.querySelector('textarea'));
  const el = document.querySelector('textarea')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle();
}
const cardId = (): string | null => [...document.querySelectorAll('[data-card]')].at(-1)?.getAttribute('data-card') ?? null;
const heldCard = async (): Promise<string> => { await until(cardId); return cardId()!; };
const hold = (who: typeof A, game: string, card: Record<string, unknown>) =>
  act(async () => { await sdk.db.set(DRAFTS, `${game}.${who.id}`, { v: 1, bottle: false, setting: 'apart', ...card }, { private: true }); });
/** Whose finish has been paid and written down, over all games. */
const paid = (): string[] => raft.all('party-play-kit.finishes').flatMap((d) => Object.keys((d.data as { members: object }).members)).sort();
const matchId = (): string => /\/m\/([^/]+)/.exec(path())?.[1] ?? '';
const waiting = 'Card played. Nothing more to do here.';

beforeEach(() => { raft.reset(); });
afterEach(close);

describe('the table', () => {
  it('waits for a partner, and offers no game for one phone', async () => {
    await open('solo');
    await sees('A share or a dare?');
    expect(buttons('New game')).toHaveLength(0);
    expect(text()).not.toMatch(/one phone/i);
  });

  it('takes any number of passes and shows the partner none of them', async () => {
    await open(A, '/new');
    await tap(/^Share/);
    const cards = [await heldCard()];
    for (let i = 0; i < 6; i++) {
      const last = cards.at(-1);
      await tap('Pass');
      await until(() => cardId() !== null && cardId() !== last);
      cards.push(cardId()!);
    }
    expect(raft.all('party-dare-share.signals')).toHaveLength(0);
    await write('Whatever is in the kettle');
    await tap('Send');
    await sees(waiting);
    const game = matchId();
    expect(game).not.toBe('');
    expect(raft.all(DRAFTS)).toHaveLength(0);
    const kept = new Set(cards.slice(0, -1).filter((id) => id !== cards.at(-1)));
    // The deck kit's own tally of dealt cards is the one exception (README, Known gaps); it must not say whose they were.
    const tally = ['party-deck-kit.seen', 'party-deck-kit.cycles'];
    const mine = raft.readableBy(B).filter((d) => !tally.includes(d.coll));
    expect(JSON.stringify(raft.readableBy(B).filter((d) => tally.includes(d.coll)).map((d) => d.data))).not.toContain(A.id);
    for (const id of kept) expect(JSON.stringify(mine)).not.toContain(id);

    await open(B);
    await sees('Ready for you');
    await tap(/^Your card/);
    await sees('Whatever is in the kettle');
    expect(text()).toContain('Robin took a share');
    expect(document.querySelectorAll('[data-stamp]')).toHaveLength(3);
  });

  it('plays, stamps, wraps and pays once each', async () => {
    await open(A, '/new');
    await tap('Let the otter choose');
    await heldCard();
    await hold(A, 'new', { turn: 1, kind: 'dare', cardId: 'dsd-0007', pending: { config: { warm: false, cap: null } } });
    await sees('The rule: exactly six words.');
    await write('Only five words right here');
    expect(buttons('Send')[0]?.disabled).toBe(true);
    await write('Now there are six words here');
    await tap('Send');
    await sees(waiting);
    const game = matchId();

    await open(B, `/m/${game}`);
    await sees('Now there are six words here');
    await act(async () => document.querySelector<HTMLElement>('[data-stamp="funniest"]')?.click());
    await until(() => raft.all('party-dare-share.extras').length === 1);
    await tap(/^Dare/);
    await heldCard();
    await hold(B, game, { turn: 2, kind: 'dare', cardId: 'dsd-0011' });
    await tap('Did it');
    await sees(waiting);
    await tap("That's enough");
    await sees('2 cards: 2 dares.');
    await until(() => paid().includes(B.id));
    expect(paid()).toEqual([B.id]);
    const wallet = JSON.stringify(raft.all('core.wallet'));

    await open(A, `/m/${game}`);
    await sees('Cards down.');
    expect(document.querySelectorAll('[data-review]')).toHaveLength(2);
    await until(() => paid().includes(A.id));
    expect(raft.all('party-play-kit.finishes')).toHaveLength(1); // one receipt for the game, with both of us on it
    await settle(200);
    const both = JSON.stringify(raft.all('core.wallet'));
    expect(both).not.toBe(wallet);
    await open(A, `/m/${game}`);
    await open(B, `/m/${game}`);
    await sees('Cards down.');
    await settle(200);
    expect(JSON.stringify(raft.all('core.wallet'))).toBe(both);
    expect(text()).not.toMatch(/Robin (took|did) \d|Sam (took|did) \d/);

    await open(A);
    await sees('Recent');
    expect(text()).not.toContain('Out at sea');
  });

  it('keeps a finished card while offline and sends it later', async () => {
    await open(A, '/new');
    await tap(/^Share/);
    await heldCard();
    await act(async () => raft.online(false));
    await write('Said with no bars at all');
    await tap('Send');
    await sees("Saved here. It will send when you're back online.");
    await open(A);
    await sees('Saved here, waiting for a connection');
    await tap(/^Your card/);
    await sees('Said with no bars at all');
    await act(async () => raft.online(true));
    await sees(waiting);
    expect(raft.all(DRAFTS)).toHaveLength(0);
  });

  it('signs a bottle only once it has been played', async () => {
    await open(B, '/bottles');
    await until(() => document.querySelectorAll('textarea').length > 1);
    const custom = await import('@/kits/party-deck-kit');
    expect(custom.bottleSlot('party-dare-share.dares')).toBeDefined();
    const area = document.querySelectorAll('textarea')[1]!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(area, 'Wave at the next bird you see.');
      area.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => buttons('Cork it').at(-1)?.click());
    await sees('adrift');
    const [bottle] = raft.all('party-deck-kit.custom');
    await hold(A, 'new', {}); // the phone in my hand is still B's: nothing of this may show there
    raft.hold(A);
    await sdk.db.del(DRAFTS, `new.${A.id}`);
    await hold(A, 'new', { turn: 1, kind: 'dare', cardId: `btl_${bottle!.id}`, bottle: true, authorId: B.id, pending: { config: { warm: false, cap: null } } });
    await open(A, '/new');
    await sees('A bottle washed up');
    expect(text()).not.toContain('From your otter');
    await tap('Did it');
    await sees('From your otter, Sam.');
    await tap('Nice');
    await sees(waiting);
    await open(B, '/bottles');
    await sees('found');
  });

  it('puts an unplayed game away, and says so when a game is gone', async () => {
    await open(A, '/start');
    await tap('Sam');
    await tap('Deal');
    await sees("The first card is Sam's.");
    await tap('Put this game away');
    await until(() => path() === '/');
    await sees('A share or a dare?');
    await open(B, '/m/long-gone');
    await sees('This game has drifted away.');
    await open(B, '/one');
    await until(() => path() === '/');
  });
});
