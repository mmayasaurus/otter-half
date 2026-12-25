// Host election for a two-phone live session. Pure — no clocks, no I/O.
//
// Every phone carries a *claim*: who it believes hosts the session. A claim names the host by member id AND by
// the host's "incarnation" (a random id created each time the session code mounts), so a host that reloaded —
// and therefore lost the authoritative state — is never mistaken for the host it used to be.
//
// The rules below are symmetric: when two phones exchange claims, both end up with the same answer.

export interface HostClaim {
  /** Election number. 0 = undecided (fresh mount, nobody heard yet). Higher always wins. */
  term: number;
  /** Member id of the host, or null while undecided. */
  hostId: string | null;
  /** Incarnation of the host that holds the state, or null while undecided. */
  hostInc: string | null;
  /** A round is in flight (countdown or playing) under this host. Breaks ties between equal terms. */
  active: boolean;
}

export const UNDECIDED: HostClaim = Object.freeze({ term: 0, hostId: null, hostInc: null, active: false });

export function isDecided(c: HostClaim): boolean {
  return c.term > 0 && c.hostId !== null && c.hostInc !== null;
}

export function sameHost(a: HostClaim, b: HostClaim): boolean {
  return a.hostId === b.hostId && a.hostInc === b.hostInc;
}

export function sameClaim(a: HostClaim, b: HostClaim): boolean {
  return a.term === b.term && sameHost(a, b) && a.active === b.active;
}

/** The lowest member id hosts a brand-new session. Deterministic on both phones. */
export function electInitial(memberIds: readonly string[]): string {
  if (memberIds.length === 0) throw new Error('electInitial needs at least one member');
  return [...memberIds].sort()[0];
}

/**
 * Which of two conflicting, decided claims wins: the higher term; then the one with a round in flight; then the
 * lowest host id. Total and symmetric, so both phones pick the same one.
 */
export function pickClaim(a: HostClaim, b: HostClaim): HostClaim {
  if (a.term !== b.term) return a.term > b.term ? a : b;
  if (a.active !== b.active) return a.active ? a : b;
  const ha = a.hostId ?? '';
  const hb = b.hostId ?? '';
  if (ha !== hb) return ha < hb ? a : b;
  return (a.hostInc ?? '') <= (b.hostInc ?? '') ? a : b;
}

export interface ResolveInput {
  me: string;
  myInc: string;
  mine: HostClaim;
  peer: string;
  peerInc: string;
  theirs: HostClaim;
}

export interface ResolveResult {
  claim: HostClaim;
  role: 'host' | 'guest' | 'undecided';
  /** I just became host of a session someone else (or an earlier incarnation) was hosting. I keep my copy of the state. */
  takeover: boolean;
  /** My claim changed. */
  changed: boolean;
}

function roleOf(claim: HostClaim, me: string, myInc: string): ResolveResult['role'] {
  if (!isDecided(claim)) return 'undecided';
  return claim.hostId === me && claim.hostInc === myInc ? 'host' : 'guest';
}

function result(next: HostClaim, input: ResolveInput, takeover = false): ResolveResult {
  return { claim: next, role: roleOf(next, input.me, input.myInc), takeover, changed: !sameClaim(next, input.mine) };
}

/**
 * One step of the election: I hold `mine`, my partner just told me `theirs`. Returns the claim I should hold now.
 *
 * - Nobody decided yet → the lowest member id hosts (term 1).
 * - My host is my partner, but a *different incarnation* of them is talking to me → they reloaded and lost the
 *   state; I take over (term + 1) with my copy.
 * - I am undecided → I adopt their claim, unless it names a dead incarnation of me (then they will take over).
 * - Both decided and both valid → same host: keep it (highest term); different hosts: `pickClaim`.
 */
export function resolveClaims(input: ResolveInput): ResolveResult {
  const { me, myInc, mine, peer, peerInc, theirs } = input;
  const mineDecided = isDecided(mine);
  const theirsDecided = isDecided(theirs);
  const mineStale = mineDecided && mine.hostId === peer && mine.hostInc !== peerInc;
  const theirsStale = theirsDecided && theirs.hostId === me && theirs.hostInc !== myInc;

  if (!mineDecided && !theirsDecided) {
    const hostId = electInitial([me, peer]);
    return result({ term: 1, hostId, hostInc: hostId === me ? myInc : peerInc, active: false }, input);
  }

  if (mineStale) {
    const term = Math.max(mine.term, theirs.term) + 1;
    return result({ term, hostId: me, hostInc: myInc, active: mine.active }, input, true);
  }

  if (!mineDecided) {
    // They are decided. Adopt a valid claim; wait if they still point at a dead incarnation of me.
    return theirsStale ? result(mine, input) : result(theirs, input);
  }

  if (!theirsDecided || theirsStale) return result(mine, input);

  if (sameHost(mine, theirs)) {
    // The host's own word on whether a round is in flight is the one that counts.
    const active = mine.hostId === peer ? theirs.active : mine.active;
    return result({ ...mine, term: Math.max(mine.term, theirs.term), active }, input);
  }

  const winner = pickClaim(mine, theirs);
  return result(winner === mine ? mine : theirs, input);
}

/** Alone (no partner heard within the election window): host my own session. */
export function claimAlone(me: string, myInc: string, mine: HostClaim): HostClaim {
  if (isDecided(mine) && mine.hostId === me && mine.hostInc === myInc) return mine;
  return { term: mine.term + 1, hostId: me, hostInc: myInc, active: mine.active };
}

/** Take the session over on purpose (the host left for good, or I am splitting off to play solo). */
export function claimTakeover(me: string, myInc: string, mine: HostClaim, active = mine.active): HostClaim {
  return { term: mine.term + 1, hostId: me, hostInc: myInc, active };
}
