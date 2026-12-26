// @vitest-environment happy-dom
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UsRef } from '@/kits/us-common-kit';
import { PeopleContext, type People } from './people';
import { SealedPairView } from './PairView';
import { ResponseTray } from './ResponseTray';
import { SwipeStack } from './SwipeStack';
import type { PairState } from './types';

const posted = vi.hoisted(() => ({ calls: [] as { target: unknown; text?: string }[], removed: [] as string[], kept: {} as Record<string, unknown>, undo: undefined as undefined | (() => void) }));
vi.mock('@/core/ui', async (original) => ({
  ...(await original<object>()),
  toast: (_t: string, o?: { action?: { onClick(): void } }) => { posted.undo = o?.action?.onClick; },
}));
vi.mock('@/kits/us-common-kit', () => ({
  refKey: (r: UsRef) => `${r.module}:${r.kind}:${r.id}`,
  postComment: (target: unknown, c: { text?: string }) => { posted.calls.push({ target, text: c.text }); return Promise.resolve('c1'); },
  removeComment: (id: string) => { posted.removed.push(id); return Promise.resolve(); },
  useThreadCount: () => 0,
  ThreadButton: () => null,
  ThreadSheet: () => null,
}));
vi.mock('@/core/services', async (original) => {
  const { useState } = await import('react');
  return {
    ...(await original<object>()),
    settings: { getMine: (k: string, fallback: unknown) => posted.kept[k] ?? fallback },
    useMySetting: (k: string, fallback: unknown) => {
      const [v, set] = useState(posted.kept[k] ?? fallback);
      return [v, (next: unknown) => { posted.kept[k] = next; set(next); return Promise.resolve(); }];
    },
  };
});

vi.setConfig({ testTimeout: 60_000 }); // rendering is slow while a hundred other suites share the machine
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const look = { fur: '#8a5a3c', belly: '#e8cfa9', eyes: 'round' as const };
const people: People = { me: { id: 'a', name: 'Alex', color: '#118877', otter: look }, partner: { id: 'b', name: 'Sam', color: '#dd6655', otter: look }, paired: true };

let host: HTMLDivElement;
let root: Root;
const show = (el: ReactElement): void => act(() => root.render(<PeopleContext value={people}>{el}</PeopleContext>));
const button = (name: string | RegExp): HTMLButtonElement => {
  const all = [...host.querySelectorAll('button')];
  const hit = all.find((b) => (typeof name === 'string' ? b.textContent?.trim() === name || b.getAttribute('aria-label') === name : name.test(b.textContent ?? '')));
  if (!hit) throw new Error(`no button ${String(name)} among ${all.map((b) => b.textContent).join(' | ')}`);
  return hit;
};
const press = async (el: Element): Promise<void> => { await act(async () => { (el as HTMLElement).click(); await Promise.resolve(); }); };
const wait = (ms: number): void => act(() => { vi.advanceTimersByTime(ms); });
const spoken = (): string => host.querySelector('[role=status]')?.textContent ?? '';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  posted.calls.length = 0;
  posted.removed.length = 0;
  posted.kept = {};
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('ResponseTray', () => {
  const target: UsRef = { module: 'us-decks', kind: 'card', id: 'x1', title: 'Card' };
  it('renders nothing for my own disclosure', () => {
    show(<ResponseTray target={target} by="a" />);
    expect(host.innerHTML).toBe('');
  });
  it('one tap posts exactly the line shown, once, then folds away', async () => {
    show(<ResponseTray target={target} by="b" />);
    const reply = host.querySelector('[data-reply=validate]')!;
    const line = reply.querySelector('span > span')!.textContent;
    await press(reply);
    await press(reply);
    expect(posted.calls).toEqual([{ target, text: line }]);
    act(() => { vi.advanceTimersByTime(500); });
    expect(host.textContent).toContain('You replied');
    await press(button('Say more'));
    expect(host.querySelectorAll('[data-reply]')).toHaveLength(3);
  });
  it('Undo takes back that reply only: after a second one, the first still counts', async () => {
    show(<ResponseTray target={target} by="b" />);
    await press(host.querySelector('[data-reply=validate]')!);
    wait(500);
    const first = JSON.stringify(posted.kept);
    await press(button('Say more'));
    await press(host.querySelector('[data-reply=care]')!);
    wait(500);
    await act(async () => { posted.undo?.(); await Promise.resolve(); await Promise.resolve(); });
    expect(posted.removed).toEqual(['c1']);
    expect(JSON.stringify(posted.kept)).toBe(first);
    expect(host.textContent).toContain('You replied');
    show(<i />);
  });
  it('shows up to three of my own follow-ups, and other words on request', async () => {
    show(<ResponseTray target={target} by="b" askMore={['One?', 'Two?', 'Three?', 'Four?']} />);
    expect(host.textContent).toContain('Three?');
    expect(host.textContent).not.toContain('Four?');
    const lines = (): string => [...host.querySelectorAll('[data-reply]')].map((b) => b.textContent).join();
    const before = lines();
    await press(button('Other words'));
    expect(lines()).not.toBe(before);
    await press(button('Two?'));
    expect(posted.calls[0]?.text).toBe('Two?');
  });
});

