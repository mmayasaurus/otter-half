// @vitest-environment happy-dom
// The browser offers its install prompt long before this kit's screens are loaded: shell.ts keeps it, platform.ts uses it.
import { act } from 'react';
import { renderHookOnce } from './renderHook';
import { describe, expect, it, vi } from 'vitest';
import '../shell';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const offer = () => {
  const prompt = vi.fn(async () => {});
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  window.dispatchEvent(event);
  return { event, prompt };
};

describe('the install prompt', () => {
  it('that came before platform.ts was loaded is still there, once; a later one is noticed', async () => {
    const { event, prompt } = offer();
    expect(event.defaultPrevented).toBe(true);
    const { useInstallState } = await import('../platform');
    const hook = await renderHookOnce(useInstallState);
    expect(hook.now().canPrompt).toBe(true);
    await act(async () => expect(await hook.now().prompt()).toBe('accepted'));
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(hook.now().canPrompt).toBe(false);
    expect(await hook.now().prompt()).toBe('unavailable');
    act(() => void offer());
    expect(hook.now().canPrompt).toBe(true);
    await hook.done();
  }, 60_000); // loading the module is slow on a busy machine
});
