// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { now, OfflineError } from '@/core/sdk';
import type { LexiconEntry, Mark } from '@/kits/word-kit';
import { LetterKeyboard } from './LetterKeyboard';
import { DemoMembersContext } from './owner';
import type { KitPerson } from './owner';
import { RoundTimer } from './RoundTimer';
import { TraceGrid } from './TraceGrid';
import { VouchInboxView } from './VouchInbox';
import { VouchPrompt } from './VouchPrompt';
import { WordRow } from './WordRow';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;
const show = (node: ReactNode) => act(async () => root.render(<StrictMode>{node}</StrictMode>));
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const named = (name: string) => {
  const found = [...host.querySelectorAll<HTMLElement>('[aria-label], button')].find((el) => (el.getAttribute('aria-label') ?? el.textContent) === name);
  if (!found) throw new Error(`nothing is named "${name}"`);
  return found;
};
/** What a screen reader or a focused Enter key does: a click without a pointer. */
const activate = (el: HTMLElement) => act(async () => void el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 })));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('WordRow', () => {
  const marks: Mark[] = ['anchored', 'gone', 'adrift', 'gone', 'anchored'];
  const row = (m: Mark[] | undefined, done: () => void) => <WordRow length={5} letters={[...'crane']} marks={m} onRevealDone={done} />;
  it('washes new marks in once, over 700 ms for five letters', async () => {
    const done = vi.fn();
    await show(row(undefined, done));
    await show(row(marks, done));
    const el = () => host.querySelector('[role="img"]')!;
    expect(el().getAttribute('aria-busy')).toBe('true');
    expect(host.querySelectorAll('.wpk-tile[data-mark]')).toHaveLength(0);
    await wait(130);
    expect(host.querySelectorAll('.wpk-tile[data-mark]')).toHaveLength(1);
    await wait(568);
    expect(done).not.toHaveBeenCalled();
    await wait(3);
    expect(done).toHaveBeenCalledTimes(1);
    expect(el().getAttribute('aria-label')).toBe('Guess: C anchored, R gone, A adrift, N gone, E anchored.');
    await show(row([...marks], done));
    await wait(1000);
    expect(done).toHaveBeenCalledTimes(1);
  });
  it('shows marks it mounts with at once', async () => {
    const done = vi.fn();
    await show(row(marks, done));
    expect(host.querySelectorAll('.wpk-tile[data-mark]')).toHaveLength(5);
    await wait(1000);
    expect(done).not.toHaveBeenCalled();
  });
});

describe('TraceGrid', () => {
  const cells = [...'tideslotkelpraft'];
  const at = (cell: number) => host.querySelectorAll<HTMLElement>('[role="gridcell"]')[cell];
  const picked = () => [...host.querySelectorAll('[role="gridcell"]')].flatMap((el, i) => (el.getAttribute('aria-selected') === 'true' ? [i] : []));

  it('taps a word out and commits it exactly once', async () => {
    const onCommit = vi.fn(() => 'ok' as const);
    const onPathChange = vi.fn();
    await show(<TraceGrid size={4} cells={cells} mode="adjacent" onCommit={onCommit} onPathChange={onPathChange} />);
    for (const c of [0, 1, 2, 3]) await activate(at(c));
    expect(at(2).getAttribute('aria-label')).toBe('row 1, column 3, letter D, 3 of 4 in path');
    await activate(at(12));
    expect(picked()).toEqual([0, 1, 2, 3]);
    await activate(at(3));
    expect(onCommit).toHaveBeenCalledExactlyOnceWith([0, 1, 2, 3]);
    expect(onPathChange).toHaveBeenLastCalledWith([]);
    expect(host.querySelector('p[aria-live]')?.textContent).toBe('TIDE, caught');
    expect(picked()).toEqual([]);
  });
  it('clears with the button, and does nothing while concealed', async () => {
    const onCommit = vi.fn();
    const grid = (concealed: boolean) => <TraceGrid size={4} cells={cells} mode="adjacent" onCommit={onCommit} concealed={concealed} />;
    await show(grid(false));
    for (const c of [0, 5]) await activate(at(c));
    await activate(named('Clear'));
    expect(picked()).toEqual([]);
    await activate(at(0));
    await show(grid(true));
    expect(picked()).toEqual([]);
    await activate(at(1));
    expect(picked()).toEqual([]);
    expect(at(0).getAttribute('aria-label')).toBe('row 1, column 1, hidden letter');
    expect(onCommit).not.toHaveBeenCalled();
  });
  it('line mode: start, crooked end, straight end', async () => {
    const onCommit = vi.fn();
    await show(<TraceGrid size={8} cells={Array.from({ length: 64 }, () => 'a')} mode="line" onCommit={onCommit} />);
    await activate(at(0));
    await activate(at(10));
    expect(host.querySelector('p[aria-live]')?.textContent).toBe('Not in a straight line.');
    expect(picked()).toEqual([0]);
    await activate(at(18));
    expect(onCommit).toHaveBeenCalledExactlyOnceWith([0, 9, 18]);
  });
});

