import { describe, expect, it } from 'vitest';
import { waysOf } from './useWays';

/** A browser history of feature paths, enough to count how many steps lead out again. */
function phone(...start: string[]) {
  const trail = ['home', ...start];
  const ways = () => {
    const [path = '/', query = ''] = trail.at(-1)!.split('?');
    return waysOf({
      path, query: new URLSearchParams(query),
      go: (sub, opts) => { if (opts?.replace) trail.pop(); trail.push(sub); },
      back: () => { trail.pop(); },
    });
  };
  return { trail, ways };
}

describe('ways in and out', () => {
  it('leaves one hub behind after a reveal opened from the hub', () => {
    const { trail, ways } = phone('/');
    ways().enter('/reveal/2026-12-25');
    expect(ways().from).toBe('hub');
    ways().leave();
    expect(trail).toEqual(['home', '/']);
  });
  it('puts a hub in place of a reveal opened by a link', () => {
    const { trail, ways } = phone('/reveal/2026-12-25');
    ways().leave();
    expect(trail).toEqual(['home', '/']);
  });
  it('comes back to the top of the hub, wherever a link had scrolled it', () => {
    const { trail, ways } = phone('/tug');
    ways().enter('/reveal/2026-12-25');
    ways().leave();
    expect(trail).toEqual(['home', '/']);
  });
  it('never piles up reveals and beaches', () => {
    const { trail, ways } = phone('/');
    ways().enter('/reveal/2026-12-25');
    ways().toShore();
    expect(trail).toEqual(['home', '/', '/shoreline?from=hub']);
    trail.push('/reveal/2026-12-20?from=shore');
    ways().toShore();
    expect(trail).toEqual(['home', '/', '/shoreline?from=hub']);
    ways().leave();
    expect(trail).toEqual(['home', '/']);
  });
  it('does not trust an origin it does not know', () => {
    expect(phone('/reveal/2026-12-25?from=elsewhere').ways().from).toBeUndefined();
  });
});
