import { describe, expect, it } from 'vitest';
import { mayReplace, toastDuration, toastStore } from './toast';

describe('word toasts', () => {
  it('protects a fresh deep find from small talk only', () => {
    const deep = { kind: 'deep-find' as const, at: 1000 };
    for (const kind of ['nice', 'repeat', 'short'] as const) {
      expect(mayReplace(deep, kind, 2199)).toBe(false);
      expect(mayReplace(deep, kind, 2200)).toBe(true);
    }
    expect(mayReplace(deep, 'unknown', 1001)).toBe(true);
    expect(mayReplace(deep, 'deep-find', 1001)).toBe(true);
    expect(mayReplace({ kind: 'nice', at: 1000 }, 'repeat', 1001)).toBe(true);
    expect(mayReplace(null, 'nice', 0)).toBe(true);
  });
  it('stays longer when there is a button to press', () => {
    expect(toastDuration('unknown', false)).toBe(1600);
    expect(toastDuration('unknown', true)).toBe(3500);
    expect(toastDuration('unknown', false, 'Robin passed on this one for now. You can ask again in 5 days.')).toBe(3200);
  });
  it('replaces at once, queues news, and empties when the last host leaves', () => {
    const leave = toastStore.addHost();
    toastStore.show({ kind: 'nice', text: 'one' });
    toastStore.show({ kind: 'repeat', text: 'two' });
    expect(toastStore.get()?.text).toBe('two');
    toastStore.showNext({ kind: 'vouch', text: 'news' });
    expect(toastStore.get()?.text).toBe('two');
    const id = toastStore.get()!.id;
    toastStore.clear(id - 1);
    expect(toastStore.get()?.text).toBe('two');
    toastStore.clear(id);
    expect(toastStore.get()?.text).toBe('news');
    leave();
    expect(toastStore.get()).toBeNull();
  });
});
