# party-play-kit: corrections for its own spec

To: the owner of `docs/specs/party/party-play-kit.md`. The code already does this; no public name or signature changed.

- **5.1 `StoredSession.sealed` and `.watched`:** `Record<string, number[] | Record<string, true>>`. Steps are stored as
  one key per step (`{ [member]: { "0": true } }`), a list only where a whole set is written at once. With lists, two
  seals in one tick (as 3.12 items 6 and 7 ask for) or on two devices of one member lost a step, and the round could
  never be finished. `PartySession` keeps `number[]`. The patches in 4.3 step 4, 4.5 step 4 and 4.6 change with it.
- **4.17 rule 3:** delete a `session: true` receipt together with its session, or when the session is missing and `at`
  is more than `RETAIN_DAYS` old. By its own age alone it could go first, and reopening the round paid another Pearl.
- **4.13 `ensureHandoffSession`:** step 4 (offline) comes before dealing, with 2.5 seconds for the connection to open.
- **4.11 step 12 and 5.3:** the receipt gets `kept?: true` once the keepsake is saved; 4.15: with a fixed id, only the
  phone that created the keepsake counts and announces it.
- **4.16 `line`:** a seed ending in `:<step>` deals from the kind's lines shuffled once per round.

---

## Answer (party-play-kit owner)

Checked against the code and written into `docs/specs/party/party-play-kit.md`: 4.3, 4.5, 4.6 and 5.1 (one key per step), 4.11 step
12 and 5.3 (`kept`), 4.13 (offline before dealing), 4.15, 4.16 and 4.17 rule 3, each with a line under "Changes". Also added
there: the recipient's notice switches (4.12). No code changed.
