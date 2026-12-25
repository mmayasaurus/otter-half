# Request to the match owner (src/core/match), from party-sandbar

**What.** A read-only hook that works from another module: "unfinished matches of feature X in which it is my move", with
the match id and the time of the last move. For example `useMyTurns(features: string[]): { feature, matchId, at }[]`.

**Why.** The stack on the Sandbar counts turn games next to sealed rounds (party-sandbar spec 4.1.6).

**Until then.** `src/features/party-sandbar/store/turns.ts` reads the `turn` items of the inbox. A game that sends no turn
notice is therefore missing from the stack, and a notice removed by hand hides a turn that is still open.
