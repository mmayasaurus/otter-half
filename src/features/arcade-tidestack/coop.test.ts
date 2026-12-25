import { describe, expect, it } from 'vitest';
import {
  IllegalPlacement, applyCoop, beforeLast, decodeCells, encodeCells, firstDoc, newVoyage, passDoc, piecesToRise, playCoop,
  readWell, turnComplete, voyageStream, type CoopAction, type CoopState,
} from './coop';
import { dropY, spawnPiece, type PieceKind } from './pieces';
import { NEED, STAGE_COUNT } from './rules';
import { grid } from './testing';

/** Drop the current piece straight down, or as far left as it goes. */
function drop(s: CoopState, dx = 0): CoopAction {
  const p = spawnPiece(s.cells, s.current, s.tide)!;
  p.x += dx;
  return { t: 'place', kind: p.kind, rot: p.rot, x: p.x, y: dropY(s.cells, p) };
}
function ready(over: Partial<CoopState>): CoopState {
  return { ...newVoyage(1), ...over };
}
const place = (kind: PieceKind, x: number, y: number, rot: 0 | 1 | 2 | 3 = 0): CoopAction => ({ t: 'place', kind, rot, x, y });

describe('placing', () => {
  it('starts with the first piece of the stream', () => {
    const s = newVoyage(42);
    expect(s.current).toBe(voyageStream(42).at(0));
    expect(s.drawn).toBe(1);
    const next = applyCoop(s, drop(s)).state;
    expect(next).toMatchObject({ current: voyageStream(42).at(1), drawn: 2, placed: 1 });
    expect(s.placed).toBe(0);
  });

  it('refuses the wrong piece, a taken spot and a floating piece', () => {
    const s = ready({ current: 'crate', cells: grid('X.......') });
    expect(() => applyCoop(s, place('plank', 0, 0))).toThrow(IllegalPlacement);
    expect(() => applyCoop(s, place('crate', 0, 0))).toThrow(IllegalPlacement);
    expect(() => applyCoop(s, place('crate', 3, 2))).toThrow(IllegalPlacement);
    expect(applyCoop(s, place('crate', 3, 0)).state.placed).toBe(1);
  });

  it('uses the pocket once per piece', () => {
    const s = ready({});
    const first = s.current;
    const a = applyCoop(s, { t: 'pocket' }).state;
    expect(a).toMatchObject({ pocket: first, drawn: 2, placed: 0, current: voyageStream(1).at(1) });
    expect(() => applyCoop(a, { t: 'pocket' })).toThrow(IllegalPlacement);
    const b = applyCoop(a, drop(a)).state;
    const c = applyCoop(b, { t: 'pocket' }).state;
    expect(c).toMatchObject({ current: first, pocket: b.current, drawn: b.drawn });
  });
});

describe('the voyage', () => {
  it('completes a stage, carries extra rows and goes slack', () => {
    const s = ready({ current: 'crate', cells: grid('XXXXXX..', 'XXXXXX..'), stageRows: NEED[1] - 1, tide: 6 });
    const { state, outcome } = applyCoop(s, place('crate', 6, 0));
    expect(outcome).toMatchObject({ cleared: [0, 1], stageDone: 1, bailed: false });
    expect(state).toMatchObject({ stage: 2, stageRows: 1, totalRows: 2, tide: 6 - 2 - 2 });
  });

  it('raises the tide every six pieces with the new stage’s number', () => {
    const plain = ready({ current: 'crate', placed: 5, stage: 4 });
    expect(piecesToRise(plain)).toBe(1);
    expect(applyCoop(plain, place('crate', 0, 0)).state.tide).toBe(2);
    const stepUp = ready({
      current: 'crate', placed: 5, stage: 3, stageRows: NEED[3] - 2, cells: grid('X.......', 'XXXXXX..', 'XXXXXX..'),
    });
    expect(applyCoop(stepUp, place('crate', 6, 0)).state).toMatchObject({ stage: 4, tide: 2 });
  });

  it('bails out over the rope and restarts only the stage', () => {
    const s = ready({
      current: 'crate', stage: 3, stageRows: 4, totalRows: 15, tide: 1, cells: grid(...Array.from({ length: 12 }, () => 'X.......')),
    });
    const { state, outcome } = applyCoop(s, place('crate', 0, 12));
    expect(outcome.bailed).toBe(true);
    expect(state).toMatchObject({ stage: 3, stageRows: 0, totalRows: 15, tide: 0, bails: 1, status: 'sailing' });
    expect(state.cells.every((v) => v === 0)).toBe(true);
  });

  it('bails out when the next piece has no room', () => {
    const s = ready({ current: 'pearl', tide: 13 - 2, cells: grid(...Array.from({ length: 5 }, () => 'XXXXXX..')), placed: 0 });
    const { state, outcome } = applyCoop(s, place('pearl', 7, 0));
    expect(outcome.bailed).toBe(true);
    expect(state.bails).toBe(1);
  });

  it('arrives in the middle of a turn', () => {
    const s = ready({ current: 'crate', stage: STAGE_COUNT, stageRows: NEED[10] - 2, cells: grid('XXXXXX..', 'XXXXXX..') });
    const action = place('crate', 6, 0);
    const { state, outcome } = applyCoop(s, action);
    expect(state.status).toBe('arrived');
    expect(outcome.stageDone).toBe(10);
    expect(turnComplete(state, [action])).toBe(true);
    expect(() => applyCoop(state, action)).toThrow(IllegalPlacement);
  });
});

describe('documents', () => {
  it('packs and unpacks the well', () => {
    const cells = grid('X..P....', 'XXXXXX.P');
    expect(decodeCells(encodeCells(cells))).toEqual(cells);
    expect(decodeCells('nope')).toBeNull();
    expect(decodeCells(undefined)).toBeNull();
  });

  it('passes a turn that a draft replay reproduces exactly', () => {
    const doc = firstDoc(77, 'ana');
    let s = readWell(doc)!;
    const actions: CoopAction[] = [];
    for (const dx of [-2, 2]) {
      const a = drop(s, dx);
      actions.push(a);
      s = applyCoop(s, a).state;
    }
    actions.push({ t: 'pocket' });
    s = applyCoop(s, { t: 'pocket' }).state;
    expect(() => passDoc(doc, actions, 'ana', 'ben')).toThrow(IllegalPlacement);
    const last = drop(s);
    actions.push(last);
    s = applyCoop(s, last).state;

    const { next, outcomes } = passDoc(doc, actions, 'ana', 'ben');
    expect(outcomes).toHaveLength(4);
    expect(next).toMatchObject({ turn: 'ben', turnNo: 2, placed: 3, startedBy: 'ana' });
    expect(readWell(next)).toEqual({ ...s, pocketUsed: false });
    const before = beforeLast(next)!;
    expect(playCoop(before, next.last!.actions).state).toEqual(s);
    expect(JSON.parse(JSON.stringify(next))).toEqual(next);
  });

  it('will not read a well from other rules', () => {
    expect(readWell({ ...firstDoc(1, 'a'), rulesVersion: 2 })).toBeNull();
    expect(readWell(undefined)).toBeNull();
    expect(beforeLast(firstDoc(1, 'a'))).toBeNull();
  });
});
