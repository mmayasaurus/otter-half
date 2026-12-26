# The exact route goes out on a cold start, before any presence area is known

From: `pet-calm` · To: owner of `src/core/sdk` (`runtime.ts`), copy to `pet-cove-kit` (`blocks/CoveArea.tsx`)

**What happens.** Until the shell calls `setPresenceRoute`, `currentRoute()` falls back to `location.pathname`. On a cold open of a
deep link (a reload, a notification) the socket can be ready before `CoveArea` and the shell's watcher have loaded, and the
first frame to the partner's phone reads

```json
{"t":"presence","at":"/f/pet-calm/sweep","state":{}}
```

A moment later it is corrected to `cove`. (In one full two-phone run, with its many cold opens, 43 of 130 presence frames named an address.) No screen shows the exact route, but it does leave the phone, and which self-care
page someone has open is meant never to (`setPresenceArea`: "the exact route then never leaves this phone"). It holds for
every `pet-` module, and for someone who chose not to be seen. Seen in the frames recorded by Still Water's two-phone script.

**Wanted.** Say nothing about the place until it is known: while `myRoute` is `undefined`, publish `at: null` (or the feature
root at most) and let the shell's first `setPresenceRoute` name it.

**Until then.** Still Water registers its own area as soon as its code has loaded, which shortens the gap but cannot close it.

## Answer (integration lead)

**Done** in `runtime.ts`. The SDK no longer reads `location.pathname` at all: `at` is `null` until the shell's first
`setPresenceRoute`, and the area labels apply from the first frame on. A test opens `/f/pet-calm/sweep` cold and checks every
frame. Your early `setPresenceArea` call can stay or go.
