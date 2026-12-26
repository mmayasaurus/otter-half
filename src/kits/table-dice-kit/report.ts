// luckReport: the friendly wording over luckStats. Same rolls in, same sentence out, on both phones.
import type { LuckReport, Seat } from '@/kits/table-core-kit';
import { HEADLINES } from './copy';
import { luckStats, soloSeat } from './luck';
import { diceText } from './records';
import type { LuckLineId, LuckOptions, LuckStats, RollRecord, SeatLuck } from './types';

type Line = LuckReport['lines'][number];

const NONE = '–';
const hundredths = (n: number): number => Math.round(n * 100);
const twoPlaces = (n: number): string => (hundredths(n) / 100).toFixed(2);
const runText = (n: number): string => (n === 1 ? '1 roll' : `${n} rolls`);

function bankFor(s: LuckStats, o: LuckOptions): readonly string[] {
  const { band, favoured, seats } = s;
  if (band === 'thin') return HEADLINES.thin;
  if (band === 'even') return HEADLINES.even;
  if (soloSeat(seats) !== null && favoured === null) return HEADLINES.stingy;
  const named = Boolean(o.names) && favoured !== null;
  const fitting = (bank: readonly string[]): readonly string[] => bank.filter((line) => line.includes('{name}') === named);
  // "Ran high" or "loved" next to an average at or below the expected one would contradict the panel's own numbers.
  // The leaned lines only compare the seats, so they stay true.
  const modest = favoured !== null && hundredths(seats[favoured].mean!) <= hundredths(s.expectedMean);
  if (modest && (o.highIsGood === false || band === 'loved')) return fitting(HEADLINES.higher);
  if (o.highIsGood === false) return fitting(HEADLINES.highNeutral);
  if (band === 'loved') return named ? HEADLINES.loved : HEADLINES.lovedNameless;
  return named ? HEADLINES.leaned : HEADLINES.leanedNameless;
}

function headline(s: LuckStats, o: LuckOptions): string {
  const bank = bankFor(s, o);
  const [a, b] = s.seats;
  const text = bank[(a.dice + b.dice + a.sum + b.sum) % bank.length]!;
  const name = o.names && s.favoured !== null ? o.names[s.favoured] : '';
  // A replacer function, so a name containing "$&" is not treated as a pattern.
  const said = text.replace('{name}', () => name);
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** One line, or null when neither seat has data for it. */
function line(id: LuckLineId, s: LuckStats, o: LuckOptions, numberOf: (roll: RollRecord) => number): Line | null {
  const { seats, sides } = s;
  const good = o.highIsGood !== false;
  const each = (fn: (seat: SeatLuck) => string): [string, string] => [fn(seats[0]), fn(seats[1])];
  const usual = `${Math.max(seats[0].typicalRun, seats[1].typicalRun)} or so is normal`;
  if (seats[0].rolls + seats[1].rolls === 0) return null;
  switch (id) {
    case 'dice':
      return { label: 'Dice rolled', values: each((x) => String(x.dice)) };
    case 'mean':
      return {
        label: 'Average pips',
        values: each((x) => (x.mean === null ? NONE : twoPlaces(x.mean))),
        expected: twoPlaces(s.expectedMean),
      };
    case 'doubles':
      if (seats[0].pairRolls + seats[1].pairRolls === 0) return null;
      return {
        label: 'Doubles',
        values: each((x) => (x.pairRolls === 0 ? NONE : `${x.doubles} of ${x.pairRolls}`)),
        expected: `about 1 in ${sides}`,
      };
    case 'top':
      return {
        label: sides === 6 ? 'Sixes rolled' : 'Top faces rolled',
        values: each((x) => (x.dice === 0 ? NONE : `${x.top} of ${x.dice}`)),
        expected: `about 1 in ${sides}`,
      };
    case 'hot':
      return { label: good ? 'Longest hot run' : 'Longest high run', values: each((x) => (x.rolls === 0 ? NONE : runText(x.hotRun))), expected: usual };
    case 'cold':
      return { label: good ? 'Longest cold run' : 'Longest low run', values: each((x) => (x.rolls === 0 ? NONE : runText(x.coldRun))), expected: usual };
    case 'best':
      return {
        label: good || o.rate ? 'Luckiest roll' : 'Standout roll',
        values: each((x) => (x.best ? `${diceText([...x.best.fresh].sort((p, q) => q - p))} (#${numberOf(x.best.roll)})` : NONE)),
      };
  }
}

function defaultLines(s: LuckStats, o: LuckOptions): LuckLineId[] {
  const seats: Seat[] = [0, 1];
  const counted = s.seats[0].rolls + s.seats[1].rolls;
  const dice = s.seats[0].dice + s.seats[1].dice;
  const everyPair = counted > 0 && seats.every((i) => s.seats[i].pairRolls === s.seats[i].rolls);
  // Every counted roll has at least one fresh die, so "as many dice as rolls" means exactly one each.
  const everySingle = counted > 0 && dice === counted;
  const ids: LuckLineId[] = ['dice', 'mean'];
  if (o.countDoubles ?? everyPair) ids.push('doubles');
  if (everySingle) ids.push('top');
  ids.push('hot');
  if (!everySingle || o.rate) ids.push('best');
  return ids;
}

/** The luck panel of a result card: one headline and a few lines, values in seat order. */
export function luckReport(rolls: readonly RollRecord[], o: LuckOptions = {}): LuckReport {
  const s = luckStats(rolls, o);
  const ids = o.lines ?? defaultLines(s, o);
  // The number RollHistory prints beside the same roll, so a claim here can be looked up there.
  const inOrder = [...rolls].sort((a, b) => a.commitNo - b.commitNo);
  const numberOf = (roll: RollRecord): number => inOrder.indexOf(roll) + 1;
  return { headline: headline(s, o), lines: ids.map((id) => line(id, s, o, numberOf)).filter((l): l is Line => l !== null) };
}
