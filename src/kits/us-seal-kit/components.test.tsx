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

const posted = vi.hoisted(() => ({ calls: [] as { target: unknown; text?: string }[], removed: [] as string[] }));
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
    settings: { getMine: (_k: string, fallback: unknown) => fallback },
    useMySetting: (_k: string, fallback: unknown) => {
      const [v, set] = useState(fallback);
      return [v, (next: unknown) => { set(next); return Promise.resolve(); }];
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
const spoken = (): string => host.querySelector('[role=status]')?.textContent ?? '';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  posted.calls.length = 0;
  posted.removed.length = 0;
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
    await press(button('Not this one'));
    await press(button('Later'));
    expect(votes).toEqual(['Kayak:yes', 'Soup:no', 'Stars:later']);
    expect(empty).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(250); });
    expect(empty).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("That's the whole pile.");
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
    key('ArrowUp');
    expect(top()).toBe('Stars');
    key('Backspace');
    key('Backspace');
    expect(undone).toEqual(['Soup']);
    expect(top()).toBe('Soup');
    key('ArrowLeft');
    key('ArrowLeft');
    key('ArrowLeft');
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
  it('only offers what is possible', () => {
    view({ ready: true, status: 'mine-only', mine });
    expect(() => button('Unsend')).not.toThrow();
    expect(() => button('Delete for both')).toThrow();
    view({ ...both, status: 'revealed', seenAt: 1 });
    expect(() => button('Unsend')).toThrow();
    expect(() => button('Delete for both')).not.toThrow();
  });
});
