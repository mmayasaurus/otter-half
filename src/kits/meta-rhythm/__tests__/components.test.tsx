// @vitest-environment happy-dom
// Nothing blocks and nothing breaks while signed out, loading or alone; and each day reads out without a name.
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import * as kit from '../index';
import HomeBlock from '../blocks/HomeBlock';
import { dayAria } from '../components/TideChart';

vi.setConfig({ testTimeout: 30_000 }); // the first render also loads the UI kit and the economy

/** The kit that serves '/', if any. */
const home = vi.hoisted(() => ({ kit: null as string | null }));
vi.mock('@/core/registry', async (original) => ({
  ...(await original<typeof import('@/core/registry')>()),
  useShellRoute: () => ({ match: home.kit ? { kit: home.kit, params: {}, route: { path: '/' } } : null, loading: false }),
}));

const roots: Root[] = [];
afterEach(() => act(async () => roots.splice(0).forEach((root) => root.unmount())));

async function render(node: ReactNode): Promise<HTMLElement> {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  roots.push(root);
  await act(async () => root.render(node));
  return host;
}

it('draws every public component without a session', async () => {
  const host = await render(
    <>
      <kit.TideChart /><kit.TideChart compact /><kit.TogetherDays size="lg" /><kit.TogetherDays /><kit.PawHoldPad size={20} />
      <kit.TuckInButton /><kit.TuckInButton variant="row" /><kit.PacePicker /><kit.AshoreSheet open={false} onClose={() => {}} />
    </>,
  );
  expect(host.querySelectorAll('ul')[0]!.children).toHaveLength(7);
  expect(host.textContent).toContain('Together Days begin when your partner comes aboard.');
  expect(host.querySelector<HTMLElement>('button.mr-pad')!.style.width).toBe('96px');
  expect(host.querySelectorAll('input[type="radio"]')).toHaveLength(3);
});

it('keeps the locked Tide Goal, the host and an absent badge out of sight', async () => {
  const host = await render(<><kit.TideGoalCard /><kit.RhythmHost /><kit.AshoreBadge memberId="nobody" /></>);
  expect(host.innerHTML).toBe('');
});

it('fills a plain Home, and leaves only the Tide Goal to a Home that places the chart itself', async () => {
  const plain = await render(<HomeBlock />);
  expect(plain.querySelectorAll('button.mr-pad')).toHaveLength(1);
  expect(plain.textContent).toContain("That's me for today");
  await act(async () => roots.splice(0).forEach((root) => root.unmount()));
  const placed = await render(<><kit.TideChart compact /><section><HomeBlock /></section></>);
  expect(placed.querySelector('section')!.innerHTML).toBe('');
});

it('adds no second chart, pad or tuck-in button to a Home from a kit, even while that Home shows none', async () => {
  home.kit = 'meta-home';
  try {
    expect((await render(<HomeBlock />)).innerHTML).toBe('');
  } finally {
    home.kit = null;
  }
});

it('names the day and never a partner', () => {
  const day = { day: '2026-03-10', isToday: false, before: false, stamps: 1, held: false } as const;
  expect(dayAria({ ...day, mark: 'both' })).toBe('Tuesday: both of you were in');
  expect(dayAria({ ...day, mark: 'one', isToday: true })).toBe('Tuesday: one visit, today');
  expect(dayAria({ ...day, mark: 'none' })).toBe('Tuesday: a quiet day');
  expect(dayAria({ ...day, mark: 'none', before: true })).toBe('Tuesday: before the Raft');
});
