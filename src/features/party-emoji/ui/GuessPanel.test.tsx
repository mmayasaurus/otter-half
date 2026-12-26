// @vitest-environment happy-dom
// The phrase and the spares must not be anywhere in the guesser's page while a glyph is open (spec 10.9).
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toConfig } from '../logic/compose';
import { gameMove } from '../logic/game';
import type { GlyphMove, GlyphRound, GlyphState } from '../logic/types';
import { GuessPanel } from './GuessPanel';

vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()),
  useConnection: () => ({ online: true, syncing: false, pendingWrites: 0 }),
}));
vi.mock('@/core/services', async (original) => ({ ...(await original<typeof import('@/core/services')>()), useMySetting: (_k: string, d: unknown) => [d, () => undefined] }));
vi.mock('../hooks/people', () => ({ useWho: () => (id: string) => ({ id, name: id === 'mia' ? 'Mia' : 'Leo', color: '' }) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true; // happy-dom rejects a cancelled animation, browsers do not mind

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const config = toConfig({ rid: 'k1', glyph: ['🛏️', '🥷', '🏃'], spares: ['🥶', '🌙'], pick: { id: 'egm-x', text: 'stealing the blankets', tier: 2, cat: 'us', src: 'card', alts: ['hogging the duvet'] } });
function roundAfter(moves: GlyphMove[]): GlyphRound {
  const start: GlyphState = { ...config, guesses: [], spares: [], outcome: null, points: 0 };
  return {
    id: 'm1', config, state: moves.reduce((s, m) => gameMove(s, m, 0, { now: 1 }), start), makerId: 'mia', guesserId: 'leo', iMade: false,
    status: 'active', moveCount: moves.length, startedAt: 1, updatedAt: 1, finishedAt: null, pending: false,
  };
}
const play = vi.fn(async () => ({ ok: true }) as const);
const render = (moves: GlyphMove[]): void => {
  act(() => root.render(<GuessPanel round={roundAfter(moves)} play={play} frame={(p) => <div>{p.children}{p.footer}</div>} />));
};
const page = (): string => document.documentElement.outerHTML.toLowerCase();

describe('GuessPanel', () => {
  it('shows the shape, and nothing of the phrase or the spares', () => {
    render([]);
    expect(host.querySelector('[data-testid="blanks"]')?.getAttribute('aria-label')).toBe('word 1, 8 letters; the; word 3, 8 letters');
    expect(host.querySelector('[data-testid="worth"]')?.textContent).toContain('Worth 2 now');
    for (const secret of ['stealing', 'blankets', 'hogging', 'duvet', '🥶', '🌙', 'egm-x']) expect(page()).not.toContain(secret);
  });
  it('fills in a found word and lets out one spare after a miss', () => {
    render([{ k: 'guess', t: 'cold blankets' }]);
    expect(host.querySelector('[data-testid="blanks"]')?.getAttribute('aria-label')).toBe('word 1, 8 letters; the; word 3, found: blankets');
    expect(host.querySelector('[data-testid="spares"]')?.textContent).toContain('🥶');
    expect(host.textContent).toContain('2 tries left');
    for (const secret of ['stealing', 'duvet', '🌙']) expect(page()).not.toContain(secret);
  });
  it('keeps a repeated guess from costing a try, and says why', async () => {
    render([{ k: 'guess', t: 'red fox' }]);
    const field = host.querySelector('input')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, 'Red  Fox');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => { field.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(play).not.toHaveBeenCalled();
    expect(host.textContent).toContain('You tried that one already.');
  });
});