describe('LetterKeyboard', () => {
  it('names its keys and ignores what is not available', async () => {
    const onKey = vi.fn();
    const onEnter = vi.fn();
    await show(<LetterKeyboard onKey={onKey} onEnter={onEnter} onBackspace={() => undefined} layout="abc" keyMarks={{ a: 'adrift' }} disabledKeys={['b']} enterDisabled />);
    await activate(named('A, adrift'));
    await activate(named('B, not available'));
    await activate(named('Enter'));
    expect(onKey.mock.calls).toEqual([['a']]);
    expect(onEnter).not.toHaveBeenCalled();
  });
  it('gives physical keys to the newest keyboard, never to fields or shortcuts', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const board = (onKey: (ch: string) => void, id: string) => <LetterKeyboard key={id} onKey={onKey} onEnter={() => undefined} onBackspace={() => undefined} layout="qwerty" />;
    await show(<>{board(first, 'one')}<input /></>);
    const press = (target: EventTarget, init: KeyboardEventInit) => act(async () => void target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })));
    await press(document.body, { key: 'K' });
    await press(host.querySelector('input')!, { key: 'e' });
    await press(document.body, { key: 'r', ctrlKey: true });
    expect(first.mock.calls).toEqual([['k']]);
    await show(<>{board(first, 'one')}{board(second, 'two')}</>);
    await press(document.body, { key: 'p' });
    expect(second.mock.calls).toEqual([['p']]);
    expect(first).toHaveBeenCalledTimes(1);
  });
});

