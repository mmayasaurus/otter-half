// Small builders for the tests in this folder.
import type { Pick, PickDoc, PickResult } from '../types';
import { numberOptions } from './options';

export const ANA = 'mem-ana';
export const BO = 'mem-bo';
export const T0 = Date.UTC(2026, 4, 12, 18, 0);

export function pickOf(patch: Partial<PickDoc> & { titles?: string[]; id?: string } = {}): Pick {
  const { titles = ['Tacos', 'Soup', 'Toast', 'Curry', 'Pasta'], id = 'pick-1', ...rest } = patch;
  return {
    id, v: 1, question: 'Dinner?', emoji: '🍜', mode: 'swipe', stage: 'swipe', status: 'open',
    ...numberOptions(titles.map((title) => ({ title }))), by: ANA, createdAt: T0, movedAt: T0, ...rest,
  };
}
export const decided = (result: Partial<PickResult> = {}, patch: Parameters<typeof pickOf>[0] = {}): Pick =>
  pickOf({ status: 'decided', ...patch, result: { winner: 'o01', via: 'match', at: T0, ...result } });
