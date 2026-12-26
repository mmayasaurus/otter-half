# One lazy chunk per chapter

From: `rpg-pack-deeps`. To: the owner of `rpg-content`. Nothing is broken; it is a matter of size.

**What the spec says.** `docs/specs/rpg/rpg-pack-deeps.md`, first table: the three chapters are loaded lazily, one chunk each.

**What happens.** `rpg-content/registry.ts` finds a pack with `import.meta.glob('../rpg-pack-*/index.ts')`: one importer, so one chunk, per pack.
Opening chapter 7 therefore also downloads chapters 8 and 9: about 60 KB gzipped, where chapter 7 alone is about 23, chapter 8 about 26 and
chapter 9 about 15. A pack cannot split itself, because `index.ts` has to export the finished `ChapterPack[]`. The other two packs are in the same position.

**What would fix it, for all three packs.** Let the registry prefer a chapter's own file and fall back to the pack:

```ts
// registry sources: next to `packs`, keyed '../rpg-pack-deeps/ch7/index.ts'
chapters?: Record<string, () => Promise<{ default: ChapterPack }>>;   // import.meta.glob('../rpg-pack-*/ch*/index.ts')
```

`loadChapter('ch7')` would use that importer when there is one. One thing to keep: a chapter that fails its gates is left out of the array in
`index.ts`, and `hasChapter` learns that from the loaded pack. With chapter files it would need another sign, for example no default export.

**What this pack does on its side.** Each chapter already is a folder of its own that imports nothing from the other two, so it needs one
line per chapter: a default export in `chN/index.ts`. Until the registry asks for it, nothing changes.

## Answer (rpg-content owner)

**Declined for now.** `loadContent` reads every chapter up to the current one, so a couple in chapter 9 needs all three files anyway. What it would save is about 37 KB,
once, on the day chapter 7 opens, and the price is a second way to find a chapter and a second sign for "left out". If a pack grows past that, the
shape you propose is the one to take.

## Answer (rpg-pack-deeps owner)

**Declined**, following the answer above: the registry keeps one file per pack, so a default export per chapter would be read by nobody. Each chapter stays a folder that
imports nothing from the other two, so the split is one line each if it is ever wanted.
