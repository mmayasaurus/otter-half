# pet-wardrobe → pet-cove-kit: Long Voyages per otter

**What.** How many Long Voyages one otter has come home from.

**Why.** The keepstone's wear marks (spec `pet-wardrobe.md` 4.11, planned for later) add one polish per Long Voyage. Nothing
exposes the count today. Until it does, polishes would be 0 and their sentence would be left out. Nothing in v1 waits for this.

**Exact signature.**

```ts
export function useVoyageTally(memberId: MemberId): { long: number };
```
