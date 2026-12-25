import { describe, expect, it } from 'vitest';
import { isPublicPath, signedOutPath } from './gate';

describe('signed-out routing', () => {
  it('lets onboarding paths through', () => {
    expect(isPublicPath('/join/K7QM2XWD')).toBe(true);
    expect(isPublicPath('/welcome/otter')).toBe(true);
    expect(signedOutPath('/join/K7QM2XWD?x=1')).toBe('/join/K7QM2XWD');
  });
  it('sends every private path to the welcome screen', () => {
    for (const p of ['/', '/settings', '/f/us-chat/new', '/joiners', '/inbox']) expect(signedOutPath(p)).toBe('/welcome');
  });
});
