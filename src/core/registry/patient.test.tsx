// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const shell = vi.hoisted(() => ({ blocks: [] as unknown[] }));
vi.mock('./shell', () => ({ useShellBlocks: () => shell.blocks }));

import { patient } from './patient';
import { ShellBlocks, ShellRouteView } from './ShellViews';
import type { ShellRouteMatch } from './shell';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const dropped = () => new TypeError('Failed to fetch dynamically imported module: http://x/assets/Block-1.js');
let online = true;

beforeEach(() => {
  online = true;
  vi.useFakeTimers();
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('patient', () => {
  it('waits out a phone without signal and goes on the moment it is back', async () => {
    online = false;
    const load = vi.fn(async () => {
      if (!online) throw dropped();
      return 'here';
    });
    const got = patient(load)();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    online = true;
    const before = load.mock.calls.length;
    window.dispatchEvent(new Event('online'));
    await expect(got).resolves.toBe('here');
    expect(load).toHaveBeenCalledTimes(before + 1);
  });

  it('gives up after four more tries when the phone is online', async () => {
    const load = vi.fn(async () => Promise.reject(dropped()));
    const got = expect(patient(load)()).rejects.toThrow('dynamically imported');
    await vi.advanceTimersByTimeAsync(60_000);
    await got;
    expect(load).toHaveBeenCalledTimes(5);
  });

  it('does not repeat code that throws by itself', async () => {
    const load = vi.fn(async () => Promise.reject(new Error('x is not a function')));
    await expect(patient(load)()).rejects.toThrow('x is not a function');
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('on screen', () => {
  let root: Root;
  let box: HTMLElement;
  beforeEach(() => {
    box = document.createElement('div');
    root = createRoot(box);
  });
  afterEach(() => act(async () => root.unmount()));

  it('a block that could not be fetched appears once it can, without a word in between', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    online = false;
    const load = async () => {
      if (!online) throw dropped();
      return { default: () => <p>overlay</p> };
    };
    shell.blocks = [{ key: 'kit:overlay', id: 'overlay', kit: 'kit', order: 1, load }];
    await act(async () => root.render(<ShellBlocks slot="app.overlay" />));
    expect(box.textContent).toBe('');
    online = true;
    await act(async () => void window.dispatchEvent(new Event('online')));
    expect(box.textContent).toBe('overlay');
    expect(errors).not.toHaveBeenCalled();
  });

  it('a screen that failed once is fetched again on the next visit', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let fail = true;
    const load = async () => {
      if (fail) throw dropped();
      return { default: () => <p>kit screen</p> };
    };
    const match = { kit: 'kit', params: {}, route: { path: '/purse', load } } as ShellRouteMatch;
    const visit = (open: boolean) => act(async () => root.render(open ? <ShellRouteView match={match} errorFallback={<p>built in</p>} /> : null));
    await visit(true);
    expect(box.textContent).toBe('built in');
    fail = false;
    await visit(false);
    await visit(true);
    expect(box.textContent).toBe('kit screen');
  });
});
