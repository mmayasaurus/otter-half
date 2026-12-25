import { expect, it } from 'vitest';
import { botMove } from './bot';
import { deserializeState, serializeState } from './codec';
import { applyMove, createState } from './engine';
import { freePlayLevel, generateLevel } from './levels/generate';
import { sgRng } from './prng';
import type { Move, SgState } from './types';

interface Doc { packed: string; seq: number; last: Move; }

/** The receiving phone's half of the contract in spec 3.7. */
function receive(local: SgState, localSeq: number, doc: Doc): { state: SgState; animated: boolean } {
  if (doc.seq === localSeq + 1) {
    const r = applyMove(local, doc.last);
    if (r.tally.valid && serializeState(r.state) === doc.packed) return { state: r.state, animated: true };
  }
  return { state: deserializeState(doc.packed), animated: false };
}

it('two phones passing { move, packed } stay identical for 40 alternating moves', () => {
  const level = freePlayLevel(20261, 40);
  const phones = [createState(level, 5), createState(level, 5)];
  const rngs = [sgRng(1), sgRng(2)];
  let shifts = 0;
  for (let seq = 1; seq <= 40; seq++) {
    const mover = seq % 2;
    const move = botMove(phones[mover], rngs[mover], 0.8);
    const r = applyMove(phones[mover], move);
    if (r.tally.currentShifted) shifts++;
    phones[mover] = r.state;
    const wire = JSON.parse(JSON.stringify({ packed: serializeState(r.state), seq, last: move })) as Doc;
    const got = receive(phones[1 - mover], seq - 1, wire);
    expect(got.animated).toBe(true);
    phones[1 - mover] = got.state;
    expect(serializeState(phones[0])).toBe(serializeState(phones[1]));
  }
  expect(shifts).toBe(10);
  expect(phones[0]).toEqual(phones[1]);
  expect(phones[0].status).toBe('won');
});

it('a phone that drifted apart notices and heals by adopting the packed board', () => {
  const level = freePlayLevel(3, 20);
  const a = createState(level, 9);
  const stale = { ...a, rng: a.rng + 1 };
  const move = botMove(a, sgRng(1), 1);
  const next = applyMove(a, move).state;
  const got = receive(stale, 0, { packed: serializeState(next), seq: 1, last: move });
  expect(got.animated).toBe(false);
  expect(got.state).toEqual(next);
});

it('a rescue board travels both ways unchanged', () => {
  const def = generateLevel(20, 4);
  let mine = createState(def, 2);
  const rng = sgRng(6);
  while (mine.movesLeft > 3 && mine.status === 'playing') mine = applyMove(mine, botMove(mine, rng, 0)).state;
  let theirs = deserializeState(serializeState(mine));
  expect(theirs).toEqual(mine);
  for (let k = 0; k < 2 && theirs.status === 'playing'; k++) theirs = applyMove(theirs, botMove(theirs, rng, 1)).state;
  expect(deserializeState(serializeState(theirs))).toEqual(theirs);
});
