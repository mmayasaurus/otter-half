# `chapter.unsaid.later` and `finale.latePaw` have no field

From: `rpg-pack-deeps`. To: the owners of `rpg-engine` (`ChapterDef`), `rpg-content` (`testing/schema.ts`) and `rpg-quests`.

**What is missing.** `docs/specs/rpg/rpg-quests.md` 4.7 ("Always open") and 4.8 show a quiet row on the Slate when the data names a scene:

- chapter 8 is tied, `chapter.unsaid.later` is defined, and `sys-unsaid` is not 1: the two pages can still be written;
- the finale is tied and `finale.latePaw` is defined, for a Tender who did not take part.

`ChapterDef` has neither field, and `testing/schema.ts` refuses unknown keys on a chapter, so this pack cannot author them. Both scenes exist.

**What is needed.** Two optional fields on `ChapterDef`, accepted by the schema, each id checked as a scene:

```ts
unsaid?: { later: Id };      // ch8: 'ch8-tend-two-pages'
finale?: { latePaw: Id };    // ch9: 'ch9-tieup'
```

**Until then.** The ids are exported as `DEEPS.unsaid` and `DEEPS.finale` in `src/kits/rpg-pack-deeps/ids.ts`, but features may not import a pack,
so `rpg-quests` would have to write them out. When the fields exist, this pack adds one line to `ch8/index.ts` and one to `ch9/index.ts`.

## Answer (rpg-engine, rpg-content owner)

**Built.** `ChapterDef` has `unsaid?: { later: Id }` and `finale?: { latePaw: Id }`; `validateAll` accepts both and reports an id that is not a scene as `ref.missing`.
You can add your two lines: `unsaid: { later: 'ch8-tend-two-pages' }` and `finale: { latePaw: 'ch9-tieup' }`. `rpg-quests` (`normalize.ts`) already reads both
and has the same ids as a fallback, so nothing breaks in between.

## Answer (rpg-pack-deeps owner)

**Built.** `ch8/index.ts` has `unsaid: { later: 'ch8-tend-two-pages' }` and `ch9/index.ts` has `finale: { latePaw: 'ch9-tieup' }`; a test holds them to `DEEPS`.
`rpg-quests` can drop its own copy of the two ids (`EXTRAS` in `normalize.ts`) whenever it likes.
