// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()),
  now: () => Date.now(),
  useSession: () => ({ status: 'ready', me: { id: 'A' }, partner: { id: 'B' } }),
}));
const drawn = vi.hoisted(() => vi.fn());
vi.mock('@/kits/pet-otter-kit', () => ({ Otter: (p: { memberId?: string }) => { drawn(p.memberId); return null; } }));
const cue = vi.hoisted(() => vi.fn());
vi.mock('../cue', () => ({ calmCue: cue }));
import { setPref } from '@/core/prefs';
import { cleanUp, mount, pass, setVisibility, useTestClock } from '../testkit';
import type { DeckSummary, StepDef } from '../types';
import { StepCard } from './StepCard';
import { StepDeck } from './StepDeck';

const steps: StepDef[] = [
  { id: 'paws', title: 'Paws', body: 'Press.', timeline: [{ label: 'Squeeze', seconds: 5, cue: 'in' }, { label: 'Let go', seconds: 15, cue: 'out' }], alt: { label: 'One hand', body: 'One fist.' } },
  { id: 'look', title: 'Look', body: 'Find three.' },
  { id: 'lift', title: 'Lift', body: 'Shoulders up.', seconds: 20, alt: { label: 'Seated version', body: 'In the chair.' } },
];
/** A person looks at the new card before pressing anything on it. */
const press = async (name: string) => {
  await pass(450);
  await page.click(name);
};
const timer = () => document.querySelector('[role="timer"]')?.getAttribute('aria-label');
let page: ReturnType<typeof mount>;

beforeEach(() => {
  useTestClock();
  cue.mockClear();
  setPref('pet-calm-kit.steps', { altOn: false });
  page = mount();
});
afterEach(cleanUp);

describe('StepCard', () => {
  it('is shown by my own otter, or by the one it is told', async () => {
    await page.render(<StepCard title="Wash" body="Warm water." onNext={() => undefined} />);
    expect(drawn).toHaveBeenLastCalledWith('A');
    await page.render(<StepDeck steps={steps} otterMemberId="B" onDone={() => undefined} />);
    expect(drawn).toHaveBeenLastCalledWith('B');
  });

  it('runs its timeline through both labels, cues each and ends with a tick', async () => {
    await page.render(<StepCard {...steps[0]} onNext={() => undefined} />);
    expect(timer()).toBe('Squeeze, 5 seconds left');
    await pass(900);
    await pass(5000);
    expect(timer()).toMatch(/^Let go, 1\d seconds left$/);
    await pass(15_000);
    expect(timer()).toBe('Timer finished');
    expect(cue.mock.calls.map((c) => c[0])).toEqual(['in', 'out', 'tick']);
  });

  it('keeps Next enabled, pauses the ring on a tap and moves on by itself when asked', async () => {
    const onNext = vi.fn();
    await page.render(<StepCard title="Wash" body="Warm water." seconds={15} autoAdvance onNext={onNext} />);
    expect(page.button('Next')?.disabled).toBe(false);
    await pass(900 + 5000);
    await page.click('Pause the timer');
    const held = timer();
    await pass(30_000);
    expect(timer()).toBe(held);
    await page.click('Start the timer');
    await pass(11_500);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('restarts the ring with the other version', async () => {
    await page.render(<StepCard {...steps[0]} onNext={() => undefined} />);
    await pass(4000);
    await page.click('One hand');
    expect(page.text()).toContain('One fist.');
    expect(timer()).toBe('Squeeze, 5 seconds left');
    await page.click('Standard version');
    expect(page.text()).toContain('Press.');
  });

  it('does not restart when the caller renders again with an equal inline timeline', async () => {
    const card = () => <StepCard title="Paws" body="Press." timeline={[{ label: 'Squeeze', seconds: 20 }]} onNext={() => undefined} />;
    await page.render(card());
    await pass(6000);
    const before = timer();
    await page.render(card());
    expect(timer()).toBe(before);
  });
});

describe('StepDeck', () => {
  it('reports done and skipped steps, also after going back', async () => {
    const onDone = vi.fn<(s: DeckSummary) => void>();
    await page.render(<StepDeck steps={steps} safety="stretch" onDone={onDone} />);
    await pass(20_000);
    await page.click('Next');
    await press('Skip');
    await press('Back');
    await press('Next');
    await pass(15_000);
    await page.click('Done');
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][0]).toMatchObject({ completed: true, counted: true, endedBy: 'finished', stepsDone: ['paws', 'look', 'lift'], stepsSkipped: [], elapsedSec: 36 });
    await page.unmount();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('remembers the other version across cards', async () => {
    await page.render(<StepDeck steps={steps} onDone={() => undefined} />);
    await page.click('One hand');
    await press('Next');
    await press('Next');
    expect(page.text()).toContain('In the chair.');
  });

  it("reports 'stopped' and then exits from Finish here", async () => {
    const order: string[] = [];
    await page.render(<StepDeck steps={steps} onDone={(s) => order.push(s.endedBy)} onExit={() => order.push('exit')} />);
    await press('Finish here');
    expect(order).toEqual(['stopped', 'exit']);
  });

  it('takes a double tap for one: never on to a third card, never out of the deck', async () => {
    const onDone = vi.fn();
    const onExit = vi.fn();
    await page.render(<StepDeck steps={steps} onDone={onDone} onExit={onExit} />);
    // The tap that opened the deck, still landing.
    await page.click('Next');
    expect(page.text()).toContain('1 of 3');
    for (const second of ['Next', 'Finish here', 'Skip']) {
      await press('Next');
      await pass(250);
      await page.click(second);
      expect(page.text()).toContain('2 of 3');
      await press('Back');
    }
    expect(onDone).not.toHaveBeenCalled();
    expect(onExit).not.toHaveBeenCalled();
  });

  it('starts a finished card afresh when I come back to it, instead of rushing me on', async () => {
    await page.render(<StepDeck steps={[steps[2], steps[1], steps[0]]} autoAdvance onDone={() => undefined} />);
    await pass(900 + 20_000 + 900);
    expect(page.text()).toContain('2 of 3');
    await press('Back');
    expect(timer()).toBe('20 seconds left');
    await pass(5000);
    expect(page.text()).toContain('1 of 3');
  });

  it('does not count time spent away from the page', async () => {
    const onDone = vi.fn<(s: DeckSummary) => void>();
    await page.render(<StepDeck steps={steps} onDone={onDone} />);
    await pass(10_000);
    await setVisibility('hidden');
    await pass(600_000);
    await setVisibility('visible');
    await pass(5000);
    await page.unmount();
    expect(onDone.mock.calls[0][0]).toMatchObject({ endedBy: 'left', elapsedSec: 15 });
  });

  it('is over at once when it has no steps', async () => {
    const onDone = vi.fn<(s: DeckSummary) => void>();
    await page.render(<StepDeck steps={[]} onDone={onDone} />);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(page.text()).toBe('');
  });
});
