import { describe, expect, it } from 'vitest';
import { compareIds, createIdGenerator, idTime, randomToken } from './ids';
import { isValidBlobId, isValidName } from './protocol';

describe('newId', () => {
  it('is strictly increasing within one millisecond and when the clock steps back', () => {
    let t = 1_800_000_000_000;
    const next = createIdGenerator(() => t);
    const ids: string[] = [];
    for (let i = 0; i < 1000; i++) ids.push(next());
    t -= 60_000;
    for (let i = 0; i < 1000; i++) ids.push(next());
    t += 120_000;
    ids.push(next());
    for (let i = 1; i < ids.length; i++) expect(compareIds(ids[i - 1]!, ids[i]!)).toBe(-1);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('sorts by time across devices, whatever the randomness', () => {
    const early = createIdGenerator(() => 1_800_000_000_000, () => 0.999999)();
    const late = createIdGenerator(() => 1_800_000_000_001, () => 0)();
    expect(early < late).toBe(true);
    expect(idTime(early)).toBe(1_800_000_000_000);
  });
  it('carries into the time part instead of overflowing', () => {
    const next = createIdGenerator(() => 5, () => 1.9999999999999998);
    const a = next();
    const b = next();
    expect(b.length).toBe(18);
    expect(a < b).toBe(true);
  });
  it('makes valid names', () => {
    expect(isValidName(createIdGenerator(Date.now)())).toBe(true);
    expect(idTime('nope!')).toBeNaN();
  });
});

it('randomToken makes blob ids', () => {
  const a = randomToken(32);
  expect(isValidBlobId(a)).toBe(true);
  expect(a).not.toBe(randomToken(32));
});
