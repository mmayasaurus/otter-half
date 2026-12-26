import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Feature } from '@/core/registry';
import { runStarters } from './start';

const feature = (id: string, atStart?: () => void | Promise<void>): Feature => ({ id, atStart }) as unknown as Feature;

afterEach(() => vi.restoreAllMocks());

describe('runStarters', () => {
  it('runs them one after another and skips features without one', async () => {
    const seen: string[] = [];
    await runStarters([
      feature('us-a', async () => {
        await Promise.resolve();
        seen.push('a');
      }),
      feature('us-b'),
      feature('us-c', () => void seen.push('c')),
    ]);
    expect(seen).toEqual(['a', 'c']);
  });

  it('names the one that failed and goes on, whether it throws or rejects', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const last = vi.fn();
    await runStarters([
      feature('us-a', () => {
        throw new Error('no');
      }),
      feature('us-b', () => Promise.reject(new Error('no'))),
      feature('us-c', last),
    ]);
    expect(last).toHaveBeenCalledOnce();
    expect(error.mock.calls.map(([line]) => line)).toEqual(['[shell] atStart of us-a failed', '[shell] atStart of us-b failed']);
  });
});
