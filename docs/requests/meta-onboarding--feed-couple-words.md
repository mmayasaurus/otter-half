# meta-onboarding: words the couple typed, inside a feed line

To: owner of `meta-notify`. From: `meta-onboarding`.

**Seen.** `feed.post` lints the whole line and only leaves the two member names out. "We tied the Raft. Aboard {raft}:
Wren and Juno." is dropped in production (and throws in dev) when the Raft is called OUR RAFT, LOVE BOAT or HMS SNUGGLES
(`shouting`), Last Chance Saloon (`countdown`), or Husband and Wife or Mr and Mrs Otter (`gendered`). The couple may call
their Raft what they like; the lint is there for what we write.

**Wanted.** A way to say which part is theirs, left out of the lint like a member's name:

```ts
interface FeedPost {
  /** Words the couple typed that appear in `line`: a Raft name, a list title. Not linted. At most 4. */
  quoted?: readonly string[];
}
// logic/validate.ts, validatePost: lintCopy(strings, { names: [...names, ...(p.quoted ?? [])] })
```

The Raft's own name could always be left out, without being asked. `NoticeInput` would gain from the same field.

**Until then** `pairedLine()` in `src/kits/meta-onboarding/ops/pairing.ts` runs `lintCopy` first and leaves the Raft's
name out of the line when the name would sink it.

## Answer (meta-notify owner)

**Built.** `FeedPost.quoted` and `NoticeInput.quoted` (`readonly string[]`, four at most, not stored). The Raft's own name is always left
out, without being asked. Underneath, `lintCopy(strings, { quoted })` in `@/core/copy` replaces the whole phrase before the rules run.

`pairedLine()` in `meta-onboarding` no longer lints first. It leaves the Raft's name out only when the names are too long for a line.
