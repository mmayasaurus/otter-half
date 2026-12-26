import { describe, expect, it } from 'vitest';
import { isPublicPath, pageExplainsLeaving, signedOutPath } from './gate';

describe('signed-out routing', () => {
  it('lets onboarding paths through', () => {
    expect(isPublicPath('/join/K7QM2XWD')).toBe(true);
    expect(isPublicPath('/welcome/otter')).toBe(true);
    expect(signedOutPath('/join/K7QM2XWD?x=1')).toBe('/join/K7QM2XWD');
  });
  it('knows the page that says by itself why the Raft is gone', () => {
    expect(pageExplainsLeaving('/welcome/adrift?from=join')).toBe(true);
    for (const p of ['/', '/welcome', '/adrift', '/f/welcome/adrift']) expect(pageExplainsLeaving(p)).toBe(false);
  });
  it('sends every private path to the welcome screen', () => {
    for (const p of ['/', '/settings', '/f/us-chat/new', '/joiners', '/inbox']) expect(signedOutPath(p)).toBe('/welcome');
  });
});
