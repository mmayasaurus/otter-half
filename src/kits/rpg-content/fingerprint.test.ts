import { describe, expect, it } from 'vitest';
import core from './core';
import { fingerprint } from './fingerprint';
import { WRITE, readRecord, writeRecord } from './testing/files';
import { CONTENT_V } from './version';

interface Record_ { contentV: number; mechanics: string }

describe('fingerprint.json', () => {
  it('matches the core, or CONTENT_V has moved on', () => {
    const now: Record_ = { contentV: CONTENT_V, mechanics: fingerprint(core) };
    const kept = readRecord<Record_>('fingerprint.json');
    if (WRITE) {
      if (kept && kept.mechanics !== now.mechanics && kept.contentV >= CONTENT_V)
        throw new Error('The mechanics changed: raise CONTENT_V in version.ts by 1, then write the record.');
      writeRecord('fingerprint.json', now);
      return;
    }
    expect(kept, 'fingerprint.json is out of date: raise CONTENT_V by 1 if mechanics changed, then run with RPG_LOCK_WRITE=1').toEqual(now);
  });
});

describe('fingerprint', () => {
  const copy = () => structuredClone(core);
  it('is eight hex characters and ignores key order', () => {
    expect(fingerprint(core)).toMatch(/^[0-9a-f]{8}$/);
    const turned = Object.fromEntries(Object.entries(core).reverse()) as typeof core;
    expect(fingerprint(turned)).toBe(fingerprint(core));
    expect(fingerprint(turned, 'all')).toBe(fingerprint(core, 'all'));
  });
  it('ignores words, unless asked for all', () => {
    const c = copy();
    c.skills[0]!.desc = 'Something else entirely.';
    c.looseEnds[0]!.name = 'Other Thread';
    c.extras.cards[c.looseEnds[0]!.id]![0] = 'Another card.';
    c.lines['fray-long-one'] = 'Another line.';
    expect(fingerprint(c)).toBe(fingerprint(core));
    expect(fingerprint(c, 'all')).not.toBe(fingerprint(core, 'all'));
  });
  it('notices mechanics and Splice names', () => {
    const power = copy();
    const e = power.skills[0]!.effects[0]!;
    if (e.op === 'hit') e.power += 1;
    expect(fingerprint(power)).not.toBe(fingerprint(core));
    const splice = copy();
    splice.spliceHalves[0]!.nameFragment = 'Breaker';
    expect(fingerprint(splice)).not.toBe(fingerprint(core));
    const gone = copy();
    gone.items.pop();
    expect(fingerprint(gone)).not.toBe(fingerprint(core));
  });
});
