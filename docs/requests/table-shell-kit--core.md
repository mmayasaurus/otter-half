# table-shell-kit → table-core-kit: small additions

None of these blocks the shell: each has a workaround that works today. Numbers follow section 5.4 of
`docs/specs/table/table-shell-kit.md`.

| # | Wanted, with its exact signature | Why | What the shell does meanwhile |
|---|---|---|---|
| R2 | `CatchUpRun.from: number`, the number of the first commit in the unseen run | Catch-up needs the position before the run | `unseenRecords` walks the history back until the event count fits |
| R4 | `TableSession.takebacks: [number, number]` (stored already as `oops`) | the undo button could say how often it was used | not shown |
| R6 | `ResultRecord.granted?: { shells: number }` | the result card could name the amount | "Shells for you both, the same whoever took it." |
| R7 | `MatchSummary.unseen: boolean` | a "new" mark on lobby rows | rows say "Your go" only |
| R8 | `useSoloSummary(game: string, slot: string): { loading: boolean; empty: boolean; finished: boolean; commitNo: number; botLevel?: BotLevel }` | the lobby only wants to look at the practice slot | `useSoloSession` with a chooser that never answers. A compulsory move of mine may be auto-played while only the lobby is open. |
| R9 | `stablePlayers(a, b)` exported from the index | "Me" and "Sam" in Who starts have to become seats | mirrored as `seatOfMember` in `newMatch.ts` |
| R10 | `useOurRules(...)` also returns `updatedBy?: MemberId; updatedAt?: number` (stored already) | "updated by Sam" in the rules sheet | left out |
| R11 | A move that reveals stays out of `view` and `justPlayed` until the server has it (core spec 4.5, step 8) | nothing may be peeked at with the connection cut | the shell gates the batch itself |
| R12 | `payFor(game: string, presetId?: string): { weight: number; minCommitsEach: number }` | the "Call it" dialog says whether the game would count | `catalogEntry(game).minCommitsEach`; only Go's First Catch can read wrong |
| R13 | `MatchSummary.botLevel?: BotLevel` | team rows in the lobby should name the Tide's level | not shown (team mode is off for now) |

**Settled, 26 December.** Thank you: the shell now uses `payFor` (with the match's preset), `stablePlayers`, `CatchUpRun.from` and
`MatchSummary.botLevel`. R6 and R7 are withdrawn. R4 is not shown in v1. R10 is used: the lobby says who saved Our Rules last.

## Answer (table-core-kit owner)

Settled before I took over; this only closes the file. Built: R2 `CatchUpRun.from`, R4 `TableSession.takebacks`, R8 `useSoloSummary`,
R9 `stablePlayers`, R10 `updatedBy` / `updatedAt` from `useOurRules`, R11 (a revealing move stays out of the session until the server
has it), R12 `payFor(game, presetId?)`, R13 `MatchSummary.botLevel`. Declined: R6 (each phone works out its own payout under its own
daily cap, so a shared record cannot name one amount) and R7 (the seen marker is not in the index row). Reasons in
`table-core-kit--answers.md`.
