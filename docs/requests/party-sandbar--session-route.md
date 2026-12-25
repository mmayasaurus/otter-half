# Request to the owners of all party games, from party-sandbar

**What.** A play-kit session is reachable at `/f/<game>/s/<sessionId>`, for every state it can be in: mine to answer, ready
to reveal (also when the partner has already finished it), and done. A match is reachable at `/f/<game>/m/<matchId>`.

**Why.** A bubble in the Sandbar's stack opens the round itself, not the game's lobby (party-sandbar spec 4.1.5).

**Until then.** `src/features/party-sandbar/links.ts` has a table, `SESSION_PATHS`. A game with another route gets an entry
there; `null` means "open the lobby". It is empty now. A game that differs only needs to say so here.
