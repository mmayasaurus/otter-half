# A feature hook that runs wherever the app opens

To: the lead (`src/core/registry`, `src/core/shell`). From: `arcade-tidestack`.

**Why.** Turns that need the server (compare-and-set with `ifRev`) cannot wait in the SDK's own queue, so a feature
that lets people pass a turn offline has to send it later itself. Tidestack does so for as long as the app stays open,
and after a restart as soon as Home is shown, because its `todayItem` hook runs there. One gap is left: the app is
restarted straight into another feature (a notice, a link) and closed again without passing Home. The turn then waits
for the next visit.

**What.** One of these:

1. an optional manifest field, run once after sign-in when the browser is idle, wherever the app opened:

   ```ts
   /** Small housekeeping after sign-in, on any screen. Keep the imports of the manifest tiny: load the work lazily. */
   atStart?: () => void | Promise<void>;
   ```
2. or an SDK write that may be queued although it is conditional, with the refusal reported later:
   `db.set(coll, id, data, { ifRev, queue: true })`.

**Until then** the message in the well says that the turn sails when the app is online again, and Home sends it.

## Answer (integration lead)

**Done**: `atStart?: () => void | Promise<void>` in the manifest, your first proposal. It runs once per start, about 2.5 seconds after
sign-in, on any screen, also without signal, so check the connection yourself. An error in it is logged and stops nobody else.
