// @vitest-environment happy-dom
// The word must not be anywhere in the page while a round is open (spec 11.5).
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '@/core/match/rng';
import { GUESSER, initialState, reduceRound } from '../logic/game';
import type { RoundConfig, RoundMove, RoundView } from '../logic/types';
import { wordOf } from '../logic/secret';
import { veil } from '../logic/veil';
import { GuessView } from './GuessView';

vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()),
  useConnection: () => ({ online: true, syncing: false, pendingWrites: 0 }),
}));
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

const RID = 'round-key';
const config: RoundConfig = {
  v: 1, rid: RID, kind: 'clue', pace: 'async', tier: 2, a: veil('lighthouse keeper', RID), alts: veil('beacon watcher', RID), source: 'pack', clue: ['tall', 'lonely', 'lamp'],
};
function roundAfter(c: RoundConfig, moves: RoundMove[]): RoundView {
  const rng = createRng(RID);
  const state = moves.reduce((st, m) => reduceRound(st, m, GUESSER, { rng, now: 1 }), initialState(c));
  return {
    id: 'm1', config: c, state, drawerId: 'mia', guesserId: 'leo', iDraw: false, myTurn: state.outcome === null, status: state.outcome ? 'finished' : 'active',
    moveCount: moves.length, startedAt: 1, updatedAt: 1, finishedAt: state.outcome ? 1 : null, pending: false,
  };
}
const rt = { partnerState: 'away', here: false, typing: () => undefined, guess: () => undefined } as const;

function render(moves: RoundMove[]): RoundView {
  const round = roundAfter(config, moves);
  act(() => root.render(<GuessView round={round} play={async () => ({ ok: true })} rt={rt} frame={(p) => <div>{p.children}{p.footer}</div>} />));
  return round;
}

describe('GuessView', () => {
  it('shows blanks, clue, worth and guesses, and never the word', () => {
    const round = render([{ t: 'guess', text: 'windmill' }, { t: 'hint' }]);
    expect(host.textContent).toContain('lonely');
    expect(host.textContent).toContain('windmill');
    expect(host.querySelector('[data-testid="worth"]')?.textContent).toBe('Worth 1');
    expect(host.querySelectorAll('[data-kind="shown"]')).toHaveLength(1);
    const html = document.documentElement.outerHTML.toLowerCase();
    for (const secret of ['lighthouse', 'keeper', 'beacon', 'watcher']) expect(html).not.toContain(secret);
    expect(wordOf(round)).toBeNull();
  });
  it('tells screen readers the lengths', () => {
    render([]);
    expect(host.querySelector('[data-testid="blanks"]')?.getAttribute('aria-label')).toMatch(/10.*6/);
  });
});

it('hands the word over once there is an outcome', () => {
  expect(wordOf(roundAfter(config, [{ t: 'pass' }]))).toBe('lighthouse keeper');
});