describe('SwipeStack', () => {
  const cards = [{ id: '1', name: 'Kayak' }, { id: '2', name: 'Soup' }, { id: '3', name: 'Stars' }];
  const setup = () => {
    const votes: string[] = [];
    const undone: string[] = [];
    const empty = vi.fn();
    show(<SwipeStack cards={cards} keyOf={(c) => c.id} describe={(c) => c.name} renderCard={(c) => <b>{c.name}</b>} allowLater
      onVote={(c, v) => votes.push(`${c.name}:${v}`)} onUndo={(c) => undone.push(c.name)} onEmpty={empty} />);
    return { votes, undone, empty };
  };
  const group = (): Element => host.querySelector('[role=group]')!;
  const top = (): string => host.querySelector('[data-swipe-card=top]')?.textContent ?? '';
  const key = (k: string): void => act(() => { group().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });

  it('completes with the buttons alone', async () => {
    const { votes, empty } = setup();
    expect(group().getAttribute('aria-label')).toBe('Card 1 of 3: Kayak');
    await press(button('Yes'));
    expect(spoken()).toBe('Yes to Kayak. Next: Soup.');
    expect(group().getAttribute('aria-label')).toBe('Card 2 of 3: Soup');
    wait(300);
    await press(button('Not this one'));
    wait(300);
    await press(button('Yes'));
    expect(votes).toEqual(['Kayak:yes', 'Soup:no', 'Stars:yes']);
    expect(empty).not.toHaveBeenCalled();
    wait(250);
    expect(empty).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("That's the whole pile.");
  });
  it('a double tap votes once: nobody has seen the next card yet', async () => {
    const { votes } = setup();
    await press(button('Yes'));
    await press(button('Yes'));
    key('ArrowRight');
    expect(votes).toEqual(['Kayak:yes']);
    wait(300);
    await press(button('Yes'));
    expect(votes).toEqual(['Kayak:yes', 'Soup:yes']);
  });
  it('Later on the only card brings it back instead of ending the pile', async () => {
    const votes: string[] = [];
    const empty = vi.fn();
    show(<SwipeStack cards={['kayak']} keyOf={(c) => c} renderCard={(c) => c} onVote={(c, v) => votes.push(`${c}:${v}`)} onEmpty={empty} />);
    await press(button('Later'));
    expect(spoken()).toBe("kayak stays: it's the only one left.");
    wait(300);
    expect(top()).toBe('kayak');
    expect(host.textContent).toContain('This one came round again.');
    expect(empty).not.toHaveBeenCalled();
    await press(button('Not this one'));
    wait(300);
    expect(votes).toEqual(['kayak:later', 'kayak:no']);
    expect(empty).toHaveBeenCalledTimes(1);
  });
  it('an undo before the last card is gone means the pile never ended; leaving the screen after a last vote does', async () => {
    const last = (empty: () => void, on = true): void => show(on
      ? <SwipeStack cards={['kayak']} keyOf={(c) => c} renderCard={(c) => c} onVote={() => {}} onUndo={() => {}} onEmpty={empty} /> : <i />);
    const empty = vi.fn();
    last(empty);
    await press(button('Yes'));
    wait(100);
    await press(button('Undo'));
    wait(500);
    expect(empty).not.toHaveBeenCalled();
    await press(button('Not this one'));
    last(empty, false);
    expect(empty).toHaveBeenCalledTimes(1);
  });
  it('offers Later and speaks the key when the feature sets nothing', async () => {
    const votes: string[] = [];
    show(<SwipeStack cards={['kayak', 'soup']} keyOf={(c) => c} renderCard={(c) => c} onVote={(c, v) => votes.push(`${c}:${v}`)} />);
    expect(group().getAttribute('aria-label')).toBe('Card 1 of 2: kayak');
    await press(button('Later'));
    expect(votes).toEqual(['kayak:later']);
  });
  it('completes with the keyboard alone, and Backspace restores exactly the last card, once', () => {
    const { votes, undone } = setup();
    key('ArrowRight');
    wait(300);
    key('ArrowUp');
    expect(top()).toBe('Stars');
    key('Backspace');
    key('Backspace');
    expect(undone).toEqual(['Soup']);
    expect(top()).toBe('Soup');
    for (let i = 0; i < 3; i++) {
      key('ArrowLeft');
      wait(300);
    }
    expect(votes).toEqual(['Kayak:yes', 'Soup:later', 'Soup:no', 'Stars:no']);
  });
});

