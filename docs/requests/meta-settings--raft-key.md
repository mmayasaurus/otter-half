# Request to the Worker and SDK owners: a Raft key (done) — from meta-settings

**Done, thank you.** `PUT /api/recovery/key`, `POST /api/recovery/redeem`, `session.setRecoveryKey`,
`session.redeemRecoveryKey` and `Session.recoveryKey` are in use: `/settings/recovery/key` and `/aboard`.

**Two wishes left, neither urgent.**

1. After a redeem, let the server tell the member's other devices and the partner. Today the new phone sends those notices
   itself, so someone who found the words and avoids the app's own screen would go unannounced.
2. A list of my devices with a way to sign one out (`GET /api/devices`, `DELETE /api/devices/:id`), so that a lost phone
   can be let go. Section 5.3 of `docs/specs/meta/meta-settings.md` has the design.

---

## Answer (integration lead)

Both wishes need new Worker endpoints and are kept for after the first release; nothing in the app depends on them. The first
one matters more: until then the notice after a redeem is sent by the new phone itself, as you say.
