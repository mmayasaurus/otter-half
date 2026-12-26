// So Far: what is new, in about twenty seconds (spec 4.4).
import type { MemberId } from '@/kits/rpg-engine';
import { CARD_LINES, OPENERS, type OpenerSet } from '../content/openers';
import { say } from '../content/strings';
import type { Facts } from './facts';
import { choose, NO_NAMES, tell, tellMany, type Names } from './tell';

export type CardKind = 'choice' | 'roll' | 'setback' | 'fray';
export interface Card { kind: CardKind; f: Facts; text: string }
export interface TaleLine { f: Facts; text: string; score: number }
export interface Recap { opener: string; tale: TaleLine[]; cards: Card[] }

export const WORDS_MAX = 75;
const TALE_MAX = 3;
const MANY_FROM = 3;
const MANY_WEIGHT = 4;

const WEIGHT: Readonly<Record<string, number>> = {
  'line.tied': 9, 'run.snarl': 8, 'star.named': 8, 'splice.first': 6, 'twokey.made': 6, 'hero.sworn': 5, 'level.up': 5, errand: 5,
  'path.taken': 5, 'knack.picked': 5, 'run.tieup': 4, 'run.scene': 4, 'run.knotty': 4, 'station.built': 4, 'gift.given': 4,
  'run.camp': 3, 'kettle.answered': 3, 'run.regroup': 3, 'galley.page': 3, 'fish.first': 3,
  'run.untangle': 2, 'fray.held': 2, 'errand.back': 2, 'waymark.left': 2,
};
const SCENES = new Set(['run.scene', 'run.tieup']);
const TANGLES = new Set(['run.untangle', 'run.knotty', 'run.snarl']);

export const countWords = (s: string): number => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
export const wordsOf = (r: Recap): number => [r.opener, ...r.tale.map((l) => l.text), ...r.cards.map((c) => c.text)].reduce((n, s) => n + countWords(s), 0);

const newestFirst = (x: Facts, y: Facts): number => y.at - x.at || (y.id < x.id ? -1 : 1);
const bare = (s: string): string => s.trim().replace(/\.$/, '');
const tidy = (s: string): string => s.replace(/([.!?…])\./g, '$1');
/** The best of a list by a chain of numbers, largest first; the newest wins a draw. */
function top(list: readonly Facts[], ...by: ((f: Facts) => number)[]): Facts | undefined {
  return [...list].sort((x, y) => by.map((g) => g(y) - g(x)).find((d) => d !== 0) ?? newestFirst(x, y))[0];
}

interface Readers { me: MemberId; partner: MemberId | null; names?: Names }

function cardsOf(all: readonly Facts[], { me, partner, names = NO_NAMES }: Readers): Card[] {
  const used = new Set<string>();
  const cards: Card[] = [];
  const add = (kind: CardKind, f: Facts | undefined, text: (f: Facts) => string): void => {
    if (!f) return;
    used.add(f.id);
    cards.push({ kind, f, text: tidy(text(f)) });
  };
  const free = (test: (f: Facts) => boolean): Facts[] => all.filter((f) => !used.has(f.id) && f.result !== 'withdrew' && test(f));

  add('choice', top(free((f) => SCENES.has(f.kind) && f.pick !== undefined), (f) => Number(f.how !== undefined), (f) => Number(f.by !== me)), (f) => {
    const pick = bare(f.pick!);
    if (f.how === 'in-sync') return say('card.choice.sync', { pick });
    return (f.how === 'sway' || f.how === 'coin') && f.other !== undefined
      ? say('card.choice.split', { pick, other: bare(f.other) }) : say('card.choice.plain', { pick });
  });

  const flourish = top(free((f) => f.band === 'flourish'), (f) => f.total ?? -1);
  add('roll', flourish ?? top(free((f) => TANGLES.has(f.kind) && (f.best ?? 0) > 0), (f) => f.best!), (f) => {
    if (f.band !== 'flourish') return say('card.roll.tug', { best: f.best! });
    const trait = f.trait === undefined ? undefined : names.trait(f.trait);
    return trait !== undefined && f.total !== undefined ? say('card.roll.dice', { trait, total: f.total }) : say('card.roll.flourish');
  });

  add('setback', top(free((f) => f.band === 'setback' || f.kind === 'run.regroup')), (f) => f.setbackLine ?? choose(CARD_LINES.setback, f.id)!.text);

  const orders = top(free((f) => f.kind === 'fray.held' && f.frayFor === me));
  const stoodIn = top(free((f) => TANGLES.has(f.kind) && f.fray && f.result !== 'regroup' && partner !== null && f.by === partner));
  add('fray', orders ?? stoodIn, (f) => {
    const skill = f.fraySkill === undefined ? undefined : names.skill(f.fraySkill);
    return f.frayRule !== undefined && skill !== undefined ? say('card.fray.rule', { rule: f.frayRule, skill }) : choose(CARD_LINES.fray, f.id)!.text;
  });
  return cards;
}

