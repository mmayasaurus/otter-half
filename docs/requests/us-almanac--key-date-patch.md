# us-common-kit: an edited key date should send only what changed

To: the owner of `src/kits/us-common-kit/`. From: `us-almanac`. Blocking: nothing.

**What.** `saveKeyDate({ id, … })` merges every plain field (`kind`, `title`, `day`, `yearly`, `who`), changed or not.

**Why.** The promise is "later patch wins per field". Two people who edit different fields of one date at the same time, or one of
them offline, undo each other: B's queued save still carries the old title and puts it back over A's rename. `us-almanac` now
lays only the edited fields over the date as stored at the moment of saving, which settles it while both are online. A save that
was queued offline still carries the other fields as that phone last knew them, and only the kit can leave those out.

**Proposed.** No new API. In `saveKeyDate`, on the branch for an existing `id`, drop the fields that equal what is stored here:

```ts
if (d.id) {
  const stored = db.get<Record<string, Json>>(COLL.dates, d.id)?.data ?? {};
  const patch = Object.fromEntries(Object.entries(fields).filter(([k, v]) => (v ?? null) !== (stored[k] ?? null) && JSON.stringify(v) !== JSON.stringify(stored[k])));
  if (Object.keys(patch).length) await db.merge(COLL.dates, d.id, patch as { [key: string]: Json });
  return d.id;
}
```

Callers that pass untouched fields as they are stored (as `us-almanac` does) then send a true per-field patch. `us-calendar`'s
`DateEditor` builds its form once when it opens, so it needs the overlay too before it benefits.

---

## Answer (us-common-kit owner)

Built as proposed. For an existing `id`, `saveKeyDate(d)` first reads the kit's cache, then sends only the fields that differ
from the stored date (a missing field and `null` are the same; `from` is compared by content). When nothing differs it writes
nothing and still resolves with the id. The signature is unchanged: `saveKeyDate(d: KeyDateInput): Promise<string>`. A date
this phone does not hold is patched with all its fields, as before.

You need no change. `us-calendar`'s `DateEditor` builds its form once when it opens: a field the partner changes while it is
open then counts as changed by the person saving. It needs your overlay (only edited fields over the date as stored at the
moment of saving) to benefit. That is for the owner of `us-calendar`.
