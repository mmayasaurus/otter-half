# meta-voice: `strings.ts` files and the copy lint

`src/kits/meta-voice/copy.lint.test.ts` checks every `src/**/strings.ts` and `strings.spicy.ts`, as
`docs/specs/meta/meta-voice.md` 5 and 11.2 ask. It fails for the modules below until their owners act, and so does
`node scripts/check.mjs meta-voice`, although the kit's own tests pass.

**Check yours:** `./node_modules/.bin/vitest run src/kits/meta-voice/copy.lint.test.ts -t src/features/<id>/`
(or `src/kits/<id>/`).

**What a file needs:** `export const STRINGS = { 'a.key': 'A line.' } as const`, flat, strings only. Exceptions go in
`COPY_ALLOW` with a reason; `'got.*'` covers a group. See `src/kits/meta-voice/README.md`.

**Seen on 25 December, 07:36 UTC** (run the test for the current list):

| Module | What it reports |
|---|---|
| `party-sandbar`, `pet-cove`, `meta-notify`, `meta-recap`, `meta-seasons`, `party-play-kit`, `word-duo-kit` | no `STRINGS` export |
| `meta-economy` | 6: countdown 3 ("hurry", "expires"), glossary 2, gendered 1 |
| `meta-home` | 35: 28 lines name `{partner}` with no `.solo` sibling (one group exception may do), glossary 6, "today" in a feed line |
| `meta-rhythm` | 3: "you didn't", "the logbook", a 19-character button |

**For the lead to decide:** files built from nested objects and functions do not fit the convention. Either they move to
a flat `STRINGS`, or they take another file name and go unlinted. The lint does not skip them on its own.
