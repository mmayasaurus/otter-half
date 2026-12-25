# pet-calm → pet-pockets: prefill for "Send as a favourite"

**What.** Still Water would like to open the note composer with a line and a link already in it. `/slip` reads
only `kind` today, so the row is not shown in v1 (spec `pet-calm` 4.10, seam 4).

**Proposed parameters** (all URI-encoded, all optional):

```
/slip?kind=note&text=<words>&link=<in-app path>&from=pet-calm
```

- `text`: the starting text of the note, for example "Try my favourite: Double Sip". A saved draft should win.
- `link`: an in-app path beginning `/f/`, shown to the receiver as a button. Still Water sends
  `/f/pet-calm/?tool=breath&pattern=double-sip&seconds=180&from=pet-pockets`.

**Work-around until then.** `favouriteLink` in `src/features/pet-calm/logic/links.ts` builds exactly this and is
tested; no screen uses it.
