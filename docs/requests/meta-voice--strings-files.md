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
