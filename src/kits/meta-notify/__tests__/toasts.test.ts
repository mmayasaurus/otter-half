import { beforeEach, describe, expect, it } from 'vitest';
import { ToastQueue } from '../runtime/toasts';
import type { ToastItem } from '../runtime/toasts';

let now = 0;
let timers: { at: number; fn: () => void }[] = [];
let dead: Set<string>;
let shown: string[];
let queue: ToastQueue;

const tick = (ms: number): void => {
  const end = now + ms;
  for (;;) {
    const due = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
    if (!due) break;
    timers.splice(timers.indexOf(due), 1);
    now = due.at;
    due.fn();
  }
  now = end;
};
const bottle = (key: string): ToastItem => ({ key, kind: 'notice', title: key, noticeId: key, createdAt: now });

beforeEach(() => {
  now = 0;
  timers = [];
  dead = new Set();
  shown = [];
  queue = new ToastQueue({
    now: () => now,
    later(fn, ms) {
      const timer = { at: now + ms, fn };
      timers.push(timer);
      return () => {
        timers = timers.filter((x) => x !== timer);
      };
    },
    duration: () => 4_500, valid: (x) => !dead.has(x.key), shown: (x) => shown.push(x.key), summaryTitle: (n) => `${n} bottles`,
  });
});

describe('the toast queue', () => {
  it('shows one at a time with a breath between', () => {
    queue.attach();
    queue.push(bottle('a'));
    queue.push(bottle('b'));
    expect(queue.current()?.key).toBe('a');
    tick(4_500);
    expect(queue.current()).toBeNull();
    tick(240);
    expect(queue.current()?.key).toBe('b');
  });
  it('a fourth waiting bottle turns the queue into one summary', () => {
    queue.attach();
    for (const k of ['a', 'b', 'c', 'd', 'e']) queue.push(bottle(k));
    expect(queue.waiting()).toHaveLength(1);
    expect(queue.waiting()[0]).toMatchObject({ kind: 'summary', title: '4 bottles', link: '/inbox' });
    for (const k of ['f', 'g', 'h']) queue.push(bottle(k));
    expect(queue.waiting()).toEqual([expect.objectContaining({ title: '7 bottles', count: 7 })]);
  });
  it('a repeat changes the words in place', () => {
    queue.attach();
    queue.push(bottle('a'));
    tick(4_000);
    queue.push({ ...bottle('a'), title: 'newer' });
    expect(queue.current()?.title).toBe('newer');
    tick(4_000);
    expect(queue.current()?.title).toBe('newer');
    tick(500);
    expect(queue.current()).toBeNull();
  });
  it('waits for a host, and for every hold to end; old and finished ones are dropped', () => {
    queue.push(bottle('early'));
    expect(shown).toEqual([]);
    const free = queue.hold('calm');
    const free2 = queue.hold('reveal');
    queue.attach();
    tick(200_000);
    queue.push(bottle('fresh'));
    queue.push(bottle('done'));
    free();
    free();
    expect(queue.held()).toBe(true);
    tick(100_000);
    dead.add('done');
    free2();
    expect(queue.held()).toBe(false);
    expect(queue.current()?.key).toBe('fresh');
    expect(queue.waiting()).toEqual([]);
  });
  it('pauses under a finger', () => {
    queue.attach();
    queue.push(bottle('a'));
    tick(4_000);
    queue.pause();
    tick(60_000);
    expect(queue.current()?.key).toBe('a');
    queue.resume();
    tick(800);
    expect(queue.current()).toBeNull();
  });
  it('drops what was handled elsewhere, on screen or waiting', () => {
    queue.attach();
    queue.push(bottle('a'));
    queue.push(bottle('b'));
    dead.add('a').add('b');
    queue.sweep();
    expect(queue.current()).toBeNull();
    tick(1_000);
    expect(shown).toEqual(['a']);
  });
});
