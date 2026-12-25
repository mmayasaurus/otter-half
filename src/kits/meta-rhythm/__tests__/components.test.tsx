// @vitest-environment happy-dom
// Nothing blocks and nothing breaks while signed out, loading or alone; and each day reads out without a name.
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import * as kit from '../index';
import { dayAria } from '../components/TideChart';

async function render(node: ReactNode): Promise<HTMLElement> {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.body.appendChild(document.createElement('div'));
  await act(async () => createRoot(host).render(node));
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

it('names the day and never a partner', () => {
  const day = { day: '2026-03-10', isToday: false, before: false, stamps: 1, held: false } as const;
  expect(dayAria({ ...day, mark: 'both' })).toBe('Tuesday: both of you were in');
  expect(dayAria({ ...day, mark: 'one', isToday: true })).toBe('Tuesday: one visit, today');
  expect(dayAria({ ...day, mark: 'none' })).toBe('Tuesday: a quiet day');
  expect(dayAria({ ...day, mark: 'none', before: true })).toBe('Tuesday: before the Raft');
});
