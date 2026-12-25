import { describe, expect, it } from 'vitest';
import { bagOf, bagSize, createStream, makeBag } from './bag';
import { BAG_KINDS } from './pieces';
import { createSim, pieceRng } from './sim';

describe('the bag', () => {
  it('holds each of the nine once, with a pearl in every third bag', () => {
    const r = pieceRng(99);
    for (let b = 0; b < 30; b++) {
      const bag = makeBag(b, r);
      expect(bag).toHaveLength(bagSize(b));
      for (const kind of BAG_KINDS) expect(bag.filter((k) => k === kind)).toHaveLength(1);
      expect(bag.includes('pearl')).toBe(b % 3 === 2);
    }
  });

  // GOLDEN: if this ever changes, every stored seed changes its pieces and RULES_VERSION must be bumped.
  it('deals a fixed sequence for seed 12345', () => {
    expect(createStream(pieceRng(12345)).slice(0, 28).join(' ')).toMatchInlineSnapshot(`"twig swash cleat hook backwash boot plank crate elbow elbow cleat swash twig hook backwash boot plank crate swash backwash pearl plank twig elbow cleat hook boot crate"`);
  });

  it('agrees with itself for 500 pieces, and with the simulation queue', () => {
    const a = createStream(pieceRng(7));
    const b = createStream(pieceRng(7));
    expect(a.slice(0, 500)).toEqual(b.slice(0, 500));
    expect(createSim({ mode: 'endless', seed: 7, comfort: 'calm' }).queue.slice(0, 6)).toEqual(a.slice(0, 6));
  });

  it('knows which bag a position is in', () => {
    let at = 0;
    for (let bag = 0; bag < 9; bag++) {
      for (let i = 0; i < bagSize(bag); i++) expect(bagOf(at++)).toEqual({ bagNo: bag, offset: i });
    }
  });
});
