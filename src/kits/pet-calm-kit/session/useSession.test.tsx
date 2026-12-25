// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()),
  now: () => Date.now(),
  useSession: () => ({ status: 'ready', me: { id: 'A' }, partner: { id: 'B' } }),
}));
import type { SessionHandle, SessionSummary, UseSessionOpts } from '../types';
import { T0, cleanUp, mount, pass, setVisibility, useTestClock } from '../testkit';
import { takeLeftover } from './checkpoint';
import { useSession } from './useSession';

let session: SessionHandle;
function Probe(props: UseSessionOpts) {
  session = useSession(props);
  return <output>{session.elapsedSec}</output>;
}

beforeEach(useTestClock);
afterEach(cleanUp);

describe('useSession under StrictMode', () => {
  it('runs to the end and finishes exactly once', async () => {
    const onFinish = vi.fn<(s: SessionSummary) => void>();
    const page = mount();
    await page.render(<Probe plannedSec={5} onFinish={onFinish} />);
    expect(onFinish).not.toHaveBeenCalled();
    session.start();
    await pass(2100);
    expect(page.text()).toBe('2');
    await pass(4000);
    expect(session.state).toBe('done');
    await page.unmount();
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0][0]).toMatchObject({ endedBy: 'finished', completed: true, elapsedSec: 5 });
  });

  it("calls onFinish once with 'left' when it unmounts mid-run", async () => {
    const onFinish = vi.fn<(s: SessionSummary) => void>();
    const page = mount();
    await page.render(<Probe plannedSec={180} onFinish={onFinish} />);
    session.start();
    await pass(40_000);
    await page.unmount();
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0][0]).toMatchObject({ endedBy: 'left', elapsedSec: 40, counted: true, minutes: 1 });
  });

  it('catches up after a long time in the background', async () => {
    const onFinish = vi.fn<(s: SessionSummary) => void>();
    const page = mount();
    await page.render(<Probe plannedSec={60} onFinish={onFinish} />);
    session.start();
    await pass(10_000);
    await setVisibility('hidden');
    vi.setSystemTime(T0 + 600_000);
    await setVisibility('visible');
    expect(session).toMatchObject({ state: 'done', elapsedSec: 60 });
    expect(onFinish).toHaveBeenCalledTimes(1);
    await page.unmount();
  });

  it('leaves a checkpoint a killed page can be recovered from, and clears it when it ends normally', async () => {
    const page = mount();
    await page.render(<Probe plannedSec={180} resumeKey="t.focus" onFinish={() => undefined} />);
    session.start();
    await pass(47_000);
    const raw = localStorage.getItem('oh.pref.pet-calm-kit.cp.t.focus');
    expect(raw).toContain('lastAliveAt');
    const left = takeLeftover('t.focus');
    expect(left?.endedBy).toBe('recovered');
    expect(left?.elapsedSec).toBeGreaterThanOrEqual(37);
    expect(left?.elapsedSec).toBeLessThanOrEqual(47);
    session.stop();
    await pass(0);
    expect(takeLeftover('t.focus')).toBeNull();
    await page.unmount();
  });
});
