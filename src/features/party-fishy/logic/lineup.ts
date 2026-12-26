// The line-up: the truth, your partner's fake and Barnacle's three decoys, in an order of your own (spec 4.3).
import { rng } from '@/core/gamekit';
import { checkFake, sameText, styleOption } from './fake';
import type { FactSnap, OptionId } from './types';

export interface LineupOption { id: OptionId; text: string }

/** What an option says, wherever it is shown. `partnerFake` is the fake of the person the viewer plays with. */
export function optionText(id: OptionId, fact: FactSnap, partnerFake: string | null): string {
  const raw = id === 'T' ? fact.answer : id === 'P' ? partnerFake ?? '' : fact.decoys[Number(id[1])]!;
  return styleOption(raw, fact);
}

export function buildLineup(fact: FactSnap, partnerFake: string | null, myFake: string | null, seed: string, f: number, viewerId: string): LineupOption[] {
  const ids: OptionId[] = ['T', 'D0', 'D1', 'D2'];
  if (partnerFake !== null && !sameText(partnerFake, myFake) && checkFake(partnerFake, fact) === 'ok') ids.push('P');
  return rng(`${seed}:${f}:${viewerId}`).shuffle(ids).map((id) => ({ id, text: optionText(id, fact, partnerFake) }));
}

/** Barnacle's Catch: the truth and the three decoys. */
export function soloLineup(fact: FactSnap, runId: string, i: number): LineupOption[] {
  const ids: OptionId[] = ['T', 'D0', 'D1', 'D2'];
  return rng(`${runId}:${i}`).shuffle(ids).map((id) => ({ id, text: optionText(id, fact, null) }));
}
