// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()),
  now: () => Date.now(),
}));
import { PREF, setPref } from '@/core/prefs';
import { PREF_KEYS } from '../prefs';
import { cleanUp, mount, pass, useTestClock } from '../testkit';
import * as engine from './engine';
import { SoundscapeBar } from './SoundscapeBar';
import { FakeContext, resetAudio } from './testaudio';

let page: ReturnType<typeof mount>;
/** The marked stop-after choice of each bar on the page. */
const marked = () =>
  [...document.querySelectorAll('[role="group"][aria-label="Stop after"]')].map((g) =>
    [...g.querySelectorAll('[aria-pressed="true"]')].map((b) => b.textContent).join(),
  );

beforeEach(async () => {
  useTestClock();
  vi.stubGlobal('AudioContext', FakeContext);
  resetAudio();
  setPref(PREF.music, true);
  setPref(PREF.sound, true);
  setPref(PREF_KEYS.sound, undefined);
  engine.setStopAfter(1800);
  page = mount();
});
afterEach(async () => {
  engine.stop(0);
  await pass(200);
  await cleanUp();
});

describe('SoundscapeBar', () => {
  it('marks the stop-after that is really in force, on every bar', async () => {
    await page.render(
      <>
        <SoundscapeBar />
        <SoundscapeBar />
      </>,
    );
    expect(marked()).toEqual(['30 min', '30 min']);
    await page.click('5 min');
    expect(marked()).toEqual(['5 min', '5 min']);
    await act(async () => engine.play('drizzle', { stopAfterSec: 900 }));
    await pass(100);
    expect(marked()).toEqual(['15 min', '15 min']);
    expect(page.text()).toContain('Fades out in 15 min');
    await act(async () => engine.setStopAfter(null, { remember: false }));
    await pass(100);
    expect(marked()).toEqual(['Off', 'Off']);
    await act(async () => engine.setStopAfter(45 * 60, { remember: false }));
    await pass(100);
    expect(marked()).toEqual(['45 min', '45 min']);
  });

  it('names what is playing even when it only offers something else', async () => {
    await page.render(<SoundscapeBar only={['swell']} defaultId="swell" />);
    expect(page.button('Play Swell')).toBeTruthy();
    await act(async () => engine.play('drizzle'));
    await pass(100);
    expect(page.button('Stop Drizzle on Kelp')).toBeTruthy();
    expect(page.button('Stop Swell')).toBeUndefined();
    await page.click('🌊Swell');
    await pass(100);
    expect(engine.getState().playing).toBe('swell');
    expect(page.button('Stop Swell')).toBeTruthy();
  });
});
