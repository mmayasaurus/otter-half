// @vitest-environment happy-dom
// The screens on the fake Raft: what is said, what is hidden, what a tap does.
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { otterLookFrom } from '@/core/ui';
import { BottleCard } from '../ui/BottleCard';
import { DeliveryStamp } from '../ui/DeliveryStamp';
import { InboxBell } from '../ui/InboxBell';
import { InboxScreen } from '../ui/InboxScreen';
import { NotifyPrefsPanel } from '../ui/NotifyPrefsPanel';
import { QuietTideChip } from '../ui/QuietTide';
import { ToastHost } from '../ui/ToastHost';
import { WaitingTray } from '../ui/WaitingTray';
import { WakeFeed } from '../ui/WakeFeed';
import { WakeScreen } from '../ui/WakeScreen';
import { KitProvider } from '../store/KitContext';
import { useToastShowing } from '../store/hooks';
import { ADA, BO, DAY, MIN, news, note, pair, post, turn } from './fixtures';
import type { Pair } from './fixtures';

// happy-dom's Element.animate has no real clock; without it motion falls back to its own frames.
vi.hoisted(() => Reflect.deleteProperty(Element.prototype, 'animate'));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// What is tested here is where things end up.
MotionGlobalConfig.skipAnimations = true;

vi.setConfig({ testTimeout: 30_000 }); // a hundred engineers share this machine

let root: Root | null = null;
let live: Pair | null = null;
let box: HTMLElement;

const people = [{ ...ADA, otter: otterLookFrom('Ada') }, { ...BO, otter: otterLookFrom('Bo') }] as const;
const start = async (over: Parameters<typeof pair>[0] = {}): Promise<Pair> => (live = await pair({ members: [...people], ...over }));
/** Bo's phone shows this. */
async function show(ui: ReactNode): Promise<void> {
  box = document.createElement('div');
  document.body.append(box);
  root = createRoot(box);
  await act(async () => root!.render(<KitProvider value={live!.b}>{ui}</KitProvider>));
}
const does = async (work: () => Promise<unknown> | void): Promise<void> => {
  await act(async () => {
    await work();
    await live!.raft.settle();
  });
};
const button = (name: RegExp | string): HTMLButtonElement => {
  const hit = [...document.querySelectorAll('button')].find((b) => {
    const label = b.getAttribute('aria-label') ?? b.textContent ?? '';
    return typeof name === 'string' ? label === name : name.test(label);
  });
  if (!hit) throw new Error(`no button ${String(name)} in: ${document.body.textContent}`);
  return hit;
};
const tap = (name: RegExp | string): Promise<void> => does(() => button(name).click());

afterEach(async () => {
  await act(async () => root?.unmount());
  await live?.raft.settle();
  live?.stop();
  root = null;
  live = null;
  document.body.innerHTML = '';
});

