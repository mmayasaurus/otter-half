import { expect, it } from 'vitest';
import { phaseOf, type PhaseInput } from './phase';

const base: PhaseInput = {
  status: 'plan', missing: false, contentReady: true, hasBattle: true, round: 1, toPlay: false, revealDone: false, introDone: false, sealed: false,
};
const at = (p: Partial<PhaseInput>): string => phaseOf({ ...base, ...p });

it.each<[string, Partial<PhaseInput>, string]>([
  ['the run is gone', { missing: true, status: 'loading' }, 'gone'],
  ['the content is on its way', { contentReady: false }, 'loading'],
  ['the driver is loading', { status: 'loading', hasBattle: false }, 'loading'],
  ['the driver is starting', { status: 'starting', hasBattle: false }, 'loading'],
  ['a build that cannot play it', { status: 'failed', hasBattle: false }, 'failed'],
  ['a finished run without a fight', { status: 'done', hasBattle: false }, 'gone'],
  ['round one, first look', {}, 'intro'],
  ['round one, intro dismissed', { introDone: true }, 'plan'],
  ['round one, sealed before a reload', { sealed: true }, 'sealed'],
  ['round two never shows the intro', { round: 2 }, 'plan'],
  ['my plan is in', { round: 3, sealed: true }, 'sealed'],
  ['both are in', { status: 'resolving', sealed: true }, 'opening'],
  ['an exchange has arrived', { round: 2, toPlay: true }, 'reveal'],
  ['the reveal is over', { round: 2, toPlay: true, revealDone: true }, 'playback'],
  ['a reload in the middle of a playback', { round: 5, toPlay: true, revealDone: false }, 'reveal'],
  ['the last exchange of a fight that is over', { status: 'done', toPlay: true }, 'reveal'],
  ['the next plan while a playback runs', { round: 5, toPlay: true, revealDone: true, sealed: true }, 'playback'],
  ['over, and everything shown', { status: 'done' }, 'outcome'],
])('%s', (_what, input, phase) => {
  expect(at(input)).toBe(phase);
});
