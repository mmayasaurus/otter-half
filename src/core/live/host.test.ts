import { describe, expect, it } from 'vitest';
import {
  UNDECIDED,
  claimAlone,
  claimTakeover,
  electInitial,
  isDecided,
  pickClaim,
  resolveClaims,
  type HostClaim,
} from './host';

const claim = (term: number, hostId: string, hostInc: string, active = false): HostClaim => ({ term, hostId, hostInc, active });

/** Let two phones exchange claims until neither changes; returns both final claims. */
function settle(a: HostClaim, b: HostClaim, aInc = 'a1', bInc = 'b1'): [HostClaim, HostClaim] {
  let ca = a;
  let cb = b;
  for (let i = 0; i < 6; i++) {
    const nb = resolveClaims({ me: 'b', myInc: bInc, mine: cb, peer: 'a', peerInc: aInc, theirs: ca }).claim;
    const na = resolveClaims({ me: 'a', myInc: aInc, mine: ca, peer: 'b', peerInc: bInc, theirs: nb }).claim;
    cb = nb;
    ca = na;
  }
  return [ca, cb];
}

describe('host election', () => {
  it('elects the lowest member id for a brand-new session', () => {
    expect(electInitial(['m_zed', 'm_amy'])).toBe('m_amy');
    expect(electInitial(['solo'])).toBe('solo');
    expect(() => electInitial([])).toThrow();
  });

  it('two fresh phones agree on the same host whichever speaks first', () => {
    const fromA = resolveClaims({ me: 'a', myInc: 'a1', mine: UNDECIDED, peer: 'b', peerInc: 'b1', theirs: UNDECIDED });
    const fromB = resolveClaims({ me: 'b', myInc: 'b1', mine: UNDECIDED, peer: 'a', peerInc: 'a1', theirs: UNDECIDED });
    expect(fromA.role).toBe('host');
    expect(fromB.role).toBe('guest');
    expect(fromA.claim).toEqual(fromB.claim);
    expect(fromA.claim).toEqual(claim(1, 'a', 'a1'));
    expect(fromA.takeover).toBe(false);
  });

  it('an undecided phone that is told "you host" accepts it only for its own incarnation', () => {
    const ok = resolveClaims({ me: 'a', myInc: 'a1', mine: UNDECIDED, peer: 'b', peerInc: 'b1', theirs: claim(1, 'a', 'a1') });
    expect(ok.role).toBe('host');
    const dead = resolveClaims({ me: 'a', myInc: 'a2', mine: UNDECIDED, peer: 'b', peerInc: 'b1', theirs: claim(3, 'a', 'a1', true) });
    expect(dead.role).toBe('undecided');
    expect(dead.changed).toBe(false);
  });

  it('a late joiner adopts the sitting host', () => {
    const res = resolveClaims({ me: 'a', myInc: 'a1', mine: UNDECIDED, peer: 'b', peerInc: 'b1', theirs: claim(1, 'b', 'b1', true) });
    expect(res.role).toBe('guest');
    expect(res.claim).toEqual(claim(1, 'b', 'b1', true));
  });

  it('is stable across a reconnect: same claims, nothing changes', () => {
    const c = claim(4, 'b', 'b1', true);
    const host = resolveClaims({ me: 'b', myInc: 'b1', mine: c, peer: 'a', peerInc: 'a1', theirs: c });
    const guest = resolveClaims({ me: 'a', myInc: 'a1', mine: c, peer: 'b', peerInc: 'b1', theirs: c });
    expect(host).toMatchObject({ role: 'host', changed: false, takeover: false });
    expect(guest).toMatchObject({ role: 'guest', changed: false, takeover: false });
  });

  it('the guest takes over when the host comes back as a new incarnation (it reloaded and lost the state)', () => {
    const mine = claim(1, 'a', 'a1', true);
    const res = resolveClaims({ me: 'b', myInc: 'b1', mine, peer: 'a', peerInc: 'a2', theirs: UNDECIDED });
    expect(res).toMatchObject({ role: 'host', takeover: true, changed: true });
    expect(res.claim).toEqual(claim(2, 'b', 'b1', true));
    // …and the reloaded phone then adopts the new host.
    const back = resolveClaims({ me: 'a', myInc: 'a2', mine: UNDECIDED, peer: 'b', peerInc: 'b1', theirs: res.claim });
    expect(back.role).toBe('guest');
    expect(back.claim).toEqual(res.claim);
  });

  it('a takeover beats a reloaded host that had already claimed the session for itself', () => {
    const reloadedAlone = claim(1, 'a', 'a2');
    const [a, b] = settle(reloadedAlone, claim(1, 'a', 'a1', true), 'a2', 'b1');
    expect(a).toEqual(b);
    expect(a.hostId).toBe('b');
    expect(a.term).toBe(2);
  });

  it('the host keeps hosting when the guest reloads', () => {
    const mine = claim(2, 'a', 'a1', true);
    const res = resolveClaims({ me: 'a', myInc: 'a1', mine, peer: 'b', peerInc: 'b2', theirs: UNDECIDED });
    expect(res).toMatchObject({ role: 'host', changed: false, takeover: false });
  });

  it('a higher term wins: the survivor who took over stays host when the old host reappears', () => {
    const survivor = claim(2, 'b', 'b1', true);
    const oldHost = claim(1, 'a', 'a1', true);
    const [a, b] = settle(oldHost, survivor);
    expect(a).toEqual(survivor);
    expect(b).toEqual(survivor);
  });

  it('equal terms: the phone with a round in flight wins, then the lowest id', () => {
    expect(pickClaim(claim(1, 'a', 'a1'), claim(1, 'b', 'b1', true)).hostId).toBe('b');
    expect(pickClaim(claim(1, 'b', 'b1'), claim(1, 'a', 'a1')).hostId).toBe('a');
    expect(pickClaim(claim(1, 'a', 'a1'), claim(1, 'b', 'b1')).hostId).toBe('a');
    const [a, b] = settle(claim(1, 'a', 'a1'), claim(1, 'b', 'b1', true));
    expect(a.hostId).toBe('b');
    expect(b.hostId).toBe('b');
  });

  it('pickClaim is symmetric', () => {
    const claims = [claim(1, 'a', 'a1'), claim(1, 'b', 'b1'), claim(2, 'b', 'b1'), claim(2, 'a', 'a1', true), claim(2, 'a', 'a9', true)];
    for (const x of claims) for (const y of claims) expect(pickClaim(x, y)).toEqual(pickClaim(y, x));
  });

  it('the guest follows the host\'s word on whether a round is in flight', () => {
    const res = resolveClaims({ me: 'b', myInc: 'b1', mine: claim(1, 'a', 'a1', false), peer: 'a', peerInc: 'a1', theirs: claim(1, 'a', 'a1', true) });
    expect(res.claim.active).toBe(true);
    expect(res.role).toBe('guest');
  });

  it('claimAlone and claimTakeover raise the term and name me', () => {
    const alone = claimAlone('a', 'a1', UNDECIDED);
    expect(alone).toEqual(claim(1, 'a', 'a1'));
    expect(claimAlone('a', 'a1', alone)).toBe(alone);
    expect(isDecided(alone)).toBe(true);
    expect(claimTakeover('b', 'b1', claim(3, 'a', 'a1', true))).toEqual(claim(4, 'b', 'b1', true));
    expect(claimTakeover('b', 'b1', claim(3, 'a', 'a1', true), false).active).toBe(false);
  });

  it('every pair of starting claims converges to one host', () => {
    const as = [UNDECIDED, claim(1, 'a', 'a1'), claim(2, 'a', 'a1', true), claim(1, 'b', 'b1'), claim(3, 'b', 'b0', true)];
    const bs = [UNDECIDED, claim(1, 'b', 'b1'), claim(2, 'b', 'b1', true), claim(1, 'a', 'a1'), claim(3, 'a', 'a0', true)];
    for (const x of as) {
      for (const y of bs) {
        const [a, b] = settle(x, y);
        expect(isDecided(a)).toBe(true);
        expect([a.hostId, a.hostInc, a.term]).toEqual([b.hostId, b.hostInc, b.term]);
        expect([a.hostInc === 'a1' && a.hostId === 'a', a.hostInc === 'b1' && a.hostId === 'b']).toContain(true);
      }
    }
  });
});
