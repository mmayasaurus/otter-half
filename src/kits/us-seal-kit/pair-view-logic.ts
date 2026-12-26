// What SealedPairView shows for a state: the clams, one friendly line, the spoken equivalent and the possible
// actions. Pure, so every state can be checked without rendering.
import type { ClamState } from './Clam';
import { PAIR_SPOKEN, fill, pairLine, type PairSlot } from './copy';
import { clockLabel, dayGap, dayLabel, localDayOf } from './envelope-logic';
import type { PairState } from './types';

export type SpokenKey = keyof typeof PAIR_SPOKEN;
export interface PairScene {
  mine: ClamState;
  theirs: ClamState;
  /** the clam that holds something I can open or am waiting for */
  glowMine: boolean;
  glowTheirs: boolean;
  line: string;
  spoken: string;
  /** mine will drift over: the small print under the line */
  hint?: string;
  /** 'together' = the ceremony; 'letter' = a lone part I may read */
  open?: 'together' | 'letter';
  showTheirBody: boolean;
  showMyBody: boolean;
  canChange: boolean;
  canSendNow: boolean;
  canRemove: boolean;
}

/** "today at 19:05", "tomorrow at 07:30", otherwise "14 Feb"; `on` adds the preposition a date needs. For moments to come. */
export function whenPhrase(at: number, now: number, on: boolean): string {
  const today = localDayOf(now);
  const gap = dayGap(today, localDayOf(at));
  if (gap === 0) return `today at ${clockLabel(at)}`;
  if (gap === 1) return `tomorrow at ${clockLabel(at)}`;
  return `${on ? 'on ' : ''}${dayLabel(localDayOf(at), today)}`;
}

export function pairScene(state: PairState<unknown>, o: { name: string; now: number; quiet?: boolean; waiting?: string }): PairScene {
  const { mine, theirs, status } = state;
  const readable = theirs?.via !== undefined && !theirs.removed;
  const seen = state.seenAt !== undefined;
  const vars: Record<string, string | undefined> = { name: o.name };
  if (state.opensAt !== undefined) {
    vars.day = whenPhrase(state.opensAt, o.now, false);
    vars.on = whenPhrase(state.opensAt, o.now, true);
  }
  // Seeded by the moment it was sealed, so a pair keeps its line and different pairs differ.
  const seed = mine?.sealedAt ?? theirs?.sealedAt ?? theirs?.teaser ?? o.name;
  const say = (slot: PairSlot, spoken: SpokenKey): { line: string; spoken: string } =>
    ({ line: pairLine(slot, seed, vars, o.quiet), spoken: fill(PAIR_SPOKEN[spoken], vars) });

  let text: { line: string; spoken: string };
  let open: PairScene['open'];
  if (theirs?.removed) text = say('theyRemoved', 'theyRemoved');
  else if (mine?.removed) {
    // They may still have answered after I took mine away. That answer is theirs to give and mine to read.
    if (readable && !seen) {
      text = say('lateAnswer', 'lateAnswer');
      open = 'letter';
    } else if (theirs && !readable && state.waiting === 'sync') text = say('sync', 'theirsWaitingSync');
    else if (theirs && !readable && state.waiting === 'rule') text = say('rule', 'theirsOnlyRule');
    else text = say('iRemoved', 'iRemoved');
  }
  else if (status === 'empty') text = say('empty', 'empty');
  else if (status === 'mine-only') {
    if (mine?.openToPartner === 'released') text = say('authorReleased', 'mineReleased');
    else if (mine?.openToPartner === 'lapsed') text = say('authorLapsed', 'mineLapsed');
    else if (state.opensAt !== undefined) {
      text = o.now >= state.opensAt ? say('authorRule', 'mineRuleOpen') : say('rule', 'mineOnlyRule');
    }
    else text = o.waiting ? { line: o.waiting, spoken: fill(PAIR_SPOKEN.mineOnly, vars) } : say('waiting', 'mineOnly');
  } else if (status === 'theirs-only') {
    if (readable) {
      text = theirs?.via === 'released' ? say('sentAhead', 'theirsAhead')
        : theirs?.via === 'rule' ? say('ruleOpen', 'theirsRuleOpen') : say('letter', 'theirsLetter');
      if (!seen) open = 'letter';
    } else if (state.waiting === 'sync') text = say('sync', 'theirsWaitingSync');
    else if (state.waiting === 'rule') text = say('rule', 'theirsOnlyRule');
    else text = say('theirsWaiting', 'theirsOnly');
  } else if (status === 'both') {
    if (readable) {
      text = say('bothIn', 'both');
      open = 'together';
    } else if (state.waiting === 'rule') text = say('rule', 'bothWaitingRule');
    else text = say('sync', 'bothWaitingSync');
  } else text = { line: '', spoken: PAIR_SPOKEN.revealed };

  const over = mine?.openToPartner === 'released' || mine?.openToPartner === 'lapsed'
    || (mine?.openToPartner === 'rule' && state.opensAt !== undefined && o.now >= state.opensAt);
  const sealedMine: ClamState = over ? 'ajar' : 'sealed';
  const scene: PairScene = {
    ...text,
    mine: !mine ? 'dim' : mine.removed || status === 'revealed' ? 'open' : status === 'both' && mine.openToPartner === 'pair' ? 'sealed' : sealedMine,
    theirs: !theirs ? 'dim' : theirs.removed ? 'open' : status === 'revealed' ? 'open'
      : (status === 'theirs-only' || mine?.removed) && readable ? (seen ? 'open' : 'ajar') : 'sealed',
    glowMine: open === 'together',
    glowTheirs: open !== undefined || (status === 'theirs-only' && !readable),
    showTheirBody: readable && (status === 'revealed' || (status === 'theirs-only' && seen)),
    showMyBody: !!mine && !mine.removed && (status === 'revealed' || (status === 'mine-only' && mine.locked)),
    canChange: !!mine && !mine.locked && !mine.removed,
    canSendNow: !!mine && !mine.removed && mine.openToPartner === false && status === 'mine-only',
    canRemove: !!mine && mine.locked && !mine.removed && status !== 'both',
  };
  if (open) scene.open = open;
  if (status === 'mine-only' && mine?.lapsesAt !== undefined && mine.openToPartner === false) {
    scene.hint = pairLine('lapseHint', 0, { on: whenPhrase(mine.lapsesAt, o.now, true) }, o.quiet);
  }
  return scene;
}
