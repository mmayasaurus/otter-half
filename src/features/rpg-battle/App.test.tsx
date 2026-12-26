// @vitest-environment happy-dom
// The real screens and kits over one store in memory, looked at from both phones in turn.
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A, B, raft } from './testing/raft';

vi.mock('@/core/sdk', async () => (await import('./testing/raft')).sdk);
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

const HOME = '/f/rpg-battle';
let root: Root | null = null;
const settle = (ms = 30): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
const text = (): string => document.body.textContent ?? '';
const phase = (): string | undefined => document.querySelector<HTMLElement>('[data-testid=fight]')?.dataset.phase;
async function until(what: () => unknown, ms = 20_000): Promise<void> {
  const end = performance.now() + ms;
  while (!what()) {
    if (performance.now() > end) throw new Error(`gave up on ${what} in ${phase()} at ${window.location.pathname} with: ${text().slice(0, 1200)}`);
    await settle(20);
  }
}
const sees = (words: string): Promise<void> => until(() => text().includes(words));
const nameOf = (el: Element): string => {
  const said = el.cloneNode(true) as Element;
  said.querySelectorAll('[aria-hidden=true]').forEach((x) => x.remove());
  return (el.getAttribute('aria-label') ?? said.textContent ?? '').trim();
};
const buttons = (name: string | RegExp): HTMLButtonElement[] =>
  [...document.querySelectorAll('button')].filter((x) => !x.disabled && (typeof name === 'string' ? nameOf(x) === name : name.test(nameOf(x))));
async function tap(name: string | RegExp): Promise<void> {
  await until(() => buttons(name).length);
  await act(async () => buttons(name)[0]?.click());
  await settle();
}
async function write(label: string, value: string): Promise<void> {
  const el = [...document.querySelectorAll('input')].find((x) => x.labels?.[0]?.textContent?.includes(label) || x.getAttribute('aria-label') === label)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  document.body.replaceChildren();
}
async function open(who: typeof A, sub: string): Promise<void> {
  await close();
  raft.hold(who);
  window.history.replaceState(null, '', HOME + sub);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><App /><UiRoot /></>));
  await settle();
}
const runPath = (): string => window.location.pathname.replace(HOME, '');
/** The first move that can be used, unless one is chosen already. */
async function choose(): Promise<void> {
  if (document.querySelector('.rpgb-biscuit, [data-testid=tray] [aria-pressed=true]')) return;
  await act(async () => {
    const first = document.querySelector<HTMLElement>('[data-testid=tray] [data-use]:not([data-off])');
    (first?.querySelector('button') ?? first)?.click();
  });
  await settle();
}
/** Through whatever is to be shown, to the next plan or the end. */
async function watch(): Promise<void> {
  await until(() => ['reveal', 'playback', 'plan', 'outcome'].includes(phase() ?? ''));
  for (let i = 0; i < 200 && !['plan', 'outcome'].includes(phase()!); i++) {
    const next = [...buttons('Watch it happen'), ...buttons('Skip'), ...buttons('Onward')][0];
    if (next) await act(async () => next.click());
    await settle(40);
  }
  expect(['plan', 'outcome']).toContain(phase());
}
const board = (): string[] => [...document.querySelectorAll('.rpgb-pair button')].map(nameOf).sort();

beforeEach(async () => {
  raft.reset();
  for (const [who, name, calling] of [[A, 'Bramble', 'Breakwater'], [B, 'Wick', 'Whipcord']] as const) {
    await open(who, '/bench');
    await until(() => document.querySelector('input'));
    await write('Tender name', name);
    await tap(`Sign as ${calling}`);
    await sees('Bramble');
  }
});
afterEach(close);

