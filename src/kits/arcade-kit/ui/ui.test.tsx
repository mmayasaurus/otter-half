// @vitest-environment happy-dom
// The parts of the screens a picture cannot prove: what a tap does and when, and that a pause stays a pause.
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { MotionGlobalConfig } from 'motion/react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Member } from '@/core/sdk';
import { holdNews, tellNews } from '../store/quiet';
import type { ChallengeView, DailyView, RunOutcome, RunResult, VersusLink } from '../types';
import { ChallengeReveal } from './Challenge';
import { PeopleProvider } from './common';
import { HoldingYourSpot } from './Holding';
import { LiveLobby } from './Live';
import { DipCard } from './Lobby';
import { ResultsScreen } from './Results';
import { ArcadeShell } from './Shell';
import { withControls } from '../store/linkEngine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// The test DOM rejects a cancelled browser animation, which no browser reports; jump to the end instead.
MotionGlobalConfig.skipAnimations = true;
vi.setConfig({ testTimeout: 40_000 });

const look = { fur: '#8a5a3c', belly: '#e8cfa8', eyes: 'round' } as const;
const MARA: Member = { id: 'ma', name: 'Mara', color: '#2a9d8f', otter: look, joinedAt: 1 };
const JO: Member = { id: 'jo', name: 'Jo', color: '#e76f51', otter: look, joinedAt: 2 };

let box: HTMLElement;
let root: Root;
const show = (node: ReactNode, partner: Member | null = JO) =>
  act(async () => root.render(<PeopleProvider value={{ me: MARA, partner }}>{node}</PeopleProvider>));
const find = (testId: string) => document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
const tap = (testId: string) => act(async () => find(testId)!.click());
const wait = (ms: number) => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
});

const result: RunResult = {
  gameId: 'arcade-tidestack', variantId: 'sprint', seed: 1, rulesVersion: 1, score: 12400, durationMs: 60_000, comfort: 'calm',
  context: { kind: 'free' },
};
const outcome: RunOutcome = {
  personalBest: true, raftBest: false, previousBest: 11200, countedAs: 'free',
  rewards: [{ moment: 'run.personal-best', shells: 3, pearls: 0, xp: 1 }],
};

describe('ResultsScreen', () => {
  it('ignores the thumb that was still playing, then retries on a real tap', async () => {
    const onRetry = vi.fn();
    let at = 5000;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => at);
    await show(<ResultsScreen result={result} outcome={undefined} onRetry={onRetry} onExit={() => {}} />);
    at += 200;
    await tap('ak-retry');
    expect(onRetry).not.toHaveBeenCalled();
    at += 100;
    await tap('ak-retry');
    expect(onRetry).toHaveBeenCalledTimes(1);
    clock.mockRestore();
  });

  it('adds the credits when the outcome arrives', async () => {
    await show(<ResultsScreen result={result} outcome={undefined} onRetry={() => {}} onExit={() => {}} />);
    expect(find('ak-rewards')).toBeNull();
    await show(<ResultsScreen result={result} outcome={outcome} onRetry={() => {}} onExit={() => {}} />);
    expect(find('ak-rewards')!.textContent).toContain('3');
    expect(box.textContent).toContain('11,200');
  });

  it('keeps a new best to itself for as long as it is open', async () => {
    const tell = vi.fn();
    await show(<ResultsScreen result={result} outcome={undefined} onRetry={() => {}} onExit={() => {}} />);
    holdNews({ run: result, tell, seal: () => {}, undo: () => {} });
    await wait(1800); // longer than a game without this screen would get
    expect(tell).not.toHaveBeenCalled();
    await show(null);
    expect(tell).toHaveBeenCalledTimes(1);
    tellNews();
    expect(tell).toHaveBeenCalledTimes(1);
  });

  it('works without a partner and offers no challenge then', async () => {
    await show(<ResultsScreen result={result} outcome={outcome} onRetry={() => {}} onExit={() => {}} />, null);
    expect(find('ak-results')).not.toBeNull();
    expect(find('ak-challenge')).toBeNull();
  });
});

describe('ArcadeShell', () => {
  it('pauses when the page goes to the background and stays paused until the player resumes', async () => {
    const seen: boolean[] = [];
    function Game() {
      const [paused, setPaused] = useState(false);
      seen.push(paused);
      return <ArcadeShell gameId="arcade-tidestack" hud={null} paused={paused} onPausedChange={setPaused} onQuit={() => {}} howTo={[]} />;
    }
    await show(<Game />);
    const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    expect(seen.at(-1)).toBe(true);
    state.mockReturnValue('visible');
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    await wait(50);
    expect(seen.at(-1)).toBe(true);
    await tap('ak-resume');
    expect(seen.at(-1)).toBe(false);
    state.mockRestore();
  });
});

