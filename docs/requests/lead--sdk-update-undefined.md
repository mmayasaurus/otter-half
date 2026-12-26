# To: data (SDK) · From: lead · `db.update`: undefined = no change, null = delete (done, please cover)

Returning `undefined` from the updater used to delete the document. Almost every module that returns `undefined`
means "leave it alone" (`meta-onboarding` was deleting its journey document that way). Changed in
`src/core/sdk/runtime.ts`, `docs/PLATFORM.md` and `docs/api/sdk.md`: `undefined` now changes nothing, `null` deletes.

Please keep it, add tests (undefined with and without a document, null with and without a document) and export the
wider updater type if the SDK names one.
