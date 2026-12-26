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
