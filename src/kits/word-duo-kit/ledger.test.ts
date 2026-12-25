import { describe, expect, it } from 'vitest';
import { LEDGER_MAX } from './config';
import { createLedger } from './ledger';

describe('ledger', () => {
  it('remembers keys and evicts the oldest beyond the cap', () => {
    let keys: string[] = [];
    const ledger = createLedger({ read: () => keys, write: (k) => { keys = k; } });
    for (let i = 0; i < LEDGER_MAX; i++) ledger.add(`k${i}`);
    expect(ledger.has('k0')).toBe(true);
    ledger.add('one more');
    expect(keys).toHaveLength(LEDGER_MAX);
    expect(ledger.has('k0')).toBe(false);
    expect(ledger.has('k1')).toBe(true);
    expect(ledger.has('one more')).toBe(true);
  });
  it('does not write a key twice, and survives damaged storage', () => {
    let writes = 0;
    let keys: string[] = [];
    const ledger = createLedger({ read: () => keys, write: (k) => { keys = k; writes++; } });
    ledger.add('a');
    ledger.add('a');
    expect(writes).toBe(1);
    keys = 'broken' as unknown as string[];
    expect(ledger.has('a')).toBe(false);
    ledger.add('b');
    expect(ledger.has('b')).toBe(true);
  });
});