function taleOf(all: readonly Facts[], cards: readonly Card[], { partner, names = NO_NAMES }: Readers): TaleLine[] {
  const told = new Set(cards.map((c) => c.f.id));
  const tied = new Set(all.filter((f) => f.kind === 'line.tied').map((f) => f.chapterId));
  const small = all.filter((f) => f.kind === 'run.untangle' && f.result !== 'withdrew').sort(newestFirst);
  const many = small.length >= MANY_FROM;
  const score = (f: Facts): number =>
    (f.result === 'withdrew' ? 1 : WEIGHT[f.kind] ?? 1) + (partner !== null && f.by === partner ? 3 : f.by === 'both' ? 1 : 0);

  const lines: TaleLine[] = all
    .filter((f) => !told.has(f.id) && !(f.kind === 'run.tieup' && tied.has(f.chapterId)) && !(many && small.includes(f)))
    .map((f) => ({ f, score: score(f), text: '' }));
  const fresh = small.find((f) => !told.has(f.id));
  if (many && fresh) lines.push({ f: fresh, score: MANY_WEIGHT, text: tellMany(small[0]!, small.length, names) });

  lines.sort((x, y) => y.score - x.score || newestFirst(x.f, y.f));
  const kinds = new Set<string>();
  const first = lines.filter((l) => !kinds.has(l.f.kind) && kinds.add(l.f.kind)).slice(0, TALE_MAX);
  if (first.length < TALE_MAX && first[0]) {
    const second = lines.find((l) => l.f.kind === first[0]!.f.kind && l !== first[0]);
    if (second) first.push(second);
  }
  return first.map((l) => ({ ...l, text: l.text || tell(l.f, names) })).sort((x, y) => -newestFirst(x.f, y.f));
}

export function composeRecap(entries: readonly Facts[], o: Readers & { set: OpenerSet }): Recap | null {
  const newest = [...entries].sort(newestFirst)[0];
  if (!newest) return null;
  const opener = choose(OPENERS[o.set], newest.id)!.text;
  const cards = cardsOf(entries, o);
  let tale = taleOf(entries, cards, o);
  // a story needs at least one sentence: with nothing left to tell, the last card gives its page back
  while (tale.length === 0 && cards.length > 0) {
    cards.pop();
    tale = taleOf(entries, cards, o);
  }
  const recap: Recap = { opener, tale, cards };
  while (wordsOf(recap) > WORDS_MAX && recap.tale.length > 1) {
    const least = recap.tale.reduce((x, y) => (y.score < x.score || (y.score === x.score && newestFirst(y.f, x.f) > 0) ? y : x));
    recap.tale = recap.tale.filter((l) => l !== least);
  }
  while (wordsOf(recap) > WORDS_MAX && recap.cards.length > 0) recap.cards.pop();
  return recap;
}

/** Dabble is moved by a tied line and by a star, and pleased about everything else. */
export const moved = (r: Recap): boolean => [...r.tale, ...r.cards].some(({ f }) => f.kind === 'line.tied' || f.kind === 'star.named');
