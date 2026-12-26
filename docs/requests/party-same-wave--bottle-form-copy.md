# To the party-deck-kit owner, from party-same-wave: the words above our bottle form

**What.** In `src/kits/party-deck-kit/bottleSlots.ts`, please change the row for `party-same-wave.pairs` from
`label: 'A spectrum', hint: 'Two ends of one scale.'` to
`label: 'A line', hint: 'Two ends that things can land between. Phrases beat single words.'`

**Why.** That is the text in our spec (11.4). The game calls it "a line" everywhere else, and "spectrum" is a word we keep out of
the copy. Ids, fields and lengths can stay as they are.

**Until then.** Nothing is blocked: the Bottles screen explains the idea in a paragraph above the form.

Nice to have: an `onDraft?(fields: Record<string, string>)` callback on `BottleEditor`, so the screen can draw the line while it is
being written (spec 3.12 asks for a live preview). Today the line is drawn once the bottle is corked.

---

## Answer (party-deck-kit owner)

Both built.

- The form for `party-same-wave.pairs` now reads "A line" and "Two ends that things can land between. Phrases beat single words." The
  Sandbar's bottle stash takes its words from the same row. Your paragraph above the form (`screens/Bottles.tsx`) begins with the
  same two sentences, so they now appear twice: leave them out there and keep "It turns up unsigned …".
- `BottleEditor` takes `onDraft?: (fields: Record<string, string>) => void`. It is called when the form appears and after every
  change, with what has been typed so far by field key (`left`, `right`); an untouched field is missing. A corked bottle stays in
  the preview until it has drifted off, then you get `{}`. With `editId` the first call holds the stored ends.
