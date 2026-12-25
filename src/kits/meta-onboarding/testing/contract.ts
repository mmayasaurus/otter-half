// The identity contract as a test suite (spec 4.4, acceptance 11). Whoever implements pairing on a server can
// run the same cases against it: describe('…', () => identityContractSuite(() => myAdapter())).
import { expect, it } from 'vitest';
import { isTideCode } from '../tideCode';
import type { MemberSetup } from '../ports';
import type { JoinFailure, MemberId, RaftId, RaftPeek } from '../types';

type Ans<T, E> = { ok: true; value: T } | { ok: false; reason: E };
export interface ContractServer {
  create(name: string, me: MemberSetup): Promise<{ raft: RaftId; member: MemberId }>;
  mint(raft: RaftId): Promise<Ans<{ code: string; expiresAt: number }, 'full'>>;
  peek(code: string): Promise<Ans<RaftPeek, JoinFailure>>;
  join(code: string, me: MemberSetup, attemptId: string): Promise<Ans<{ raft: RaftId; member: MemberId }, JoinFailure>>;
  confirm(raft: RaftId, member: MemberId): Promise<Ans<unknown, 'gone'>>;
  remove(raft: RaftId, member: MemberId): Promise<Ans<unknown, 'already-confirmed' | 'gone'>>;
  members(raft: RaftId): Promise<MemberId[]>;
  /** Moves the server's clock. */
  advance(ms: number): Promise<void>;
}

const HOUR = 3_600_000;
const WHO = (name: string): MemberSetup => ({ name, color: '#e2654a', otter: { fur: '#5f707b', belly: '#e4e9e6' } });

export function identityContractSuite(makeServer: () => ContractServer | Promise<ContractServer>): void {
  const start = async () => {
    const s = await makeServer();
    const a = await s.create('The Kelp Knot', WHO('Ada'));
    const mint = await s.mint(a.raft);
    if (!mint.ok) throw new Error('a new Raft gets a code');
    return { s, a, code: mint.value.code, expiresAt: mint.value.expiresAt };
  };

  it('a new Raft has a well-formed code that shows who is behind it', async () => {
    const { s, code } = await start();
    expect(isTideCode(code)).toBe(true);
    const peek = await s.peek(code);
    expect(peek).toMatchObject({ ok: true, value: { raftName: 'The Kelp Knot', inviter: { name: 'Ada' } } });
  });
  it('looking does not join', async () => {
    const { s, a, code } = await start();
    await s.peek(code);
    expect(await s.members(a.raft)).toEqual([a.member]);
  });
  it('two phones joining at once: exactly one gets the seat', async () => {
    const { s, a, code } = await start();
    const res = await Promise.all([s.join(code, WHO('Bo'), 'try-1'), s.join(code, WHO('Cy'), 'try-2')]);
    expect(res.filter((r) => r.ok)).toHaveLength(1);
    expect(res.find((r) => !r.ok)).toEqual({ ok: false, reason: 'full' });
    expect(await s.members(a.raft)).toHaveLength(2);
  });
  it('a retry with the same attempt gets the same seat back', async () => {
    const { s, a, code } = await start();
    const one = await s.join(code, WHO('Bo'), 'try-1');
    const two = await s.join(code, WHO('Bo'), 'try-1');
    expect(two).toEqual(one);
    expect(two.ok).toBe(true);
    expect(await s.members(a.raft)).toHaveLength(2);
  });
  it('a replaced code is unknown from that moment on', async () => {
    const { s, a, code } = await start();
    const next = await s.mint(a.raft);
    expect(await s.join(code, WHO('Bo'), 'try-1')).toEqual({ ok: false, reason: 'unknown' });
    expect(next.ok && (await s.join(next.value.code, WHO('Bo'), 'try-1')).ok).toBe(true);
  });
  it('a code washes out after seven days', async () => {
    const { s, code } = await start();
    await s.advance(7 * 24 * HOUR - 1000);
    expect((await s.peek(code)).ok).toBe(true);
    await s.advance(2000);
    expect(await s.join(code, WHO('Bo'), 'try-1')).toEqual({ ok: false, reason: 'expired' });
  });
  it('a code nobody made is unknown', async () => {
    const { s } = await start();
    expect(await s.peek('CCCCCC')).toEqual({ ok: false, reason: 'unknown' });
  });
  it('the eleventh try in ten minutes is asked to slow down', async () => {
    const { s, code } = await start();
    for (let i = 0; i < 10; i++) expect(await s.join('CCCCC' + 'CDFGHJKMNP'[i], WHO('Bo'), `t${i}`)).toEqual({ ok: false, reason: 'unknown' });
    expect(await s.join(code, WHO('Bo'), 'late')).toEqual({ ok: false, reason: 'slow-down' });
    await s.advance(10 * 60_000 + 1000);
    expect((await s.join(code, WHO('Bo'), 'late')).ok).toBe(true);
  });
  it('no code for a Raft with two aboard', async () => {
    const { s, a, code } = await start();
    await s.join(code, WHO('Bo'), 'try-1');
    expect(await s.mint(a.raft)).toEqual({ ok: false, reason: 'full' });
    expect(await s.peek(code)).toEqual({ ok: false, reason: 'full' });
  });
  it('confirming can be repeated and protects from removal', async () => {
    const { s, a, code } = await start();
    const b = await s.join(code, WHO('Bo'), 'try-1');
    if (!b.ok) throw new Error('join');
    expect((await s.confirm(a.raft, b.value.member)).ok).toBe(true);
    expect((await s.confirm(a.raft, b.value.member)).ok).toBe(true);
    expect(await s.remove(a.raft, b.value.member)).toEqual({ ok: false, reason: 'already-confirmed' });
  });
  it('removing frees the seat, for a new code only', async () => {
    const { s, a, code } = await start();
    const b = await s.join(code, WHO('Bo'), 'try-1');
    if (!b.ok) throw new Error('join');
    expect((await s.remove(a.raft, b.value.member)).ok).toBe(true);
    expect(await s.remove(a.raft, b.value.member)).toEqual({ ok: false, reason: 'gone' });
    expect(await s.confirm(a.raft, b.value.member)).toEqual({ ok: false, reason: 'gone' });
    expect(await s.join(code, WHO('Cy'), 'try-2')).toEqual({ ok: false, reason: 'full' });
    const next = await s.mint(a.raft);
    expect(next.ok && (await s.join(next.value.code, WHO('Cy'), 'try-3')).ok).toBe(true);
  });
}
