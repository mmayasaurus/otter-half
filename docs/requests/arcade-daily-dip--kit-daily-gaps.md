# arcade-kit: the shoreline should reach back further than last year

From: `arcade-daily-dip` · To: `arcade-kit` · Blocking: nothing

`useShoreline(limit)` reads `arcade-kit.daily.<this year>` and `<last year>` only. The beach is meant to only ever grow; a
couple in their third calendar year loses the first year's shells, and the count and the milestones with them.

Wanted, same signature: one subscription per year from the year the Raft was created (`useSpace().createdAt`) to this
year (`arcade-kit.md`, 4.5.6 describes the same fix). The hub already asks for every day (`useShoreline(4000)`) and needs
no change.

Settled since the first version of this note: no catch-up day, a feed card without the score, and a Pearl for late pairs.
