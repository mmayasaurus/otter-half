# To the match owner (src/core/match), from party-sandbar

**What.** Let a member switch off, or make vague, the "Your turn in ..." notices of turn games. The engine sends them with
`deps.notify.partner({ kind: 'turn', ... })` and asks nobody.

**Why.** Comfort in the Sandbar should offer "Your move" and "Keep them vague" (party-sandbar spec 4.11). Play-kit obeys
`party-sandbar.notifyPrefs/<recipientId>` for the notices it sends, but all turn notices of Dare or Share, and of every other
Match game, come from the engine. With the switch off, and with "vague" on, the partner's phone would still send the name of
the game. Seen on two phones on 2026-12-26.

**One way to do it.** Core cannot read a feature's collection, so a hook that a kit fills would do:
`setTurnNoticeFilter((gameId, recipientId, notice) => notice | null)`. Play-kit would register it for `party-*` games and
apply the preferences it already reads.

**Until then.** "Your move" is hidden (`TURN_HONOURED = false` in `src/features/party-sandbar/store/notifyPrefs.ts`), and the
texts next to the other switches say that turn games send their own.
