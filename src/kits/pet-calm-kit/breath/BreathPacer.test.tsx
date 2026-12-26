// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()),
  now: () => Date.now(),
  useSession: () => ({ status: 'ready', me: { id: 'A' }, partner: { id: 'B' }, space: { members: [{ id: 'A' }, { id: 'B' }] } }),
}));
const cue = vi.hoisted(() => vi.fn());
vi.mock('../cue', () => ({ calmCue: cue }));
import { setPref } from '@/core/prefs';
import { T0, cleanUp, mount, pass, setVisibility, useTestClock } from '../testkit';
import type { BreathSummary } from '../types';
import { takeLeftover } from '../session/checkpoint';
import { BreathPacer } from './BreathPacer';
import { modeFor } from './floaters';
import { getPattern } from './patterns';

const even = getPattern('even-tide');
const done = () => vi.fn<(s: BreathSummary) => void>();
const kinds = () => cue.mock.calls.map((c) => c[0] as string);
let page: ReturnType<typeof mount>;
const view = () => page.host.querySelector('[data-pacer]')?.getAttribute('data-pacer');
const words = () => page.host.querySelector('[data-words]')?.textContent;

beforeEach(() => {
  useTestClock();
  cue.mockClear();
  localStorage.clear();
  setPref('pet-calm-kit.breath', undefined);
  page = mount();
});
afterEach(cleanUp);

describe('BreathPacer, alone', () => {
  it('leads in, breathes with words and cues, and finishes once', async () => {
    const onDone = done();
    const onProgress = vi.fn();
    await page.render(<BreathPacer pattern={even} seconds={60} onDone={onDone} onProgress={onProgress} />);
    expect(view()).toBe('ready');
    expect(page.text()).toContain('Even Tide');
    await page.click('Begin');
    expect(view()).toBe('lead-in');
    await pass(3100);
    expect(view()).toBe('breathing');
    expect(words()).toBe('Breathe in');
    await pass(6000);
    expect(words()).toBe('Breathe out');
    expect(kinds()).toEqual(['in', 'out']);
    expect(onProgress.mock.calls.length).toBeGreaterThan(20);
    await pass(60_000);
    expect(view()).toBe('done');
    expect(kinds().at(-1)).toBe('done');
    await page.unmount();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0]).toMatchObject({ seconds: 55, cycles: 5, completed: true, counted: true, minutes: 1, patternId: 'even-tide', duet: false });
  });

  it('banks whole breaths on pause and starts the running one again on resume', async () => {
    const onDone = done();
    await page.render(<BreathPacer pattern={even} seconds={60} onDone={onDone} />);
    await page.click('Begin');
    await pass(3000 + 11_000 + 7000);
    expect(words()).toBe('Breathe out');
    await page.click('Pause');
    expect(view()).toBe('paused');
    await pass(60_000);
    await page.click('Resume');
    await pass(1600);
    expect(words()).toBe('Breathe in');
    await page.click('Finish here');
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0]).toMatchObject({ completed: false, seconds: 18 });
  });

  it('takes a double tap on Begin, Pause or Resume for one, but still pauses at once when the page is hidden', async () => {
    await page.render(<BreathPacer pattern={even} seconds={60} onDone={() => undefined} />);
    await page.click('Begin');
    await pass(250);
    await page.click('Pause');
    expect(view()).toBe('lead-in');
    await pass(4000);
    await page.click('Pause');
    await pass(250);
    await page.click('Resume');
    expect(view()).toBe('paused');
    await pass(400);
    await page.click('Resume');
    expect(view()).toBe('lead-in');
    await setVisibility('hidden');
    expect(view()).toBe('paused');
  });

  it('pauses by itself when the page is hidden and waits for a tap', async () => {
    await page.render(<BreathPacer pattern={even} seconds={60} onDone={() => undefined} />);
    await page.click('Begin');
    await pass(8000);
    await setVisibility('hidden');
    await pass(20_000);
    await setVisibility('visible');
    expect(view()).toBe('paused');
  });

  it('reports what was done when it is unmounted, and nothing before Begin', async () => {
    const onDone = done();
    await page.render(<BreathPacer pattern={even} seconds={60} onDone={onDone} />);
    await page.unmount();
    expect(onDone).not.toHaveBeenCalled();
    page = mount();
    await page.render(<BreathPacer pattern={even} seconds={60} onDone={onDone} resumeKey="t.p" />);
    await page.click('Begin');
    await pass(3000 + 35_000);
    await page.unmount();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0]).toMatchObject({ completed: false, counted: true, minutes: 1, seconds: 35 });
    expect(takeLeftover('t.p')).toBeNull();
  });

  it('keeps a checkpoint while it runs', async () => {
    await page.render(<BreathPacer pattern={even} seconds={60} onDone={() => undefined} resumeKey="t.q" />);
    await page.click('Begin');
    await pass(3000 + 34_000);
    const left = takeLeftover('t.q');
    expect(left?.elapsedSec).toBeGreaterThanOrEqual(24);
    expect(left).toMatchObject({ endedBy: 'recovered', completed: false });
  });

  it('starts by itself without controls, silent until it is tapped', async () => {
    await page.render(<BreathPacer pattern={even} seconds={60} controls="none" onDone={() => undefined} />);
    await pass(3100);
    expect(view()).toBe('breathing');
    expect(cue.mock.calls[0][1]).toMatchObject({ sound: false, haptics: true });
    await page.click('Turn on sound');
    await pass(6000);
    expect(cue.mock.calls[1][1]).toMatchObject({ sound: true });
    await setVisibility('hidden');
    await setVisibility('visible');
    expect(page.button('Resume')).toBeTruthy();
  });

  it('means it when it says "Tap anywhere for sound."', async () => {
    await page.render(<BreathPacer pattern={even} seconds={60} controls="none" onDone={() => undefined} />);
    await pass(3100);
    expect(page.text()).toContain('Tap anywhere for sound.');
    page.host.querySelector('[data-words]')?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await pass(6000);
    expect(page.text()).not.toContain('Tap anywhere for sound.');
    expect(cue).toHaveBeenLastCalledWith('out', expect.objectContaining({ sound: true }));
  });

  it('keeps the three cue channels apart', async () => {
    await page.render(<BreathPacer pattern={even} seconds={60} cues={{ sound: false, haptics: true, words: false }} onDone={() => undefined} />);
    await page.click('Begin');
    await pass(3200);
    expect(cue).toHaveBeenLastCalledWith('in', expect.objectContaining({ sound: false, haptics: true }));
    expect(words()).toBe('');
    expect(view()).toBe('breathing');
  });

  it('changes pace from the sheet, reports it, and hides the holds switch when there are none', async () => {
    const onPaceChange = vi.fn();
    const onCuesChange = vi.fn();
    await page.render(<BreathPacer pattern={getPattern('four-corners')} seconds={60} onDone={() => undefined} onPaceChange={onPaceChange} onCuesChange={onCuesChange} />);
    await page.click('Cues');
    const flip = async (label: string) => {
      const el = [...document.querySelectorAll('[role="switch"]')].find((s) => s.textContent?.includes(label));
      if (!el) throw new Error(`no switch ${label}`);
      (el as HTMLElement).click();
      await pass(50);
    };
    await flip('No holds');
    expect(onPaceChange).toHaveBeenLastCalledWith({ gentler: false, skipHolds: true });
    await flip('Vibration');
    expect(onCuesChange).toHaveBeenLastCalledWith({ sound: true, haptics: false, words: true });
    await page.render(<BreathPacer pattern={even} seconds={60} onDone={() => undefined} />);
    await page.click('Cues');
    expect(document.body.textContent).toContain('Gentler pace');
    expect(document.body.textContent).not.toContain('No holds');
  });

  it('never forgets a "No holds" choice on a pattern that has none', async () => {
    const onPaceChange = vi.fn();
    await page.render(<BreathPacer pattern={even} seconds={60} skipHolds onDone={() => undefined} onPaceChange={onPaceChange} />);
    await page.click('Cues');
    [...document.querySelectorAll<HTMLElement>('[role="switch"]')].find((s) => s.textContent?.includes('Gentler pace'))?.click();
    await pass(50);
    expect(onPaceChange).toHaveBeenLastCalledWith({ gentler: true, skipHolds: true });
  });

  it('takes a new length while it is still waiting to begin', async () => {
    const onDone = done();
    await page.render(<BreathPacer pattern={even} seconds={300} onDone={onDone} />);
    await page.render(<BreathPacer pattern={even} seconds={60} onDone={onDone} />);
    await page.click('Begin');
    await pass(3000 + 56_000);
    expect(onDone.mock.calls[0][0]).toMatchObject({ completed: true, cycles: 5 });
  });
});