describe('Enter on a hardware keyboard', () => {
  const press = (target: EventTarget, key: string) => act(async () => void target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
  it('sends the word after a button was tapped, and presses a button reached with Tab', async () => {
    const onEnter = vi.fn();
    await show(<><button type="button">Elsewhere</button><LetterKeyboard onKey={() => undefined} onEnter={onEnter} onBackspace={() => undefined} layout="qwerty" /></>);
    const button = named('Elsewhere');
    // Tapped: it keeps the focus, but the player goes on typing.
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    button.focus();
    await press(button, 'k');
    await press(button, 'Enter');
    expect(onEnter).toHaveBeenCalledTimes(1);
    // Even without a letter in between.
    await press(button, 'Enter');
    expect(onEnter).toHaveBeenCalledTimes(2);
    // Walked to with Tab: Enter belongs to the button…
    button.blur();
    await press(document.body, 'Tab');
    button.focus();
    await press(button, 'Enter');
    expect(onEnter).toHaveBeenCalledTimes(2);
    // …until the player types again.
    await press(button, 'e');
    await press(button, 'Enter');
    expect(onEnter).toHaveBeenCalledTimes(3);
  });
});

describe('RoundTimer', () => {
  it('expires once per end time, late mounts included', async () => {
    const onExpire = vi.fn();
    const start = now();
    await show(<RoundTimer endsAt={start + 2000} onExpire={onExpire} />);
    expect(host.querySelector('[role="timer"]')?.textContent).toContain('0:02');
    await wait(1700);
    expect(onExpire).not.toHaveBeenCalled();
    await wait(2000);
    expect(onExpire).toHaveBeenCalledTimes(1);
    await show(<RoundTimer endsAt={start + 9000} onExpire={onExpire} />);
    await wait(8000);
    expect(onExpire).toHaveBeenCalledTimes(2);
    await show(<RoundTimer key="late" endsAt={start} onExpire={onExpire} />);
    expect(onExpire.mock.calls.length).toBeGreaterThan(2);
  });
  it('waits while paused and never expires in calm mode', async () => {
    const onExpire = vi.fn();
    const onFinish = vi.fn();
    const endsAt = now() + 1000;
    await show(<RoundTimer endsAt={endsAt} paused onExpire={onExpire} />);
    await wait(3000);
    expect(onExpire).not.toHaveBeenCalled();
    await show(<RoundTimer endsAt={endsAt} calm onFinish={onFinish} onExpire={onExpire} />);
    await wait(3000);
    expect(host.textContent).toContain('No clock');
    await activate(named('Done'));
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onExpire).not.toHaveBeenCalled();
    await show(<RoundTimer endsAt={endsAt} onExpire={onExpire} />);
    await wait(300);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});

describe('vouching', () => {
  const otter = { fur: '#8a5a3b', belly: '#e8d3b0' };
  const people: { me: KitPerson; partner: KitPerson } = {
    me: { id: 'me', name: 'Robin', color: '#1e9e94', joinedAt: 2, otter },
    partner: { id: 'you', name: 'Sam', color: '#e8674f', joinedAt: 1, otter },
  };
  const entry: LexiconEntry = { word: 'snorfle', status: 'asked', askedBy: 'you', askedIn: 'nowhere', askedAt: 0, asks: 1 };
  const inbox = (decide: () => Promise<void>) => (
    <DemoMembersContext value={people}><VouchInboxView variant="list" pendingForMe={[entry]} decide={decide} /></DemoMembersContext>
  );

  it('saves a verdict after four seconds, and not after an undo', async () => {
    const decide = vi.fn(() => Promise.resolve());
    await show(inbox(decide));
    await activate(named('Vouch for snorfle'));
    await wait(3900);
    await activate(named('Undo'));
    await wait(5000);
    expect(decide).not.toHaveBeenCalled();
    await activate(named('Not this time, snorfle'));
    await wait(4100);
    expect(decide).toHaveBeenCalledExactlyOnceWith('snorfle', 'declined');
  });
  it('saves at once when the screen is left', async () => {
    const decide = vi.fn(() => Promise.resolve());
    await show(inbox(decide));
    await activate(named('Vouch for snorfle'));
    await show(null);
    expect(decide).toHaveBeenCalledExactlyOnceWith('snorfle', 'vouched');
  });
  it('returns the row with a kind word when saving fails', async () => {
    const decide = vi.fn(() => Promise.reject(new OfflineError()));
    await show(inbox(decide));
    await activate(named('Vouch for snorfle'));
    await wait(4100);
    expect(host.textContent).toContain("You're offline. This will keep.");
    expect(named('Vouch for snorfle')).toBeTruthy();
  });
  it('has something to say without a partner', async () => {
    await show(<VouchPrompt word="snorfle" moduleId="word-demo" onDone={() => undefined} />);
    expect(host.textContent).toContain('Once your partner joins the Raft');
    await show(<VouchInboxView pendingForMe={[entry]} decide={() => Promise.resolve()} />);
    expect(host.textContent).toBe('');
  });
});
