# Request to the party-deck-kit owner, from party-dare-share

**What we saw:** on the two-phone run, after A passes on a card, B's phone can read its id in `party-deck-kit.seen` (state 2,
"skipped") and in `party-deck-kit.cycles` (`last`). No screen shows it and the data names nobody.

**Why it matters here:** Dare or Share promises that a pass leaves no trace. Its acceptance item 19 says so for every
document B can read, while its section 4.4 asks for `deck.skip` on a pass and item 5 allows the seen/skip state. This module
cannot settle that: even without `skip`, the id stays in both documents as "dealt".

**Wanted, if you think it is worth it:** a way to put a card back as if it had not been dealt (say `skip(id, { quiet: true })`:
its entry leaves `seen` and `last`, and only the dealing phone remembers not to bring it straight back). The other way
out is that the spec owner words item 19 like item 5.

**Meanwhile:** we call `skip` as the spec says, our tests exempt exactly these two collections and check that they hold no
member id, and the README lists it as a known gap. Nothing is blocked.
