// @vitest-environment happy-dom
// The overlay stack against a browser history that answers a moment later, as real ones do.
import { act, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog, Screen, Sheet } from './index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Steps are reported `delay` ms after they were asked for. */
class SlowHistory {
  entries: { state: Record<string, unknown> | null; path: string }[] = [{ state: null, path: '/home' }];
  index = 0;
  delay = 5;
  get state() {
    return this.entries[this.index].state;
  }
  get path() {
    return this.entries[this.index].path;
  }
  pushState(state: Record<string, unknown> | null, _title: string, path = this.path) {
    this.entries.splice(this.index + 1, Infinity, { state, path });
    this.index++;
  }
  replaceState(state: Record<string, unknown> | null, _title: string, path = this.path) {
    this.entries[this.index] = { state, path };
  }
  go(steps: number) {
    setTimeout(() => {
      const to = this.index + steps;
      if (to < 0 || to >= this.entries.length) return;
      this.index = to;
      window.dispatchEvent(new PopStateEvent('popstate', { state: this.state }));
    }, this.delay);
  }
  back() {
    this.go(-1);
  }
}

let history: SlowHistory;
let host: HTMLDivElement;
let root: Root;
const realHistory = Object.getOwnPropertyDescriptor(window, 'history');
/** In short slices: React applies the updates of an act() when it ends, and here their order matters. */
const wait = async (ms: number) => {
  for (let left = ms; left > 0; left -= 10) await act(async () => void (await new Promise((r) => setTimeout(r, 10))));
};
const render = (node: ReactNode) => act(async () => root.render(node));
const dialogs = () => document.querySelectorAll('[role="dialog"]').length;

beforeEach(async () => {
  // Kept between tests: the overlay stack looks its history up again at every step.
  history = new SlowHistory();
  Object.defineProperty(window, 'history', { configurable: true, get: () => history });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  await wait(450);
  host.remove();
  if (realHistory) Object.defineProperty(window, 'history', realHistory);
});

const followPath = (cb: () => void) => {
  window.addEventListener('popstate', cb);
  return () => window.removeEventListener('popstate', cb);
};

/** A sheet that is a route: its address opens it, and closing it is one step back. */
function RoutedSheet({ onClose }: { onClose: () => void }) {
  const path = useSyncExternalStore(followPath, () => history.path);
  return (
    <Sheet open={path === '/float/partner'} onClose={onClose} title="Partner">
      hello
    </Sheet>
  );
}

describe('a sheet that is a route', () => {
  it('takes one step back per back gesture, however late the browser answers', async () => {
    history.pushState(null, '', '/float');
    history.pushState(null, '', '/float/partner');
    const close = vi.fn(() => history.back());
    await render(<RoutedSheet onClose={close} />);
    await wait(20);
    expect(history.state).toMatchObject({ ohOverlay: 1 });

    history.delay = 60; // the owner's own step back is reported long after the stack has settled
    history.back();
    await wait(400);
    expect(close).toHaveBeenCalledTimes(1);
    expect(history.path).toBe('/float');
    expect(history.index).toBe(1);
    await wait(300);
    expect(dialogs()).toBe(0);
  });

  it('closes with one step when its own button is used', async () => {
    history.pushState(null, '', '/float');
    history.pushState(null, '', '/float/partner');
    await render(<RoutedSheet onClose={() => history.back()} />);
    await wait(20);
    await act(async () => document.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click());
    await wait(500);
    expect(history.path).toBe('/float');
    expect(dialogs()).toBe(0);
  });
});

describe('an owner that does not close', () => {
  it('is asked again by the next back gesture', async () => {
    const ask = vi.fn();
    await render(<Sheet open onClose={ask} title="Draft">text</Sheet>);
    await wait(20);
    history.back();
    await wait(600);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(history.state).toMatchObject({ ohOverlay: 1 }); // the gesture still belongs to the sheet
    history.back();
    await wait(600);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(history.path).toBe('/home');
  });

  it('may answer with a question of its own', async () => {
    function Draft() {
      const [asking, setAsking] = useState(false);
      const [open, setOpen] = useState(true);
      return (
        <>
          <Sheet open={open} onClose={() => setAsking(true)} title="Draft">text</Sheet>
          <Dialog open={asking} onClose={() => setAsking(false)} title="Discard?" actions={<button onClick={() => { setAsking(false); setOpen(false); }}>Discard</button>} />
        </>
      );
    }
    await render(<Draft />);
    await wait(20);
    history.back();
    await wait(200);
    expect(dialogs()).toBe(2);
    expect(history.state).toMatchObject({ ohOverlay: 2 });
    history.back(); // "no": only the question goes
    await wait(700);
    expect(dialogs()).toBe(1);
    expect(history.state).toMatchObject({ ohOverlay: 1 });
    history.back();
    await wait(200);
    await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Discard')!.click());
    await wait(800);
    expect(dialogs()).toBe(0);
    expect(history.index).toBe(0);
  });
});

describe('Screen night', () => {
  it('passes the night on to what opens from it', async () => {
    await render(
      <Screen night title="Lantern Hour">
        <Sheet open onClose={() => undefined} title="Breath">slow</Sheet>
      </Screen>,
    );
    expect(document.querySelector('.oh-screen')!.classList.contains('oh-night')).toBe(true);
    expect(document.querySelector('.oh-overlay')!.classList.contains('oh-night')).toBe(true);
    await render(
      <Screen title="Day">
        <Sheet open onClose={() => undefined} title="Breath">slow</Sheet>
      </Screen>,
    );
    expect(document.querySelector('.oh-overlay')!.classList.contains('oh-night')).toBe(false);
  });
});