describe('Bottle Post', () => {
  it('shows what waits, the bottle and the rest, and opens on a tap', async () => {
    const { a, pb } = await start();
    await a.notify.send(turn());
    await a.notify.send(news());
    await a.notify.send(note());
    await show(<InboxScreen />);
    expect(box.textContent).toContain('Waiting for you');
    expect(box.textContent).toContain("Today's bottle");
    expect(box.textContent).toContain('Washed up lately');
    expect(box.textContent).toContain("That's everything. Older bottles have drifted off.");
    expect(box.querySelectorAll('[data-notice]')).toHaveLength(2);
    await tap(/^Open: Your move/);
    expect(pb.path()).toBe('/f/word-dive/m1');
  });
  it('keeps a gift under wax until it is tapped', async () => {
    const { a, b } = await start();
    await a.notify.send(note({ kind: 'gift.arrived', title: 'Ada left you a striped scarf', actionable: true }));
    await show(<InboxScreen />);
    expect(box.textContent).toContain('A bottle from Ada');
    expect(box.innerHTML).not.toContain('scarf');
    await tap(/^Open: A bottle from Ada/);
    expect(b.inbox.snapshot().waiting).toHaveLength(1);
    expect(box.textContent).toContain('Ada left you a striped scarf');
  });
  it('leaving the page breaks no wax; a tap does, for good, also while the gift still waits', async () => {
    const { a, b } = await start();
    await a.notify.send(note({ kind: 'surprise.new', title: 'Ada left you a tiny hat' }));
    await a.notify.send(note({ kind: 'gift.arrived', title: 'Ada left you a striped scarf', actionable: true }));
    const leave = async (): Promise<void> => {
      await act(async () => root!.unmount());
      await does(() => new Promise<void>((r) => setTimeout(r, 5)));
    };
    await show(<InboxScreen />);
    await leave();
    expect(b.inbox.snapshot().unread).toBe(0);
    await show(<InboxScreen />);
    expect(box.innerHTML).not.toMatch(/tiny hat|scarf/);
    await tap(/^Open: A bottle from Ada/);
    await leave();
    await show(<InboxScreen />);
    expect(box.textContent).toContain('striped scarf');
    expect(box.innerHTML).not.toContain('tiny hat');
    const hat = b.inbox.snapshot().items.find((n) => n.kind === 'surprise.new')!;
    await does(() => b.runtime.open(hat));
    await leave();
    await show(<InboxScreen />);
    expect(box.textContent).toContain('tiny hat');
  });
  it('every line of a full bottle can be reached from the inbox', async () => {
    const { raft, a } = await start();
    for (let i = 1; i <= 7; i++, await raft.advance(1_000)) await a.notify.send(news({ tag: `t${i}`, title: `First frost reached cove ${i}` }));
    await show(<InboxScreen />);
    expect(box.textContent).not.toContain('cove 1');
    await tap('+2 more');
    expect(box.textContent).toContain('cove 1');
    expect(box.textContent).not.toContain('more');
  });
  it('a row says its day only where the heading does not, and by the same 04:00 day', async () => {
    const { raft, a } = await start({ startAt: Date.UTC(2026, 5, 10, 1) }); // one in the night: still Tuesday here
    await a.notify.send(note({ tag: 'night', title: 'Ada left a night note' }));
    raft.setNow(raft.now() - 3 * DAY);
    await a.notify.send(note({ tag: 'old', title: 'Ada left an older note' }));
    raft.setNow(raft.now() + 3 * DAY + 9 * 3_600_000);
    await show(<InboxScreen />);
    const text = box.textContent!;
    expect(text).toMatch(/Yesterday.*night note/);
    expect(text).not.toMatch(/today|Today/);
    expect(text.match(/Yesterday/g)).toHaveLength(1);
    expect(text).toMatch(/Earlier this week.*older note.*(day|June)/);
  });
  it('says so when it is empty, and when it is at sea', async () => {
    const { pb } = await start();
    await show(<InboxScreen />);
    expect(box.textContent).toContain('No bottles right now. Calm water.');
    await does(() => pb.setOnline(false));
    expect(box.textContent).toContain("At sea. Showing what's on this phone.");
  });
  it('dots stay while I look and settle when I leave', async () => {
    const { a, b } = await start();
    await a.notify.send(note());
    await show(<InboxScreen />);
    expect(box.textContent).toContain('New');
    expect(b.inbox.snapshot().unread).toBe(1);
    await act(async () => root!.render(null));
    await does(() => new Promise<void>((r) => setTimeout(r, 5)));
    expect(b.inbox.snapshot().unread).toBe(0);
  });
});

describe('home pieces', () => {
  it('the tray: three chips, the rest counted or not, nothing when nothing waits', async () => {
    const { a } = await start();
    await show(<><WaitingTray /><hr /><WaitingTray showEmpty /></>);
    expect(box.querySelector('hr')!.previousSibling).toBeNull();
    expect(box.textContent).toBe('Nothing needs you right now.');
    await does(async () => {
      for (const tag of ['a', 'b', 'c', 'd', 'e']) await a.notify.send(turn({ tag }));
    });
    await act(async () => root!.render(<KitProvider value={live!.b}><WaitingTray /></KitProvider>));
    expect(box.querySelectorAll('[data-notice]')).toHaveLength(3);
    expect(box.textContent).toContain('and 2 more');
    await act(async () => root!.render(<KitProvider value={live!.b}><WaitingTray max={2} plainOverflow /></KitProvider>));
    expect(box.textContent).toContain('and more in Bottle Post');
  });
  it('the bottle: five lines, once-a-day arrival, gone on a cork', async () => {
    const { raft, a, b } = await start();
    await show(<BottleCard />);
    expect(box.innerHTML).toBe('');
    await does(async () => {
      for (let i = 0; i < 7; i++) await a.notify.send(news({ tag: `n${i}` }));
      await raft.advance(MIN);
    });
    expect(box.querySelectorAll('li')).toHaveLength(5);
    expect(box.textContent).toContain('+2 more');
    expect(b.inbox.snapshot().bottleSeenDay).toBe('2026-06-10');
    await tap('Cork it');
    await does(() => raft.advance(1_000));
    expect(box.innerHTML).toBe('');
  });
  it('the bell: a number for waiting, a dot for new, nothing else', async () => {
    const { a, b } = await start();
    await show(<InboxBell />);
    expect(button('Bottle Post').querySelectorAll('span')).toHaveLength(0);
    await does(() => a.notify.send(news()).then(() => undefined));
    expect(button('Bottle Post')).toBeTruthy();
    await does(() => a.notify.send(note()).then(() => undefined));
    expect(button('Bottle Post, new bottles')).toBeTruthy();
    await does(async () => {
      for (let i = 0; i < 11; i++) await a.notify.send(turn({ tag: `m${i}` }));
    });
    expect(button('Bottle Post, 11 waiting for you').textContent).toBe('9+');
    expect(b.toasts.waiting().length).toBeLessThanOrEqual(3);
  });
});

