// Decks and phones for the kit's own tests.
import { defineDeck } from '../defineDeck';
import { DeckEngine, type EngineInputs } from '../engine';
import type { Card, CustomCard, Dealt, Deck, DeckDef, Depth, PackDef } from '../types';
import { FakeRaft, type FakePhone } from './fakeDb';

export type Line = { text: string };
export const SPACE = { id: 'space-1', createdAt: 0 };
export const A = 'm-aaa';
export const B = 'm-bbb';
export const DAY = 86_400_000;

export function lineCard(i: number, extra: Partial<Card<Line>> = {}, prefix = 'tt'): Card<Line> {
  return { id: `${prefix}-${String(i).padStart(4, '0')}`, depth: ((i % 3) + 1) as Depth, heat: 0,
    category: `c${i % 7}`, text: `line ${i}`, ...extra };
}
export function lineCards(n: number, extra: (i: number) => Partial<Card<Line>> = () => ({}), prefix?: string): Card<Line>[] {
  return Array.from({ length: n }, (_, k) => lineCard(k + 1, extra(k + 1), prefix));
}
export function pack(cards: Card<Line>[], extra: Partial<PackDef<Line>> = {}): PackDef<Line> {
  return { id: 'core', title: 'Core', blurb: 'All of it.', kind: 'core', maxHeat: 1, count: cards.length,
    load: async () => cards, ...extra };
}

let serial = 0;
/** A deck with its own id, so that no test sees the cached packs of another. */
export function testDeck(packs: PackDef<Line>[], extra: Partial<DeckDef<Line>> = {}): Deck<Line> {
  return defineDeck<Line>({
    id: `party-test.deck${++serial}`, title: 'Test', packs,
    custom: { fromCustom: (c: CustomCard) => ({ id: c.id, depth: 2, heat: 0, text: c.text }) }, ...extra,
  });
}

export interface TestPhone {
  db: FakePhone;
  me: string;
  inputs: EngineInputs;
  finished: string[];
  engine<P>(deck: Deck<P>): DeckEngine<P>;
}

export class TestRaft {
  readonly raft = new FakeRaft();
  time = 400 * DAY;

  phone(me: string, memberIds: string[] = [A, B]): TestPhone {
    const db = this.raft.phone(me);
    const engines = new Map<unknown, DeckEngine<unknown>>();
    const phone: TestPhone = {
      db, me, inputs: { heatCap: 1, bondLevel: 1, memberIds }, finished: [],
      engine: <P,>(deck: Deck<P>) => {
        let e = engines.get(deck) as DeckEngine<P> | undefined;
        if (!e) {
          e = new DeckEngine<P>({ db, me, space: SPACE, now: () => this.time, inputs: () => phone.inputs,
            tideDone: (def, cycle) => { phone.finished.push(`${def.id}:${cycle}`); } }, deck);
          engines.set(deck, e as unknown as DeckEngine<unknown>);
        }
        return e;
      },
    };
    return phone;
  }
}

export const idsOf = (dealt: Dealt<unknown>[]): string[] => dealt.map((d) => d.id);
/** The card of a dealt entry; fails the test on a resting one. */
export function cardOf<P>(d: Dealt<P>): Card<P> {
  if (d.source === 'resting' || d.source === 'wildcard') throw new Error(`${d.id} is ${d.source}`);
  return d.card;
}
