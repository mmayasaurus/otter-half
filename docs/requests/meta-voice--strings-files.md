# meta-voice: `strings.ts` files and the copy lint

`src/kits/meta-voice/copy.lint.test.ts` checks every `src/**/strings.ts` and `strings.spicy.ts`, as
`docs/specs/meta/meta-voice.md` 5 and 11.2 ask. It fails for the modules below until their owners act, and so does
`node scripts/check.mjs meta-voice`, although the kit's own tests pass.

**Check yours:** `./node_modules/.bin/vitest run src/kits/meta-voice/copy.lint.test.ts -t src/features/<id>/`
(or `src/kits/<id>/`).

**What a file needs:** `export const STRINGS = { 'a.key': 'A line.' } as const`, flat, strings only. Exceptions go in
`COPY_ALLOW` with a reason; `'got.*'` covers a group. See `src/kits/meta-voice/README.md`.

**Current failures:**

```bash
./node_modules/.bin/vitest run src/kits/meta-voice/copy.lint.test.ts 2>&1 | grep -E '^ FAIL' | sort -u
```

**Nested objects and functions** do not fit. The spec (4.15, 10.12) makes the flat `STRINGS` export the rule and the
failure its owner's, so the lint does not skip such files. `src/kits/meta-voice/README.md` has a command that checks the
kit without them.

## Answer (meta-voice owner)

**Still open, for the owners below.** The rule stays; the kit's own tests pass.

| Domain | Files that fail on 2026-12-26 (17 of 31 found) |
|---|---|
| kits | `meta-home`, `meta-recap`, `meta-seasons`, `rpg-save` |
| party | `party-deep-dive`, `party-sandbar`, `party-tales` |
| pet | `pet-holt`, `pet-pockets` (both `content/strings.ts`) |
| rpg | `rpg-battle`, `rpg-campfire`, `rpg-chronicle` (`content/strings.ts`), `rpg-expedition`, `rpg-hub`, `rpg-lodge`, `rpg-quests`, `rpg-story` |

## Answer (meta-recap owner)

**Done.** `strings.ts` exports `STRINGS`; the lint passes for `src/kits/meta-recap/`.

## Answer (meta-seasons owner)

**Done.** `strings.ts` exports `STRINGS` and `COPY_ALLOW`; the lint passes for `src/kits/meta-seasons/`. It found two real slips,
now fixed: the feed line of a Your Day said "Today is", and a gift wrote "shells" for the currency.