describe('SealedPairView', () => {
  type S = PairState<{ text: string }>;
  const actions = { markSeen: vi.fn(), unsend: vi.fn(async () => {}), sendMineNow: vi.fn(async () => {}), removeMine: vi.fn(async () => {}) };
  const view = (state: S, onRevealed?: () => void): void =>
    show(<SealedPairView state={state} actions={actions} onRevealed={onRevealed} renderBody={(b) => <p>{b.text}</p>} />);
  const mine = { body: { text: 'my words' }, sealedAt: 1, pending: false, openToPartner: false as const, locked: false };
  const both: S = { ready: true, status: 'both', mine: { ...mine, openToPartner: 'pair', locked: true }, theirs: { exists: true, sealedAt: 1, via: 'pair', body: { text: 'their words' } } };

  it('says every state in a live region', () => {
    const table: [S, string][] = [
      [{ ready: false, status: 'empty' }, ''],
      [{ ready: true, status: 'empty' }, 'Nothing is sealed yet.'],
      [{ ready: true, status: 'mine-only', mine }, 'Yours is sealed. Sam has not added theirs yet.'],
      [{ ready: true, status: 'theirs-only', theirs: { exists: true, sealedAt: 1 } }, 'Sam has sealed theirs. Add yours and both open.'],
      [both, 'Both are in. Open together.'],
      [{ ...both, status: 'revealed', seenAt: 1 }, 'Both are open.'],
    ];
    for (const [state, text] of table) {
      view(state);
      expect(spoken()).toBe(text);
    }
  });
  it('the ceremony marks it seen at 250 ms and reports at 1000 ms; no body shows before the lids open', async () => {
    const onRevealed = vi.fn();
    actions.markSeen.mockClear();
    view(both, onRevealed);
    expect(host.textContent).not.toContain('their words');
    await press(button('Open together'));
    act(() => { vi.advanceTimersByTime(240); });
    expect(actions.markSeen).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(20); });
    expect(actions.markSeen).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(700); });
    expect(host.textContent).toContain('their words');
    expect(onRevealed).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(60); });
    expect(onRevealed).toHaveBeenCalledTimes(1);
  });
  it('leaving half-way still finishes it', async () => {
    const onRevealed = vi.fn();
    actions.markSeen.mockClear();
    view(both, onRevealed);
    await press(button('Open together'));
    show(<i />);
    expect(actions.markSeen).toHaveBeenCalledTimes(1);
    expect(onRevealed).toHaveBeenCalledTimes(1);
  });
  it('opens by itself when asked to: once, like a tap, and a tap first wins', async () => {
    const onRevealed = vi.fn();
    const auto = (state: S, on = true): void => show(on ? <SealedPairView state={state} actions={actions} openAfterMs={400} onRevealed={onRevealed} renderBody={(b) => <p>{b.text}</p>} /> : <i />);
    actions.markSeen.mockClear();
    auto({ ready: true, status: 'both', waiting: 'sync', mine, theirs: { exists: true } });
    wait(2000);
    expect(actions.markSeen).not.toHaveBeenCalled();
    auto(both);
    wait(390);
    expect(() => button('Open together')).not.toThrow();
    wait(20);
    expect(() => button('Open together')).toThrow();
    wait(3000);
    expect([actions.markSeen, onRevealed].map((f) => f.mock.calls.length)).toEqual([1, 1]);
    auto(both, false);
    auto(both);
    await press(button('Open together'));
    wait(3000);
    expect(onRevealed).toHaveBeenCalledTimes(2);
    auto(both, false);
    auto(both);
    wait(100);
    auto(both, false); // left before it began
    wait(3000);
    expect(onRevealed).toHaveBeenCalledTimes(2);
  });
  it('another pair in the same place starts closed, whatever the last one was doing', async () => {
    view({ ...both, pairId: 'mon' });
    await press(button('Open together'));
    wait(1500);
    expect(host.textContent).toContain('their words');
    view({ ...both, pairId: 'tue' });
    expect(host.textContent).not.toContain('their words');
    expect(() => button('Open together')).not.toThrow();
  });
  it('an answer that arrives after I deleted mine can be read', async () => {
    actions.markSeen.mockClear();
    const late: S = { ...both, mine: { ...both.mine!, body: undefined, removed: true } };
    view(late);
    expect(host.textContent).not.toContain('their words');
    await press(button('Read it'));
    expect(actions.markSeen).toHaveBeenCalledTimes(1);
    view({ ...late, status: 'revealed', seenAt: 1 });
    expect(host.textContent).toContain('their words');
  });
  it('only offers what is possible', () => {
    view({ ready: true, status: 'mine-only', mine });
    expect(() => button('Unsend')).not.toThrow();
    expect(() => button('Delete for both')).toThrow();
    view({ ...both, status: 'revealed', seenAt: 1 });
    expect(() => button('Unsend')).toThrow();
    expect(() => button('Delete for both')).not.toThrow();
  });
});
