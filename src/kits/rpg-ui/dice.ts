// What a stored roll looks like and how it reads aloud. The engine decided it; nothing here rolls anything.
import type { CheckBand } from '@/kits/rpg-engine';
import { BAND_INFO, COPY, say } from './copy';
import { warnOnce } from './num';

export function validDice(dice: number[]): boolean {
  return (dice.length === 2 || dice.length === 3) && dice.every((d) => Number.isInteger(d) && d >= 1 && d <= 6);
}

/** Which dice were kept, left to right. A `kept` that does not fit falls back to the two highest. */
export function diceLayout(dice: number[], kept: [number, number]): { face: number; kept: boolean }[] {
  if (dice.length <= 2) return dice.map((face) => ({ face, kept: true }));
  const want = [...kept] as number[];
  const out = dice.map((face) => {
    const i = want.indexOf(face);
    if (i >= 0) want.splice(i, 1);
    return { face, kept: i >= 0 };
  });
  if (want.length === 0) return out;
  warnOnce(`kept ${kept.join(', ')} is not part of the roll ${dice.join(', ')}`);
  const best = dice.map((face, i) => ({ face, i })).sort((a, b) => b.face - a.face || a.i - b.i).slice(0, 2).map((d) => d.i);
  return dice.map((face, i) => ({ face, kept: best.includes(i) }));
}

/** "Rolled 5, 2 and 5. Kept 5 and 5. Plus 2. Total 12. Flourish." */
export function rollSentence(dice: number[], kept: [number, number], modifier: number, band: CheckBand): string {
  const [a = 0, b = 0, c = 0] = dice;
  const parts = [dice.length === 3 ? say(COPY.rolledThree, { a, b, c }) : say(COPY.rolledTwo, { a, b })];
  if (dice.length === 3) parts.push(say(COPY.keptTwo, { a: kept[0], b: kept[1] }));
  if (modifier !== 0) parts.push(say(modifier > 0 ? COPY.plus : COPY.minus, { n: Math.abs(modifier) }));
  parts.push(say(COPY.total, { n: kept[0] + kept[1] + modifier }), `${BAND_INFO[band].label.replace('!', '')}.`);
  return parts.join(' ');
}

/** "5 + 5 + 2 = " without the total, which counts up on screen. */
export function sumLine(kept: [number, number], modifier: number): string {
  const tail = modifier === 0 ? '' : modifier > 0 ? ` + ${modifier}` : ` - ${-modifier}`;
  return `${kept[0]} + ${kept[1]}${tail} =`;
}

export function plainBand(total: number): CheckBand {
  return total >= 12 ? 'flourish' : total >= 10 ? 'clean' : total >= 7 ? 'mixed' : 'setback';
}

/** The compact OddsHint phrase, from the chance that it works out at all. */
export function oddsPhrase(odds: Record<CheckBand, number>): string {
  const p = odds.mixed + odds.clean + odds.flourish;
  return say(p >= 85 ? COPY.oddsSure : p >= 60 ? COPY.oddsLikely : p >= 40 ? COPY.oddsEven : COPY.oddsLong);
}
