import { describe, expect, it } from 'vitest';
import { detectPlatform, installOffer, showInstallHint, INSTALL_SNOOZE_MS } from './install';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';

describe('install hint', () => {
  it('detects platforms', () => {
    expect(detectPlatform(IPHONE)).toBe('ios-safari');
    expect(detectPlatform(IPHONE_CHROME)).toBe('ios-other');
    expect(detectPlatform(IPAD, 5)).toBe('ios-safari');
    expect(detectPlatform(IPAD, 0)).toBe('desktop');
    expect(detectPlatform(ANDROID)).toBe('android');
    expect(detectPlatform('')).toBe('unknown');
  });
  it('offers the right thing', () => {
    expect(installOffer({ platform: 'android', standalone: false, hasPrompt: true })).toEqual({ kind: 'prompt' });
    expect(installOffer({ platform: 'android', standalone: false, hasPrompt: false })).toEqual({ kind: 'none' });
    expect(installOffer({ platform: 'ios-safari', standalone: false, hasPrompt: false })).toEqual({ kind: 'ios-steps' });
    expect(installOffer({ platform: 'ios-other', standalone: false, hasPrompt: false })).toEqual({ kind: 'ios-open-safari' });
    expect(installOffer({ platform: 'ios-safari', standalone: true, hasPrompt: false })).toEqual({ kind: 'none' });
  });
  it('snoozes after a dismissal', () => {
    const now = 1_000_000_000_000;
    expect(showInstallHint({ kind: 'prompt' }, null, now)).toBe(true);
    expect(showInstallHint({ kind: 'prompt' }, now - 1000, now)).toBe(false);
    expect(showInstallHint({ kind: 'prompt' }, now - INSTALL_SNOOZE_MS - 1, now)).toBe(true);
    expect(showInstallHint({ kind: 'none' }, null, now)).toBe(false);
  });
});