describe('an untangling', () => {
  it('goes from the intro to the finds, with Fray at the other end', async () => {
    await open(A, '/bench');
    await tap('Loose threads');
    await until(() => phase() === 'intro');
    await tap('Play on with Fray');
    await until(() => phase() === 'plan');
    for (let i = 0; i < 20 && phase() === 'plan'; i++) {
      await choose();
      await tap(/^Seal/);
      await watch();
    }
    expect(phase()).toBe('outcome');
    await until(() => text().includes('All settled') || text().includes('Regrouping'));
  });

  it('plays a round that was sealed on two phones, one after the other', async () => {
    await open(A, '/bench');
    await tap('Sock drawer');
    await until(() => phase() === 'intro');
    const path = runPath();
    await tap('Plan ahead for Sam');
    await choose();
    await tap('Add round 2');
    await choose();
    await tap('Seal my plan');
    await until(() => phase() === 'sealed');
    await open(B, path);
    // both phones share the test's one set of device settings, so this one may have read the cards already
    await until(() => phase() === 'intro' || phase() === 'plan');
    if (phase() === 'intro') await tap('Plan ahead for Robin');
    await sees('Robin has sealed');
    await choose();
    await tap('Seal my plan');
    await until(() => phase() === 'reveal');
    await watch();
    expect(board()).toHaveLength(2);
    // Robin's own replay needs a second device: that is in e2e.play.mjs
    if (phase() === 'plan') await sees('Round 2');
  });

  it('lets a sealed plan stay sealed without a signal, and never says the move to the other phone', async () => {
    await open(A, '/bench');
    await tap('Loose threads');
    await until(() => phase() === 'intro');
    const path = runPath();
    raft.partner(path.split('/').at(-1)!);
    await settle();
    await tap('Ready the line');
    await choose();
    const move = document.querySelector('[data-testid=tray] [aria-pressed=true] b')!.textContent!;
    await tap('Send a Signal');
    await tap(/^Setting up/);
    await tap('Done');
    await tap('Seal my plan');
    await until(() => phase() === 'sealed');
    expect(JSON.stringify(raft.all('rpg-battle.signals').map((d) => d.data))).not.toMatch(/sk-|basic|targets/);
    await open(B, path);
    await until(() => phase() === 'intro' || phase() === 'plan');
    if (phase() === 'intro') await tap(/^(Ready the line|Plan ahead)/);
    await sees('Robin has sealed');
    await sees('Setting up');
    const mine = document.querySelector('[data-testid=tray]')!.textContent!;
    if (!mine.includes(move)) expect(text()).not.toContain(move);
    raft.online(false);
    await settle();
    await choose();
    await tap('Seal my plan');
    await until(() => phase() === 'sealed');
    await sees('opens when this phone is back in range');
    raft.online(true);
    await until(() => phase() === 'reveal' || phase() === 'playback');
    await sees(move);
    await watch();
  });

  it('keeps a Snarl for two, and says so', async () => {
    await open(A, '/bench');
    await tap('Harbor Knot for two');
    await until(() => phase() === 'intro');
    expect(buttons('Play on with Fray')).toEqual([]);
    await sees('Sam');
    await tap(/^(Ready the line|Plan ahead)/);
    await choose();
    await tap('Seal my plan');
    await until(() => phase() === 'sealed');
    expect(buttons('Play on with Fray')).toEqual([]);
  });

  it('goes home from an address that has nothing', async () => {
    await open(A, '/');
    await sees('No untangling open');
    await open(A, '/r/nothing-here');
    await sees('already settled up');
  });

  it('answers half a Splice with the other half, and writes it in the journal once', async () => {
    await open(A, '/bench');
    await tap('Set out with a third pip');
    await sees('Third pip (3)');
    for (let i = 0; i < 8 && !buttons(/^Fight/).length; i++) {
      await tap(/^Pass 1/);
      await until(() => buttons(/^(Pass|Fight)/).length);
    }
    await tap(/^Fight/);
    await until(() => phase() === 'intro' || phase() === 'plan');
    const path = runPath();
    if (phase() === 'intro') await tap(/^(Ready the line|Plan ahead)/);
    await tap(/you open/);
    await tap('Seal my plan');
    await until(() => phase() === 'sealed');
    await open(B, path);
    await until(() => phase() === 'intro' || phase() === 'plan');
    if (phase() === 'intro') await tap(/^(Ready the line|Plan ahead)/);
    await sees('holding out half a Splice');
    await tap('Take the other end');
    await sees('You have the other end.');
    await tap('Seal my plan');
    await until(() => phase() === 'reveal');
    await tap('Watch it happen');
    await sees('New Splice');
    await watch();
    expect(raft.all('rpg-battle.fights')).toHaveLength(1);
  });

  it('loses kindly: the Kettle, a note, and once more in a new run', async () => {
    await open(A, '/bench');
    await tap('Harbor Knot');
    await until(() => phase() === 'intro' || phase() === 'plan');
    const path = runPath();
    if (buttons('Play on with Fray').length) await tap('Play on with Fray');
    await until(() => phase() === 'plan');
    // both are nearly worn out, so the next thing that lands is the end of it
    raft.edit('rpg-save.runs', path.split('/').at(-1)!, (run) => {
      const { units } = (run as { battle: { state: { units: { side: string; hp: number }[] } } }).battle.state;
      for (const u of units) if (u.side === 'hero') u.hp = 1;
    });
    for (let i = 0; i < 12 && phase() !== 'outcome'; i++) {
      await until(() => phase() === 'plan');
      if (!document.querySelector('.rpgb-biscuit')) await tap(/^Shove Off/);
      await tap(/^Seal/);
      await watch();
    }
    await sees('Regrouping at the Kettle');
    await sees('A note from Marigold');
    await tap('Once more');
    await until(() => runPath() !== path && phase());
  });

  it('leaves a move behind on the way out, and Fray plays it once', async () => {
    await open(A, '/bench');
    await tap('Loose threads');
    await until(() => phase() === 'intro' || phase() === 'plan');
    const path = runPath();
    if (phase() === 'intro') await tap('Plan ahead for Sam');
    await choose();
    await tap('Seal my plan');
    await until(() => phase() === 'sealed');
    await tap(/^(Back|Go back)/);
    await sees('Leave Sam a move?');
    await act(async () => document.querySelector<HTMLElement>('[role=dialog] .rpgu-press')?.click());
    await until(() => raft.all('rpg-save.assists').some((d) => JSON.stringify(d.data).includes('skillId')));
    await open(B, path);
    await until(() => phase() === 'intro' || phase() === 'plan');
    if (phase() === 'intro') await tap('Plan ahead for Robin');
    await choose();
    await tap('Seal my plan');
    await watch();
    expect(phase()).toBe('plan');
    await tap('Play on with Fray');
    await sees('From Robin');
    await tap('Use it this round');
    await sees("Fray's place");
    await choose();
    const before = JSON.stringify(raft.all('rpg-save.assists').map((d) => d.data));
    await tap('Seal and go');
    await until(() => phase() === 'reveal');
    await sees('Bramble left a paw for this');
    await watch();
    expect(JSON.stringify(raft.all('rpg-save.assists').map((d) => d.data))).not.toBe(before);
    if (phase() === 'plan') expect(text()).not.toContain('From Robin');
  });

  it('shows a finished fight again without the fuss, and pays nothing twice', async () => {
    await open(A, '/bench');
    await tap('Loose threads');
    await until(() => phase() === 'intro' || phase() === 'plan');
    const path = runPath();
    if (buttons('Play on with Fray').length) await tap('Play on with Fray');
    for (let i = 0; i < 20 && phase() === 'plan'; i++) {
      await choose();
      await tap(/^Seal/);
      await watch();
    }
    await sees('What the two of you found');
    await settle(300);
    const paid = raft.all('rpg-save.receipts').length;
    const yarn = raft.all('rpg-save.yarn').length;
    await open(A, path);
    await until(() => phase() === 'outcome');
    await sees('What the two of you found');
    await settle(300);
    expect(raft.all('rpg-save.receipts')).toHaveLength(paid);
    expect(raft.all('rpg-save.yarn')).toHaveLength(yarn);
    await tap('Onward');
    expect(runPath()).toBe('/bench');
  });
});
