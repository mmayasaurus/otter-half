import { describe, expect, it } from 'vitest';
import { reloadedPath } from './reload';

const RUN = '/f/arcade-tidestack/play/endless';

describe('a page that was reloaded', () => {
  it('names the address the document was loaded with', () => {
    expect(reloadedPath({ type: 'reload', name: `https://raft.example${RUN}?x=1#y` })).toBe(RUN);
  });

  it('is not the run when the reload happened on another screen', () => {
    // Home was reloaded, then "Rising Tide" was tapped there: the run has to start.
    expect(reloadedPath({ type: 'reload', name: 'https://raft.example/' })).not.toBe(RUN);
  });

  it('is nothing for any other way in', () => {
    expect(reloadedPath({ type: 'navigate', name: `https://raft.example${RUN}` })).toBeNull();
    expect(reloadedPath({ type: 'back_forward', name: `https://raft.example${RUN}` })).toBeNull();
    expect(reloadedPath({ type: 'reload', name: 'not an address' })).toBeNull();
    expect(reloadedPath(undefined)).toBeNull();
  });
});