describe('the Wake', () => {
  it('home never reaches past yesterday; the whole Wake has an end', async () => {
    const { raft, a } = await start();
    raft.setNow(raft.now() - 2 * DAY);
    await a.feed.post(post({ line: 'We cleared the Kelp Maze together', lineMany: undefined }));
    raft.setNow(raft.now() + 2 * DAY);
    await a.feed.post(post());
    await show(<WakeFeed />);
    expect(box.textContent).toContain('We finished a round of Word Dive');
    expect(box.textContent).not.toContain('Kelp Maze');
    await act(async () => root!.unmount());
    await show(<WakeScreen />);
    expect(box.textContent).toContain('Kelp Maze');
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(box.textContent).toContain('This is where your Wake begins.');
  });
  it('pages by fourteen days that have something', async () => {
    const { raft, a } = await start();
    const now = raft.now();
    for (let d = 20; d > 0; d--) {
      raft.setNow(now - d * DAY);
      await a.feed.post(post());
    }
    raft.setNow(now);
    await show(<WakeScreen />);
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(box.querySelectorAll('[data-moment]')).toHaveLength(14);
    expect(box.textContent).toContain('Small ripples settle after a season. Milestones stay.');
    await tap('Earlier');
    expect(box.querySelectorAll('[data-moment]')).toHaveLength(20);
  });
  it('a reaction goes on, says who, and comes off', async () => {
    const { a } = await start();
    await a.feed.post(post());
    await show(<WakeFeed />);
    await tap('React');
    await tap('Heart');
    // The bar folds away by itself after its splash.
    await does(() => new Promise<void>((r) => setTimeout(r, 700)));
    await tap('React. Bo: Heart');
    expect(button('Heart').getAttribute('aria-pressed')).toBe('true');
    await tap('Heart');
    expect(button('React')).toBeTruthy();
  });
});

describe('small print', () => {
  it('stamps never say read or seen', async () => {
    await start();
    await show(<>{(['sending', 'on-raft', 'on-their-device'] as const).map((s) => <DeliveryStamp key={s} state={s} />)}</>);
    expect([...box.querySelectorAll('[role=img]')].map((e) => e.getAttribute('aria-label'))).toEqual(['Sending', 'On the Raft', 'On their phone']);
    expect(box.innerHTML).not.toMatch(/\b(read|seen)\b/i);
  });
  it('the toast opens its link; Undo undoes', async () => {
    const { a, b, pb } = await start();
    await show(<ToastHost />);
    await does(() => a.notify.send(turn()).then(() => undefined));
    expect(box.querySelector('[role=status]')?.textContent).toContain('Your move in Word Dive');
    await tap(/Your move/);
    expect(pb.path()).toBe('/f/word-dive/m1');
    let undone = 0;
    await does(async () => {
      b.undoToast('adrift', () => { undone += 1; });
      await live!.raft.advance(1_000);
      await new Promise((r) => setTimeout(r, 400));
    });
    await tap('Undo');
    expect(undone).toBe(1);
  });
  it('says whether a toast is up, for banners that can wait', async () => {
    const { a, b } = await start();
    const Banner = () => <output>{useToastShowing() ? 'wait' : 'go'}</output>;
    await show(<><ToastHost /><Banner /></>);
    expect(box.querySelector('output')?.textContent).toBe('go');
    await does(() => a.notify.send(turn()).then(() => undefined));
    expect(box.querySelector('output')?.textContent).toBe('wait');
    await does(() => { const t = b.toasts.current(); if (t) b.toasts.dismiss(t.key); });
    expect(box.querySelector('output')?.textContent).toBe('go');
  });
  it('nudge switches write my private prefs; a bottle time turns the bottle on', async () => {
    const { b } = await start();
    await show(<><NotifyPrefsPanel /><QuietTideChip /></>);
    expect(box.textContent).toContain('From Ada');
    const flip = async (label: string): Promise<void> => {
      const hit = [...box.querySelectorAll<HTMLElement>('[role=switch]')].find((s) => (document.getElementById(s.getAttribute('aria-labelledby') ?? '') ?? s).textContent?.includes(label));
      if (!hit) throw new Error(`no switch ${label}`);
      await does(() => hit.click());
    };
    await flip('The daily bottle');
    expect(b.inbox.prefs()).toMatchObject({ digestTime: '18:30', classes: { app: true } });
    await flip('The daily bottle');
    expect(b.inbox.prefs()).toMatchObject({ digestTime: null, classes: { partner: true, app: false } });
    await does(() => b.inbox.setQuietTide(24));
    expect(box.textContent).toMatch(/Quiet until Thursday, /);
  });
});
