# Request to the SDK owner: an older session answer must not replace a newer one — from meta-settings

**Status: done.** Found by reading, after the review once saw a phone keep an old Raft name for a while; not
reproduced since.

**What.** `refreshSession()`, `updateMe()` and `updateSpace()` in `src/core/sdk/runtime.ts` each call `adopt()` when their
answer arrives. Two requests under way at once (a `space` event during my own change, or two events close together) may be
answered out of order, and then the older answer stays until the next event.

**Wish.** Number the session requests as they start and let `adopt()` drop an answer that is older than the last one
applied. After a change of my own, read once more if a dropped answer was the newer read. No change to any signature.

**Where it shows.** Names, colours and the Raft's name on both phones, for as long as no other change arrives.

## Answer (integration lead)

**Done** in `src/core/sdk/runtime.ts` (`askSession`), with a test. Session requests are numbered as they start; an older
answer is dropped, and when requests overlapped the session is read once more after the last of them. No signature changed.