describe('which otters are drawn', () => {
  it('pairs the two members, and keeps everyone else apart', () => {
    const members = ['A', 'B'];
    expect(modeFor(['B'], [], 'B', members)).toBe('solo');
    expect(modeFor(['A', 'B'], [], 'B', members)).toBe('raft');
    expect(modeFor(['B', 'A'], [], 'B', members)).toBe('me-first');
    expect(modeFor(['B', 'A'], [], 'A', members)).toBe('split');
    expect(modeFor(['A', 'B'], ['B'], 'A', members)).toBe('split');
    expect(modeFor(['x', 'y'], [], undefined, [])).toBe('split');
  });

  it('cross-fades when an echo turns solid, without disturbing the session', async () => {
    const onDone = done();
    const pacer = (echo: string[]) => <BreathPacer pattern={even} seconds={60} otters={['A', 'B']} echo={echo} onDone={onDone} />;
    const layers = () => page.host.querySelectorAll('[data-layer]').length;
    await page.render(pacer(['B']));
    await page.click('Begin');
    await pass(5000);
    expect(layers()).toBe(2);
    expect(page.host.querySelector('[data-echo]')).toBeTruthy();
    await page.render(pacer([]));
    expect(layers()).toBe(3);
    expect(page.host.querySelector('[data-echo]')).toBeTruthy();
    await pass(800);
    expect(layers()).toBe(1);
    expect(page.host.querySelector('[data-echo]')).toBeNull();
    expect(words()).toBe('Breathe in');
    await pass(60_000);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0]).toMatchObject({ duet: true, completed: true });
  });
});

describe('BreathPacer, live duet', () => {
  it('counts down, cannot pause, keeps time while hidden and ends once', async () => {
    const onDone = done();
    await page.render(<BreathPacer pattern={even} seconds={60} startAt={T0 + 5000} otters={['A', 'B']} onDone={onDone} />);
    expect(words()).toBe('Starting together in 5');
    await pass(5100);
    expect(words()).toBe('Breathe in');
    expect(page.button('Pause')).toBeUndefined();
    await setVisibility('hidden');
    await pass(6000);
    await setVisibility('visible');
    expect(words()).toBe('Breathe out');
    await pass(60_000);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0]).toMatchObject({ duet: true, completed: true, seconds: 55 });
  });

  it('shows the end frame and zero seconds when it is opened after the end', async () => {
    const onDone = done();
    await page.render(<BreathPacer pattern={even} seconds={60} startAt={T0 - 3_600_000} otters={['A', 'B']} onDone={onDone} />);
    await pass(100);
    expect(view()).toBe('done');
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0]).toMatchObject({ seconds: 0, counted: false });
    expect(cue).not.toHaveBeenCalled();
  });
});
