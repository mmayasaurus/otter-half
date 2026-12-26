import { describe, expect, it } from 'vitest';
import { isLowering, isShareLevel, modeForShare, partnerSeesLine, shareOfItem } from './share';

describe('share dial mapping', () => {
  it('maps a step to the kit mode', () => {
    expect(modeForShare('me')).toBe('mine');
    expect(modeForShare('sky')).toBe('mine-flagged');
    expect(modeForShare('full')).toBe('mine-flagged');
  });

  it('reads the step back from a stored item', () => {
    expect(shareOfItem({ mode: 'mine', share: 'me' })).toBe('me');
    expect(shareOfItem({ mode: 'mine', share: 'full' })).toBe('me');
    expect(shareOfItem({ mode: 'mine-flagged', share: 'sky' })).toBe('sky');
    expect(shareOfItem({ mode: 'mine-flagged', share: 'full' })).toBe('full');
    expect(shareOfItem({ mode: 'mine-flagged', share: 'me' })).toBe('sky');
    expect(shareOfItem({ mode: 'parallel', share: 'full' })).toBe('full');
  });

  it('round-trips every step', () => {
    for (const s of ['me', 'sky', 'full'] as const) expect(shareOfItem({ mode: modeForShare(s), share: s })).toBe(s);
  });

  it('knows when a change shows less', () => {
    expect(isLowering('full', 'sky')).toBe(true);
    expect(isLowering('full', 'me')).toBe(true);
    expect(isLowering('sky', 'me')).toBe(true);
    expect(isLowering('me', 'full')).toBe(false);
    expect(isLowering('sky', 'sky')).toBe(false);
  });

  it('validates levels', () => {
    expect(isShareLevel('sky')).toBe(true);
    expect(isShareLevel('everyone')).toBe(false);
    expect(isShareLevel(undefined)).toBe(false);
  });

  it('explains each step, with or without a partner name', () => {
    expect(partnerSeesLine('me', 'Robin')).toContain("Robin's phone");
    expect(partnerSeesLine('me', null)).toContain("your partner's phone");
    expect(partnerSeesLine('sky', 'Robin')).toMatch(/^Robin sees a wordless glint/);
    expect(partnerSeesLine('full', '')).toMatch(/^Your partner sees the title/);
    // The kit stores a shown goal as one shared document, so nothing here may promise that the rest stays home.
    expect(partnerSeesLine('full', 'Robin')).toContain('kept on both phones');
    expect(partnerSeesLine('full', 'Robin')).not.toMatch(/never/i);
  });
});
