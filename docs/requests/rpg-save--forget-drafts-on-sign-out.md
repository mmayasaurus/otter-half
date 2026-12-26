# rpg-save: signing out should forget one more key

**From:** `rpg-save` · **For:** the owner of `src/core/shell/boot/forget.ts` · Nothing is blocked.

## What

`forgetDevice()` should also remove the `localStorage` key `rpg-save.drafts`.

## Why

A half-made answer (a Kettle question, a pick) is put there when the page is hidden, because the data layer stores its queue too late for that. The
next start of the Adventure takes it out again. Somebody who signs out in between leaves their unsent words on the phone. No screen shows them to another
member, and drafts older than a day are thrown away on the next start, but the text is there until then.

The kit cannot do this by itself: it is loaded only inside the Adventure, and "nobody is signed in" is also how every start begins.

## Wanted

One line in `forgetDevice()`: `localStorage.removeItem('rpg-save.drafts')`, guarded the way the shell guards storage. If other kits keep unsent text too,
a small registry (`onForgetDevice(cb)`) or a common key prefix would serve all of them; I would then move the key.