describe('ArcadeShell leaving', () => {
  const leaveRow = () => [...document.querySelectorAll<HTMLElement>('button')].find((el) => el.textContent?.trim() === 'Leave')!;
  const open = async (saved: boolean, onQuit: () => void) => {
    const clock = vi.spyOn(performance, 'now');
    clock.mockReturnValue(1000);
    const shell = (paused: boolean) => (
      <ArcadeShell gameId="arcade-sand-sketches" hud={null} paused={paused} onPausedChange={() => {}} onQuit={onQuit} howTo={[]} saved={saved} />
    );
    await show(shell(false));
    clock.mockReturnValue(61_000);
    await show(shell(true));
    clock.mockRestore();
  };
  it('asks first once a run has been going for a while', async () => {
    const onQuit = vi.fn();
    await open(false, onQuit);
    expect(find('ak-comfort-note')!.textContent).toContain('next dip');
    await act(async () => leaveRow().click());
    expect(onQuit).not.toHaveBeenCalled();
  });
  it('asks nothing and promises nothing about the next dip when the board saves itself', async () => {
    const onQuit = vi.fn();
    await open(true, onQuit);
    expect(find('ak-comfort-note')!.textContent).not.toContain('next dip');
    await act(async () => leaveRow().click());
    expect(onQuit).toHaveBeenCalledTimes(1);
  });
});

describe('ChallengeReveal', () => {
  const view: ChallengeView = {
    id: 'c1', gameId: 'arcade-tidestack', variantId: 'sprint', seed: 1, rulesVersion: 1, style: 'blind', status: 'revealed',
    createdBy: JO.id, createdAt: 0, expiresAt: 259_200_000, role: 'answerer', theirsIn: true, attemptsLeft: 0, canPlay: false, seen: false,
    winner: JO.id, payout: { shellsEach: 5, pearls: 0, xp: 6 },
    mine: { score: 7000, durationMs: 1, comfort: 'rolling', at: 1 }, theirs: { score: 12400, durationMs: 1, comfort: 'calm', at: 1 },
  };
  it('says nothing about the scores before it is opened', async () => {
    await show(<ChallengeReveal view={view} onDone={() => {}} />);
    expect(box.textContent).not.toMatch(/12,400|7,000|takes the knot/);
    expect(find('ak-reveal')).not.toBeNull();
  });
  it('goes straight to the still result once it has been watched', async () => {
    await show(<ChallengeReveal view={{ ...view, seen: true }} onDone={() => {}} />);
    expect(find('ak-reveal')).toBeNull();
    expect(find('ak-reveal-line')!.textContent).toContain('12,400 to 7,000');
  });
});

describe('HoldingYourSpot', () => {
  const labels = () => [...box.querySelectorAll('button')].map((b) => b.textContent);
  const hold = (over: object) => show(
    <HoldingYourSpot status="partner-away" awayReason="left" onKeepWaiting={() => {}} onContinueSolo={() => {}} onSaveForLater={() => {}} {...over} />,
  );
  it('offers a board to go on with only when there is one', async () => {
    await hold({});
    expect(labels()).toEqual(['Keep waiting', 'Continue solo', 'Save for later']);
    await hold({ finished: true });
    expect(labels()).toEqual(['Keep waiting', 'Count mine as a solo dip', 'Save for later']);
    await hold({ finished: true, soloRuns: false });
    expect(labels()).toEqual(['Keep waiting', 'Save for later']);
    await hold({ soloRuns: false });
    expect(labels()).toContain('Continue solo');
    await hold({ finished: true, awayReason: 'round-void' });
    expect(labels()).toEqual(['Back to the start line', 'Save for later']);
  });
});

describe('LiveLobby', () => {
  const nothing = () => {};
  const link = (): VersusLink<unknown, unknown> => withControls({
    status: 'idle', seed: 0, sharedNow: () => 0, setReady: nothing, send: nothing, onEvent: () => nothing, publishView: nothing,
    finishRound: nothing, rounds: [], series: { myWins: 0, partnerWins: 0, need: 1 }, rematch: nothing, leave: nothing,
  }, {
    gameId: 'arcade-tidestack', variantId: 'endless', versionsDiffer: false, partnerReady: false,
    freshSeries: nothing, backToLobby: nothing, continueSolo: nothing, saveForLater: nothing,
  });
  it('names the variant, or the live mode when the game has a name for it', async () => {
    await show(<LiveLobby link={link()} />);
    expect(box.textContent).toContain('Rising Tide');
    await show(<LiveLobby link={link()} subtitle="Swell Duel" />);
    expect(box.textContent).toContain('Swell Duel');
    expect(box.textContent).not.toContain('Rising Tide');
  });
});

describe('DipCard', () => {
  const dip = { score: 5000, durationMs: 1, comfort: 'rolling', at: 1 } as const;
  const day: DailyView = {
    raftDay: '2026-12-25', gameId: 'arcade-tidestack', variantId: 'sprint', seed: 1, rulesVersion: 1, mine: dip, theirs: dip,
    theirsIn: true, revealed: true, pairScore: 71, closed: false, canPlay: false,
  };
  it('does not tell the pair score before the shells have been opened', async () => {
    await show(<DipCard view={{ ...day, unopened: true }} />);
    expect(box.textContent).not.toContain('71');
    await show(<DipCard view={day} />);
    expect(box.textContent).toContain('Pair score 71');
  });
});
