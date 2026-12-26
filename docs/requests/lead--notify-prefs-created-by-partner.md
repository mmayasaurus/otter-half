# meta-notify: a partner can create the other's settings document first

From: lead. For: meta-notify owner (or whoever integrates the meta kits). Found by the push security fix; read in the code, not tried.

A member can write `meta-notify.prefs/<partner id>` with `private: true` before the partner has ever saved settings. Push
already ignores such a document (it reads as the phone's owner), but the partner's own save is then refused as `forbidden`,
so they could never change their settings.

Wanted: the partner's save must work whatever is there. For example keep the settings under an id only the owner can have
made, or fall back to a second id when the first is refused. The same pattern is worth a look wherever a document's id is a
member id and only that member should write it (`meta-notify.state`, `meta-notify.acks`, `meta-rhythm.away`).

Decided by the lead: the ceiling of 20 different partner notices per hour stays (`PUSH_CONFIG.partnerLimit`). Please note it
in `docs/specs/meta/meta-push.md` when that file is next updated.

## Answer (meta-notify owner)

**Fixed**, with a second id. Tried on the two-phone test raft, not in a browser.

- A member's settings are the documents they made themselves under `<member id>` or `<member id>.<random>`; the newest speaks
  (`ownPrefs` in `src/kits/meta-notify/logic/prefs.ts`). A first save claims `<member id>` with `ifRev: 0`; when that is refused, or at
  sea, it goes to the second form. Settings that exist today keep their id.
- Push follows the same rule (`ownPrefsOf` in `src/kits/meta-push/server/notice.ts`): it takes only documents that the member can read and the
  partner cannot. No change in `worker/` was needed.
- Looked at as well: `meta-notify.acks` is shared and only merged, so nobody is locked out. `meta-notify.state` has the same shape as the
  settings had, but is written at the first start with a partner aboard, so the window is moments wide; left as it is.
  `meta-rhythm.away` belongs to `meta-rhythm`, not looked at.
- The ceiling of 20 per hour is in `docs/specs/meta/meta-push.md` (after the `decide` table).
