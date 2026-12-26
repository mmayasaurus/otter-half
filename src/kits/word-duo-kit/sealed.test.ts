import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRESH_WINDOW_MS } from './config';
import { forceRevealCore, markSeenCore, openBlob, passCore, readRound, resultId, sealBlob, sealedPhase, submitCore } from './sealed';
import { FakePhone, pair, solo } from './testing/fake-io';
import type { SealedOpts, SealedPhase } from './types';

const M = 'word-tide-table';
const R = '2026-12-25';
type Result = { guesses: number };
const round = (phone: FakePhone, opts?: SealedOpts) => readRound<Result>(phone, M, R, opts);
const strict: SealedOpts = { sealing: 'strict' };

afterEach(() => vi.restoreAllMocks());

describe('blob', () => {
  it('matches the vector', () => {
    expect(sealBlob({ guesses: 4, ms: 83000 }, 'word-tide-table|2026-12-25|m_robin')).toBe('QoFb-inZ3CRRQT6f6w9fSCS3slAu8liC');
  });
  it('round-trips any JSON and yields null for the wrong salt or damaged text', () => {
    for (const value of [0, null, 'Ünïcode 🦦', [1, [2, { a: null }]], { deep: { er: [true, false] } }]) {
      expect(openBlob(sealBlob(value, 's'), 's')).toEqual(value);
    }
    expect(openBlob(sealBlob({ a: 'something long enough' }, 's'), 'other')).toBeNull();
    expect(openBlob('not base64!', 's')).toBeNull();
    expect(openBlob('', 's')).toBeNull();
  });
});

describe('sealedPhase', () => {
  it('follows the table for all 32 combinations', () => {
    // bits: myDone theirDone theirsReadable closed seen
    const expected = (my: boolean, their: boolean, readable: boolean, closed: boolean, seen: boolean): SealedPhase => {
      const key = `${my ? 'M' : '-'}${their ? 'T' : '-'}`;
      if (key === 'MT') return ({ '--': 'opening', '-S': 'opening', 'R-': 'ready', RS: 'seen' } as const)[`${readable ? 'R' : '-'}${seen ? 'S' : '-'}`];
      if (closed) return 'closed';
      return ({ 'M-': 'waiting', '-T': 'partner-in', '--': 'idle' } as const)[key as 'M-' | '-T' | '--'];
    };
    const phases = new Set<string>();
    for (let bits = 0; bits < 32; bits++) {
      const [myDone, theirDone, theirsReadable, closed, seen] = [16, 8, 4, 2, 1].map((b) => (bits & b) !== 0);
      const phase = sealedPhase({ myDone, theirDone, theirsReadable, closed, seen });
      expect(phase, bits.toString(2)).toBe(expected(myDone, theirDone, theirsReadable, closed, seen));
      phases.add(phase);
    }
    expect(phases.size).toBe(7);
  });
});

