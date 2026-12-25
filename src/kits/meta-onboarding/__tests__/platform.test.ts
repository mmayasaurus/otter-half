import { describe, expect, it } from 'vitest';
import { detectPlatform, platformFamily } from '../platform';
import type { Platform } from '../types';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko)';

const TABLE: [string, string, number, string, Platform][] = [
  ['iPhone Safari', `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`, 5, 'iPhone', 'ios-safari'],
  ['iPad that says it is an iPad', 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1', 5, 'iPad', 'ios-safari'],
  ['iPad posing as a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15', 5, 'MacIntel', 'ios-safari'],
  ['iPhone Chrome', `${IPHONE} CriOS/137.0.7151.79 Mobile/15E148 Safari/604.1`, 5, 'iPhone', 'ios-other'],
  ['iPhone Firefox', `${IPHONE} FxiOS/139.0 Mobile/15E148 Safari/605.1.15`, 5, 'iPhone', 'ios-other'],
  ['iPhone Edge', `${IPHONE} Version/18.0 EdgiOS/136.0.3240.91 Mobile/15E148 Safari/604.1`, 5, 'iPhone', 'ios-other'],
  ['iPhone DuckDuckGo', `${IPHONE} Version/18.5 Mobile/15E148 DuckDuckGo/7 Safari/605.1.15`, 5, 'iPhone', 'ios-other'],
  ['iPhone Instagram', `${IPHONE} Mobile/22F76 Instagram 383.0.0.29.80 (iPhone16,2; iOS 18_5; en_GB; en; scale=3.00; 1290x2796; 741255124)`, 5, 'iPhone', 'ios-inapp'],
  ['iPhone Facebook', `${IPHONE} Mobile/22F76 [FBAN/FBIOS;FBAV/516.0.0.45.97;FBBV/738118201;FBDV/iPhone16,1]`, 5, 'iPhone', 'ios-inapp'],
  ['iPhone Google app', `${IPHONE} GSA/371.0.767000000 Mobile/15E148 Safari/604.1`, 5, 'iPhone', 'ios-inapp'],
  ['Android Chrome', `${ANDROID} Chrome/137.0.0.0 Mobile Safari/537.36`, 5, 'Linux armv81', 'android-chromium'],
  ['Android Samsung browser', 'Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36', 5, 'Linux armv8l', 'android-chromium'],
  ['Android Edge', `${ANDROID} Chrome/137.0.0.0 Mobile Safari/537.36 EdgA/137.0.3296.54`, 5, 'Linux armv81', 'android-chromium'],
  ['Android Firefox', 'Mozilla/5.0 (Android 15; Mobile; rv:139.0) Gecko/139.0 Firefox/139.0', 5, 'Linux armv81', 'android-other'],
  ['Android web view', 'Mozilla/5.0 (Linux; Android 14; SM-A546B Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/137.0.0.0 Mobile Safari/537.36', 5, 'Linux armv81', 'android-inapp'],
  ['Android Instagram', `${ANDROID} Chrome/137.0.0.0 Mobile Safari/537.36 Instagram 383.0.0.29 Android`, 5, 'Linux armv81', 'android-inapp'],
  ['a real Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36', 0, 'MacIntel', 'desktop'],
  ['Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36', 0, 'Win32', 'desktop'],
  ['Windows with a touch screen', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:139.0) Gecko/20100101 Firefox/139.0', 10, 'Win32', 'desktop'],
];

describe('detectPlatform', () => {
  it.each(TABLE)('%s', (_name, ua, touch, platform, want) => expect(detectPlatform(ua, touch, platform)).toBe(want));
  it('groups into families', () => {
    expect((['ios-safari', 'ios-inapp', 'android-other', 'desktop'] as Platform[]).map(platformFamily)).toEqual(['ios', 'ios', 'android', 'desktop']);
  });
});