describe('casual rounds', () => {
  it('hides the partner’s result until mine is in, then opens at once for both', async () => {
    const { raft, robin, sam } = pair();
    expect(round(robin).phase).toBe('idle');
    expect(await submitCore(robin, M, R, { guesses: 3 })).toEqual({ completedPair: false });
    expect(robin.platform.notices).toHaveLength(0);
    expect(round(robin)).toMatchObject({ phase: 'waiting', mine: { guesses: 3 }, theirs: null, theirDone: false });
    expect(sam.db.get(`${M}.sealed`, resultId(R, 'm_robin'))).toBeDefined();
    expect(round(sam)).toMatchObject({ phase: 'partner-in', theirDone: true, theirs: null, revealed: false, theirsAt: raft.clock });
    expect(JSON.stringify(raft.docs.get(`${M}.sealed/${resultId(R, 'm_robin')}`)?.data)).not.toContain('guesses');

    expect(await submitCore(sam, M, R, { guesses: 5 })).toEqual({ completedPair: true });
    expect(round(sam)).toMatchObject({ phase: 'ready', mine: { guesses: 5 }, theirs: { guesses: 3 }, revealed: true });
    expect(round(robin)).toMatchObject({ phase: 'ready', theirs: { guesses: 5 } });
    expect(sam.platform.notices).toEqual([expect.objectContaining({ title: 'The reveal is ready', body: 'Tide Table: both results are in.', key: `${M}:reveal:${R}:m_robin`, kind: 'info' })]);
  });

  it('marks the reveal as seen on this phone and clears only my own notice', async () => {
    const { robin, sam } = pair();
    await submitCore(robin, M, R, { guesses: 3 });
    await submitCore(sam, M, R, { guesses: 5 }, { notify: false });
    expect(sam.platform.notices).toHaveLength(0);
    await markSeenCore(robin, M, R);
    expect(round(robin).phase).toBe('seen');
    expect(round(sam).phase).toBe('ready');
    expect(robin.platform.cleared).toEqual([`${M}:reveal:${R}:m_robin`]);
  });

  it('treats an old pair as seen', async () => {
    const { raft, robin, sam } = pair();
    await submitCore(robin, M, R, { guesses: 3 });
    await submitCore(sam, M, R, { guesses: 5 });
    raft.clock += FRESH_WINDOW_MS;
    expect(round(robin).phase).toBe('ready');
    raft.clock += 1;
    expect(round(robin).phase).toBe('seen');
  });

  it('opens whatever exists once the round has closed', async () => {
    const { raft, robin, sam } = pair();
    const opts = { closesAt: raft.clock + 1000 };
    await submitCore(robin, M, R, { guesses: 3 }, opts);
    raft.clock += 1000;
    expect(round(robin, opts)).toMatchObject({ phase: 'closed', myDone: true, theirDone: false });
    expect(round(sam, opts)).toMatchObject({ phase: 'closed', myDone: false, theirs: { guesses: 3 } });
    await expect(submitCore(sam, M, R, { guesses: 1 }, opts)).rejects.toMatchObject({ code: 'closed' });
  });

  it('can be closed early by either partner, once', async () => {
    const { raft, robin, sam } = pair();
    await submitCore(robin, M, R, { guesses: 3 });
    await forceRevealCore(sam, M, R);
    await forceRevealCore(robin, M, R);
    expect(raft.docs.get(`${M}.sealed/c.${R}`)?.createdBy).toBe('m_sam');
    expect(raft.docs.get(`${M}.sealed/c.${R}`)?.updatedBy).toBe('m_sam');
    expect(round(sam)).toMatchObject({ phase: 'closed', theirs: { guesses: 3 } });
  });

  it('lets a complete pair beat a closed round', async () => {
    const { raft, robin, sam } = pair();
    const opts = { closesAt: raft.clock + 1000 };
    sam.online(false);
    await submitCore(sam, M, R, { guesses: 2 }, opts);
    await submitCore(robin, M, R, { guesses: 3 }, opts);
    raft.clock += 5000;
    sam.online(true);
    expect(round(robin, opts).phase).toBe('ready');
    expect(round(sam, opts).phase).toBe('ready');
    await expect(submitCore(sam, M, R, { guesses: 2 }, opts)).rejects.toMatchObject({ code: 'already-submitted' });
  });

  it('accepts one result each, within the size limit, also offline and on a double tap', async () => {
    const { raft, robin, sam } = pair();
    await submitCore(sam, M, R, { guesses: 9 });
    robin.online(false);
    const taps = await Promise.allSettled([submitCore(robin, M, R, { guesses: 1 }), submitCore(robin, M, R, { guesses: 2 })]);
    expect(taps.map((t) => t.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(round(robin).phase).toBe('ready'); // the partner's result was cached
    await expect(submitCore(robin, M, R, { guesses: 1 })).rejects.toMatchObject({ code: 'already-submitted' });
    await expect(submitCore(robin, M, 'other', { text: 'x'.repeat(2000) })).rejects.toMatchObject({ code: 'too-large' });
    await expect(submitCore(robin, M, 'x'.repeat(41), {})).rejects.toMatchObject({ code: 'invalid' });
    robin.online(true);
    expect(raft.docs.size).toBe(2);
    expect(round(sam).phase).toBe('ready');
  });

  it('gives both the reveal when neither submit saw the other, so features report the pair from onDone too', async () => {
    const { robin, sam } = pair();
    robin.online(false);
    sam.online(false);
    expect(await submitCore(robin, M, R, { guesses: 1 })).toEqual({ completedPair: false });
    expect(await submitCore(sam, M, R, { guesses: 2 })).toEqual({ completedPair: false });
    robin.online(true);
    sam.online(true);
    expect([round(robin).phase, round(sam).phase]).toEqual(['ready', 'ready']);
  });

  it('ignores unreadable documents and says so in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { robin, sam } = pair();
    await robin.db.set(`${M}.sealed`, resultId(R, 'm_robin'), { v: 1, round: R, by: 'm_robin', sealing: 'casual', blob: '%%%' });
    expect(round(sam).theirDone).toBe(false);
    await robin.db.set(`${M}.sealed`, resultId(R, 'm_robin'), { hello: 1 });
    expect(round(sam).phase).toBe('idle');
    expect(warn).toHaveBeenCalled();
  });

  it('works alone', async () => {
    const { robin } = solo();
    expect(await submitCore(robin, M, R, { guesses: 3 })).toEqual({ completedPair: false });
    expect(round(robin)).toMatchObject({ phase: 'waiting', theirDone: false });
    expect(robin.platform.notices).toHaveLength(0);
  });
});

describe('strict rounds', () => {
  it('keeps the first result on the server until the second one is written', async () => {
    const { robin, sam } = pair();
    await submitCore(robin, M, R, { guesses: 3 }, strict);
    expect(sam.db.get(`${M}.sealed`, resultId(R, 'm_robin'))).toMatchObject({ locked: true, data: null });
    expect(round(sam, strict)).toMatchObject({ phase: 'partner-in', theirDone: true, theirs: null });
    expect(round(robin, strict)).toMatchObject({ phase: 'waiting', mine: { guesses: 3 } });
    await submitCore(sam, M, R, { guesses: 5 }, strict);
    expect(round(robin, strict)).toMatchObject({ phase: 'ready', theirs: { guesses: 5 } });
    expect(round(sam, strict)).toMatchObject({ phase: 'ready', theirs: { guesses: 3 } });
  });

  it('is "opening" while the second result waits for a connection', async () => {
    const { robin, sam } = pair();
    await submitCore(robin, M, R, { guesses: 3 }, strict);
    sam.online(false);
    expect(await submitCore(sam, M, R, { guesses: 5 }, strict)).toEqual({ completedPair: true });
    expect(round(sam, strict)).toMatchObject({ phase: 'opening', theirs: null });
    sam.online(true);
    expect(round(sam, strict).phase).toBe('ready');
  });

  it('opens a lonely result for both once closed, through the other phone’s pass', async () => {
    const { raft, robin, sam } = pair();
    const opts: SealedOpts = { sealing: 'strict', closesAt: raft.clock + 1000 };
    await submitCore(robin, M, R, { guesses: 3 }, opts);
    expect(await passCore(sam, M, R, opts)).toBe(false); // still open
    raft.clock += 1000;
    expect(round(sam, opts)).toMatchObject({ phase: 'closed', theirDone: true, theirs: null });
    expect(await passCore(sam, M, R, opts)).toBe(true);
    expect(await passCore(sam, M, R, opts)).toBe(false);
    expect(round(sam, opts)).toMatchObject({ phase: 'closed', myDone: false, theirs: { guesses: 3 } });
    expect(round(robin, opts)).toMatchObject({ phase: 'closed', myDone: true, theirDone: false, theirs: null });
    expect(await passCore(robin, M, R, opts)).toBe(false);
  });

  it('never lets a pass from my other device take the place of my result', async () => {
    const { raft, robin, sam } = pair();
    const opts: SealedOpts = { sealing: 'strict', closesAt: raft.clock + 1000 };
    const tablet = new FakePhone(raft, 'm_sam', 'Sam');
    tablet.partner = robin.me;
    await submitCore(robin, M, R, { guesses: 3 }, opts);
    tablet.pull();
    tablet.receiving = false; // it does not hear that Sam then plays on the phone
    await submitCore(sam, M, R, { guesses: 5 }, opts);
    raft.clock += 1000;
    expect(await passCore(tablet, M, R, opts)).toBe(false);

    expect(round(sam, opts)).toMatchObject({ phase: 'ready', mine: { guesses: 5 } });
    expect(round(robin, opts)).toMatchObject({ phase: 'ready', theirs: { guesses: 5 } });
  });

  it('does not queue a pass offline', async () => {
    const { raft, robin, sam } = pair();
    const opts: SealedOpts = { sealing: 'strict', closesAt: raft.clock + 1000 };
    await submitCore(robin, M, R, { guesses: 3 }, opts);
    raft.clock += 1000;
    sam.online(false);
    await expect(passCore(sam, M, R, opts)).rejects.toMatchObject({ name: 'OfflineError' });
    sam.online(true);
    expect(raft.docs.size).toBe(1);
    expect(await passCore(sam, M, R, opts)).toBe(true);
  });

  it.each([[strict, undefined], [undefined, strict]])('two builds that disagree about sealing still get their reveal (%o, %o)', async (first, second) => {
    const { robin, sam } = pair();
    await submitCore(robin, M, R, { guesses: 3 }, first);
    await submitCore(sam, M, R, { guesses: 5 }, second);
    expect(round(robin, first)).toMatchObject({ phase: 'ready', theirs: { guesses: 5 } });
    expect(round(sam, second)).toMatchObject({ phase: 'ready', theirs: { guesses: 3 } });
  });
});
